import type { PersistedDocumentDraftSnapshot } from "./document-draft";
import { engineeringValueKey } from "./engineering-value.ts";
import { hardwareVerificationOwner, stationFixtureTables } from "./hardware-engineering-sources";

const unitReviewOwners: Readonly<Record<string, string>> = {
  serialNumber: "Manufacturing", pcbSerialNumber: "Manufacturing", operator: "Manufacturing",
  testDate: "Manufacturing", testRunReference: "Manufacturing", recordedResults: "Manufacturing / QA",
  testEvidence: "Manufacturing / QA", rawTestLogs: "Manufacturing", waveformEvidence: "Manufacturing",
  originalFailedRun: "QA", ncrReference: "QA", rootCause: "QA / Engineering",
  retestRun: "Manufacturing / QA", reviewEvidence: "QA", shippingConfiguration: "Manufacturing / QA",
  overrideRemovalEvidence: "Manufacturing / QA", disposition: "QA", dispatchReference: "QA",
  approvalEvidence: "QA", unitEvidenceReviewNotes: "QA",
};

const stationReviewOwners: Readonly<Record<string, string>> = {
  stationRevision: "Manufacturing", jigRevision: "Manufacturing", fixtureWiring: "Manufacturing / Hardware",
  pinMap: "Hardware", pogoPinMap: "Manufacturing / Hardware", harnessCircuitMap: "Manufacturing / Hardware",
  harnessWireSpecification: "Manufacturing / Hardware", signalDirections: "Hardware", ncDnpCircuits: "Hardware",
  relayMatrix: "Manufacturing / Hardware", loadMap: "Manufacturing / Hardware", partsList: "Manufacturing",
  approvedSubstitutions: "Manufacturing / Hardware", instrumentList: "Manufacturing",
  calibrationEvidence: "QA", stationQualification: "Manufacturing / QA", benchSupplyRating: "Manufacturing / Hardware",
  currentLimitSetting: "Hardware / QA", protectionLimits: "Hardware / QA", emergencyStop: "Manufacturing / QA",
  reversePolarityProtection: "Hardware / QA", currentFoldback: "Hardware / QA", safeShutdown: "Manufacturing / QA",
  nominalSupplyVoltage: "Hardware", minimumOperatingVoltage: "Hardware", maximumOperatingVoltage: "Hardware",
};

export function hardwareReviewItem(type: string | undefined, field: string) {
  const owners = type === "UNIT-EVIDENCE" ? unitReviewOwners : type === "STATION-WIRING" ? stationReviewOwners : undefined;
  const owner = type === "HSI" && /^[a-z][A-Za-z0-9]*$/.test(field)
    ? hardwareVerificationOwner(field)
    : owners?.[field];
  if (typeof owner !== "string") return field;
  const label = field.replace(/([a-z])([A-Z])/g, (_, first: string, next: string) => `${first} ${next.toLowerCase()}`)
    .replace(/^./, first => first.toUpperCase())
    .replace(/^Pcb\b/, "PCB").replace(/^Ncr\b/, "NCR");
  return `${label} · Review with ${owner}`;
}

/** Keeps a frozen requirements baseline separate from the document's own open review inputs. */
export function documentOpenItemLabel(type: string | undefined, field: string, baseline?: { revision: number }) {
  if (!baseline) return hardwareReviewItem(type, field);
  if (/^(?:requirements?\s+)?(?:baseline|approval|freeze)\b.*\b(?:pending|awaiting|not approved)\b/i.test(field)) return undefined;
  const documentStatusLabels: Array<[RegExp, string]> = [
    [/^reviewer decision pending$/i, "Document reviewer decision not recorded"],
    [/^technical review pending$/i, "Document technical review not recorded"],
    [/^release review pending$/i, "Document release authorization not recorded"],
    [/^approval pending$/i, "Document release authorization not recorded"],
  ];
  return documentStatusLabels.find(([pattern]) => pattern.test(field))?.[1] ?? hardwareReviewItem(type, field);
}

export function mappedLockedRequirementCount(
  sections: PersistedDocumentDraftSnapshot["sections"],
  hasApprovedBaseline: boolean,
) {
  if (!hasApprovedBaseline) return 0;
  const mapped = new Set<string>();
  for (const section of sections) {
    for (const [field, value] of section.rows) {
      // Some locked custom requirement rows preserve their generated field UUID
      // before the catalogue ID (for example `custom_<uuid> · INT-0022 · …`).
      // Count that Master ID too; the user-facing field label is still the same
      // selected, frozen catalogue requirement.
      const id = field?.match(/(?:^| · )(INT-\d{4}) · /)?.[1];
      if (!id || !value?.trim() || /^(?:TBD|BLOCKED|unknown|not recorded)\b/i.test(value.trim())) continue;
      // With an approved baseline the draft snapshot already contains only
      // the selected locked rows. Do not infer approval from citation wording:
      // some valid source notes cite a controlled file without repeating
      // “Approved Rev N” in every row.
      mapped.add(id);
    }
  }
  return mapped.size;
}

