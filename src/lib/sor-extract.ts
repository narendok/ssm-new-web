import type { ParsedSorResult, SorParameterTrace, SorUnassignedSuggestion } from "./sor-parser";

const PARAMETER_LABEL_PATTERNS: Record<string, RegExp> = {
  system_voltage: /^(?:nominal\s+)?system\s+voltage|supply\s+voltage|input\s+voltage$/i,
  operating_range: /^operating\s+(?:voltage\s+)?range|operating\s+voltage|voltage\s+range$/i,
  transient_noise: /^transient\s+noise|load\s+dump\s+profile|emi\s*\/?\s*emc\s+noise$/i,
  sleep_current: /^(?:sleep|dark|quiescent|standby)\s+current(?:\s+consumption)?$/i,
  supply_protection: /^supply\s+protection|reverse\s+polarity|power\s+protection$/i,
  cellular: /^cellular(?:\s+network|\s+modem|\s+connectivity)?|modem|lte\s*\/?\s*gsm$/i,
  region:
    /^area\s+of\s+usage(?:\s*\/\s*region)?|usage\s+region|region|target\s+(?:country|countries|region)$/i,
  sim: /^sim(?:\s+type|\s+architecture)?|esim$/i,
  gnss: /^satellite(?:\s*\(gnss\))?|gnss(?:\s+receiver)?|gps(?:\s*\/\s*navic)?$/i,
  can: /^can(?:\s+lines|\s+bus|\s+interface)?|vehicle\s+interface$/i,
  can_termination: /^can[- ]terminating\s+resistor|can\s+termination$/i,
  storage: /^storage(?:\s+or\s+memory)?|memory|flash(?:\s+memory)?$/i,
  digital_inputs: /^digital\s+inputs?(?:\s*\(di\))?$/i,
  digital_outputs: /^digital\s+outputs?(?:\s*\(do\))?$/i,
  analog_inputs: /^analog\s+inputs?(?:\s*\(ai\))?$/i,
  serial_ports: /^(?:external\s+)?serial\s+ports?|rs[- ]?485|rs[- ]?232|uart$/i,
  switching:
    /^no\.?\s*of\s+high\s*\/\s*low\s+switching|switching\s+outputs?|high\s*\/\s*low\s+side$/i,
  ip: /^ip\s+rating|ingress\s+protection|waterproof(?:\s+rating)?$/i,
  dimensions: /^(?:max\s+)?dimensions|enclosure\s+dimensions|size(?:\s*\(mm\))?$/i,
  battery: /^(?:internal|backup)\s+battery|battery(?:\s+type|\s+backup)?$/i,
  certifications: /^certifications?|regulatory(?:\s+approvals?)?|homologation$/i,
  temperature: /^operating\s+temp(?:erature)?|temp(?:erature)?(?:\s+range)?$/i,
  quantity: /^(?:target|annual)\s+volume|volume|quantity|qty$/i,
  delivery: /^delivery\s+timeline|target\s+delivery|lead\s+time$/i,
  cost: /^target\s+(?:bom\s+)?cost|budget|unit\s+cost$/i,
  use_case: /^use\s+case|application|vehicle\s+type$/i,
  firmware: /^firmware(?:\s+requirements?)?|fota|ota$/i,
  sourcing: /^sourcing(?:\s+requirements?)?|avl|approved\s+vendors?$/i,
  manufacturing: /^manufacturing(?:\s+requirements?|\s+readiness)?|eol\s+testing$/i,
  testing: /^testing(?:\s+requirements?)?|validation|dvpr$/i,
  data_security: /^data\s+security|encryption|tls|cybersecurity$/i,
  training: /^training(?:\s+requirements?)?$/i,
  service: /^service(?:\s+requirements?)?|warranty|rma$/i,
  special: /^special(?:\s+requirements?)?|notes|additional\s+requirements?$/i,
};

const METADATA_LABEL_PATTERNS = {
  customerCode: /^(?:customer|client)\s+code$/i,
  customerName: /^(?:client|customer|oem|company)$/i,
  spocName: /^(?:spoc|contact(?:\s+person)?)$/i,
  projectTitle: /^(?:project(?:\s+title)?|title|subject|device|product)$/i,
  scopeSummary: /^(?:scope\s+summary|objective|scope)$/i,
  projectTrack: /^(?:project\s+track|track)$/i,
  targetClosureDate: /^(?:target\s+closure\s+date|target\s+date)$/i,
};

/** Map only unambiguous, customer-stated technical phrases; the result remains a draft suggestion. */
function explicitNarrativeFields(line: string): Array<{ label: string; value: string }> {
  const patterns: Array<[RegExp, string, (match: RegExpMatchArray) => string]> = [
    [
      /(\b\d+(?:\.\d+)?\s*(?:V|volts?)\s*(?:-|–|to)\s*\d+(?:\.\d+)?\s*(?:V|volts?)\b)\s+(?:operating\s+)?voltage\b/i,
      "Operating voltage range",
      (m) => m[1]!.replace(/\s+/g, " "),
    ],
    [
      /(\bIP\s*\d{2}[A-Z]?)\b.{0,50}\b(?:enclosure|ingress|protection|waterproof)\b|\b(?:enclosure|ingress|protection|waterproof)\b.{0,50}\b(IP\s*\d{2}[A-Z]?)\b/i,
      "IP rating",
      (m) => (m[1] || m[2]!).replace(/\s+/g, ""),
    ],
    [
      /\b((?:\d+G\s+)?LTE(?:\s+Cat[- ]?\d+)?[^.;,\n]{0,40}(?:modem|cellular|fallback)|(?:\d+G\s+)?LTE\s+Cat[- ]?\d+(?:\s+cellular)?\s+modem(?:\s+with\s+\d+G\s+fallback)?)\b/i,
      "Cellular connectivity",
      (m) => m[1]!.trim(),
    ],
    [
      /\b(CAN\s*(?:2\.0[AB]?|FD)(?:\s*[/,]\s*J\s*1939)?(?:\s+(?:telematics\s+)?(?:bus|interface))?|CAN\s+(?:bus|interface)\s*(?:2\.0[AB]?|FD)?(?:\s*[/,]\s*J\s*1939)?)\b/i,
      "CAN interface",
      (m) => m[1]!.replace(/\s+/g, " ").trim(),
    ],
    [
      /\bannual\s+(?:commitment|volume|requirement)\s*[:=-]?\s*([\d,]+\s*(?:units?|pcs?))\b/i,
      "Annual volume",
      (m) => m[1]!.replace(/\s+/g, " ").trim(),
    ],
  ];
  const fields: Array<{ label: string; value: string }> = [];
  for (const [pattern, label, valueOf] of patterns) {
    const match = line.match(pattern);
    if (match) fields.push({ label, value: valueOf(match) });
  }
  return fields;
}

function cleanCell(raw: string): string {
  return raw
    .trim()
    .replace(/^"(.*)"$/, "$1")
    .replace(/""/g, '"')
    .trim();
}