function hsiInterfaceSummary(sections: PersistedDocumentDraftSnapshot["sections"]) {
  const rows = sections.find(section => section.title === "Interface baseline")?.rows ?? [];
  const locked = (id: string, alias: string) => {
    const candidates = rows.filter(([field]) => field?.startsWith(`${id} · `));
    const values = candidates.map(([,value]) => value?.trim() ?? "");
    const value = values[0];
    const aliasBlocked = rows.some(([field, entered]) => field === alias && /^BLOCKED\b/i.test(entered ?? ""));
    return !aliasBlocked && value && values.every(entry => entry && !/^(?:TBD|BLOCKED|pending|unknown)\b/i.test(entry) &&
      engineeringValueKey(entry) === engineeringValueKey(value)) ? value : undefined;
  };
  const voltage = locked("INT-0047", "nominalSupplyVoltage");
  const signals = locked("INT-0073", "digitalInputSignals");
  const reuse = sections.find(section => section.title === "Verified reusable PCB evidence")?.rows ?? [];
  const signalDifference = reuse.some(([field,value]) => field?.startsWith("INT-0073 · ") && value?.startsWith("Review difference:"));
  return [
    voltage && `The locked baseline specifies a nominal supply of ${voltage} (INT-0047).`,
    signals && `The required digital input signals are ${signals} (INT-0073).`,
    signalDifference && "Hardware review is required for the digital input allocation. The reusable PCB declaration differs from the locked baseline. See the verified reusable PCB evidence below.",
  ].filter((line): line is string => Boolean(line)).join(" ");
}

function unitEvidenceSummary(sections: PersistedDocumentDraftSnapshot["sections"]) {
  const history = sections.find(section => section.title === "NCR evidence and retest history")?.rows ?? [];
  const runs = history.flatMap(([label, value]) => {
    const ncr = /^Original failed run · (.+)$/.exec(label ?? "")?.[1];
    const failure = /^(.+) · FAIL$/.exec(value ?? "")?.[1];
    if (!ncr || !failure) return [];
    const linked = history.find(([field]) => field === `Linked retest · ${ncr}`)?.[1];
    const retest = /^(.+) · (PASS|FAIL|BLOCKED|NT|NA)$/.exec(linked ?? "");
    return [`For ${ncr}, the original run ${failure} recorded FAIL.${retest ? ` Linked retest ${retest[1]} recorded ${retest[2]}.` : ""}`];
  });
  if (!runs.length) return [];
  const dispatch = sections.find(section => section.title === "Dispatch sign-off")?.rows ?? [];
  const approval = dispatch.find(([field]) => field === "approvalEvidence")?.[1]?.trim();
  if (!approval || /^(?:TBD|BLOCKED|pending|unknown)\b/i.test(approval)) {
    runs.push("Dispatch approval evidence is still open. See Dispatch sign-off for the outstanding items.");
  }
  return runs;
}

function stationReadinessSummary(sections: PersistedDocumentDraftSnapshot["sections"]) {
  const readiness = [
    ["stationProtectionRows", "Safety controls"],
    ["stationRoutineCheckRows", "Routine station checks"],
    ["stationReactionRows", "EOL reaction instructions"],
  ] as const;
  return readiness.map(([key, label]) => {
    const spec = stationFixtureTables.find(table => table.key === key)!;
    const rows = sections.find(section => section.title === spec.title)?.rows ?? [];
    const blocker = rows.find(([,value]) => value?.startsWith("BLOCKED — "))?.[1];
    if (blocker) return `${label} require review: ${blocker.slice("BLOCKED — ".length)}.`;
    if (!rows.length || !rows.every(row => row.length === spec.columns.length + 3 && row[2])) {
      return `${label} lack complete reviewed details in this draft. Hardware, Manufacturing, and QA should confirm them against the approved fixture revision.`;
    }
    return `${label} are documented in the reviewed fixture tables below.`;
  });
}

export function hardwareDraftSummary(type: string | undefined, sections: PersistedDocumentDraftSnapshot["sections"], hasBaseline: boolean) {
  if (type === "HSI" && hasBaseline) {
    const text = hsiInterfaceSummary(sections);
    return text ? { title: "Power supply and digital inputs", lines: [text] } : undefined;
  }
  if (type === "UNIT-EVIDENCE") {
    const lines = unitEvidenceSummary(sections);
    return lines.length ? { title: "Recorded results and dispatch", lines } : undefined;
  }
  if (type === "STATION-WIRING") {
    return { title: "Station readiness review", lines: stationReadinessSummary(sections) };
  }
  return undefined;
}