/** Copy explicitly labelled source values; never infer approval, certification or commercial facts. */
export function parseSorText(
  text: string,
  sourceType: SorParameterTrace["sourceType"] = "sor_text",
  confidenceByLine: Readonly<Record<number, number>> = {},
): ParsedSorResult {
  let content = text;
  if (text.trim().startsWith("{")) {
    try {
      const source = JSON.parse(text);
      const aliases: Record<string, string> = {
        projectTitle: "Project",
        customerName: "Customer",
        customerCode: "Customer Code",
        spocName: "SPOC",
        spocEmail: "Contact Email",
        targetVolume: "Quantity",
        targetClosureDate: "Target Date",
        scopeSummary: "Scope",
        projectTrack: "Project Track",
      };
      const values =
        source.parameterValues &&
        typeof source.parameterValues === "object" &&
        !Array.isArray(source.parameterValues)
          ? source.parameterValues
          : {};
      content = Object.entries({ ...source, ...values })
        .filter(([, value]) => typeof value === "string" || typeof value === "number")
        .map(
          ([key, value]) =>
            `${aliases[key] || key.replace(/_/g, " ")}: ${String(value).replace(/[\r\n]+/g, " ")}`,
        )
        .join("\n");
    } catch {
      /* Invalid JSON remains unparsed text; unknowns stay blank. */
    }
  }

  const lines = content.replace(/\r/g, "").split("\n");
  const parameterValues: Record<string, string> = {};
  const parameterSources: Record<string, SorParameterTrace> = {};
  const unassignedSuggestions: SorUnassignedSuggestion[] = [];
  const metadata: Record<string, string> = {};

  let currentPage: number | undefined;
  let lastMappedParamId: string | null = null;
  let lastUnassignedIdx: number | null = null;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i] ?? "";
    const trimmed = rawLine.trim();
    if (!trimmed) {
      lastMappedParamId = null;
      lastUnassignedIdx = null;
      continue;
    }

    const pageMatch = /^---\s*Page\s+(\d+)\s*---$/i.exec(trimmed);
    if (pageMatch) {
      currentPage = Number(pageMatch[1]);
      lastMappedParamId = null;
      lastUnassignedIdx = null;
      continue;
    }

    const kvMatch =
      /^\s*"([^"\r\n]{1,80})"\s*,\s*"([^"\r\n]*)"\s*$/u.exec(trimmed) ||
      /^(?:[-*•]\s*)?"?([\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N}\s./()_-]{1,78}?)"?\s*[:=：]\s*(.*)$/u.exec(
        trimmed,
      ) ||
      /^(?:[-*•]\s*)?([\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N}\s./()_-]{1,50}?)\s{2,}(.+)$/u.exec(trimmed);

    const fallbackTableMatch =
      !kvMatch &&
      trimmed.match(
        /^(?:[-*•]\s*)?(operating\s+range|operating\s+voltage|system\s+voltage|ip\s+rating|sleep\s+current(?:\s+consumption)?|dark\s+current(?:\s+consumption)?|analog\s+inputs|digital\s+inputs|digital\s+outputs|target\s+volume|customer|project|scope)\s+(.+)$/i,
      );
    const annualCommitmentLabel = Boolean(
      kvMatch && /^annual\s+(?:commitment|volume|requirement)$/i.test(kvMatch[1] ?? ""),
    );
    const narrativeFields =
      (!kvMatch && !fallbackTableMatch) || annualCommitmentLabel
        ? explicitNarrativeFields(trimmed)
        : [];
    const sourceMatch = kvMatch ?? fallbackTableMatch;
    const resolvedMatches: Array<RegExpMatchArray | string[]> = narrativeFields.length
      ? narrativeFields.map((field) => [trimmed, field.label, field.value])
      : sourceMatch
        ? [sourceMatch]
        : [];

    if (resolvedMatches.length) {
      for (const resolvedMatch of resolvedMatches) {
        const label = (resolvedMatch[1] ?? "").trim();
        const value = cleanCell(resolvedMatch[2] ?? "");
        lastMappedParamId = null;
        lastUnassignedIdx = null;

        if (!value) continue;

        let matchedMeta = false;
        for (const [metaKey, pattern] of Object.entries(METADATA_LABEL_PATTERNS)) {
          if (pattern.test(label)) {
            if (!metadata[metaKey]) metadata[metaKey] = value;
            matchedMeta = true;
            break;
          }
        }
        if (matchedMeta) continue;

        let matchedParamId: string | null = null;
        for (const [paramId, pattern] of Object.entries(PARAMETER_LABEL_PATTERNS)) {
          if (pattern.test(label)) {
            matchedParamId = paramId;
            break;
          }
        }

        if (matchedParamId) {
          const confidence = confidenceByLine[i + 1];
          if (matchedParamId === "sleep_current" && /mAh\b/i.test(value)) {
            unassignedSuggestions.push({
              id: `unit-review-${i + 1}-${matchedParamId}`,
              label: `${label} (verify extracted unit)`,
              value,
              line: i + 1,
              ...(currentPage !== undefined ? { page: currentPage } : {}),
              ...(confidence !== undefined ? { confidence } : {}),
              conflict: true,
            });
            continue;
          }
          if (parameterValues[matchedParamId]) {
            if (parameterValues[matchedParamId] !== value) {
              unassignedSuggestions.push({
                id: `conflict-${i + 1}-${matchedParamId}`,
                label: `${label} (conflicting value for ${matchedParamId.replace(/_/g, " ")})`,
                value,
                line: i + 1,
                ...(currentPage !== undefined ? { page: currentPage } : {}),
                ...(confidence !== undefined ? { confidence } : {}),
                conflict: true,
              });
            }
          } else {
            parameterValues[matchedParamId] = value;
            parameterSources[matchedParamId] = {
              label,
              line: i + 1,
              ...(currentPage !== undefined ? { page: currentPage } : {}),
              ...(confidence !== undefined ? { confidence } : {}),
              sourceType: confidence !== undefined ? "ocr" : sourceType,
            };
            lastMappedParamId = matchedParamId;
          }
        } else {
          unassignedSuggestions.push({
            id: `unassigned-${i + 1}`,
            label,
            value,
            line: i + 1,
            ...(currentPage !== undefined ? { page: currentPage } : {}),
            ...(confidenceByLine[i + 1] !== undefined
              ? { confidence: confidenceByLine[i + 1] }
              : {}),
          });
          lastUnassignedIdx = unassignedSuggestions.length - 1;
        }
      }
      continue;
    }

    // Multi-value / bullet continuation line for the previous labeled field
    const contMatch = /^(?:[-*•]|\d+[.)])\s+(.+)$/.exec(trimmed);
    if (contMatch && (lastMappedParamId || lastUnassignedIdx !== null)) {
      const extra = cleanCell(contMatch[1] ?? "");
      if (extra) {
        if (lastMappedParamId) {
          parameterValues[lastMappedParamId] = `${parameterValues[lastMappedParamId]}; ${extra}`;
        } else if (lastUnassignedIdx !== null && unassignedSuggestions[lastUnassignedIdx]) {
          unassignedSuggestions[lastUnassignedIdx]!.value =
            `${unassignedSuggestions[lastUnassignedIdx]!.value}; ${extra}`;
        }
      }
    } else {
      lastMappedParamId = null;
      lastUnassignedIdx = null;
    }
  }

  const track = (metadata["projectTrack"] || "").toLowerCase();
  const projectTrack = /ready.?made|off.?the.?shelf/.test(track)
    ? "ready_made"
    : /software/.test(track)
      ? "software"
      : /firmware/.test(track)
        ? "firmware"
        : "turnkey";

  const companyLine =
    content
      .match(
        /^\s*([\p{L}][\p{L}\d&.,'’() -]{2,80}?(?:limited|ltd\.?|inc\.?|corp\.?|corporation|llc|plc|gmbh))\s*$/imu,
      )?.[1]
      ?.trim() || "";

  const scopeSection = (() => {
    const headings = [...content.matchAll(/^\s*1\s*[.)-]\s*SCOPE\s*$/gim)];
    const start = headings.at(-1)?.index;
    if (start === undefined) return "";
    const bodyStart = start + headings.at(-1)![0].length;
    const remainder = content.slice(bodyStart);
    const end = remainder.search(/^\s*2\s*[.)-]\s*ARCHITECTURE\b/gim);
    return remainder
      .slice(0, end < 0 ? 1600 : end)
      .replace(/\r/g, " ")
      .replace(/[ \t]+/g, " ")
      .replace(/\n{2,}/g, " ")
      .trim()
      .slice(0, 700);
  })();

  const reviewedUnassigned: SorUnassignedSuggestion[] = [];
  let retainedRepeatedDisclosureNotice = false;
  for (const suggestion of unassignedSuggestions) {
    const searchableText = `${suggestion.label} ${suggestion.value}`;
    if (/this information should not be disclosed or reproduced/i.test(searchableText)) {
      if (retainedRepeatedDisclosureNotice) continue;
      retainedRepeatedDisclosureNotice = true;
    }
    reviewedUnassigned.push(suggestion);
  }

  return {
    customerCode: metadata["customerCode"] || "",
    customerName: metadata["customerName"] || companyLine,
    spocName: (metadata["spocName"] || "").replace(/\s*\([^)]*\)/g, "").trim(),
    spocEmail: content.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/)?.[0] || "",
    projectTitle: metadata["projectTitle"] || "",
    scopeSummary: metadata["scopeSummary"] || scopeSection || "",
    projectTrack,
    targetVolume: parameterValues["quantity"] || "",
    targetClosureDate:
      (metadata["targetClosureDate"] || "").match(/^\d{4}-\d{2}-\d{2}$/)?.[0] || "",
    feasibilityDepartments: ["EHW", "FW", "SW", "MECH", "PUR", "QA", "EMF", "MMF"],
    parameterValues,
    parameterSources,
    unassignedSuggestions: reviewedUnassigned,
    rawSnippet: text,
  };
}

/** Preserve both sides of an unmatched source statement when a reviewer maps it. */
export function formatUnassignedSorSuggestion(suggestion: SorUnassignedSuggestion): string {
  const label = suggestion.label.trim();
  const value = suggestion.value.trim();
  if (!label) return value;
  if (!value) return label;
  return `${label}: ${value}`;
}
