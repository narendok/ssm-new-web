import type { SorUnassignedSuggestion } from "./sor-parser";

export type GuidedRequirementDraft = {
  projectTitle: string;
  scopeSummary: string;
  parameterValues: Record<string, string>;
  parameterSources: Record<string, { label: string; line: number; sourceType: "wizard" }>;
  unassignedSuggestions: SorUnassignedSuggestion[];
  rawSnippet: string;
};

/** Keep only valid master-catalogue selections while preserving blank values for later review. */
export function normalizeGuidedMasterSelections(selected: unknown, knownIds: ReadonlySet<string>): Array<readonly [string, string]> {
  if (!selected || typeof selected !== "object" || Array.isArray(selected)) return [];
  return Object.entries(selected as Record<string, unknown>).flatMap(([id, value]) =>
    /^(?:INT-\d{4}|AIS140-A3-TRAILER-ID)$/.test(id) && knownIds.has(id) && typeof value === "string"
      ? [[id, value.trim().slice(0, 2000)] as const]
      : [],
  );
}

const AUTO_MAPPED_KEYS = new Set([
  "voltageSystem", "has4G", "has2G", "targetCountries", "targetCountry", "simType", "gnssOption",
  "hasCAN", "pins", "hasRS485", "hasRS232", "ipRating", "dimL", "dimW", "dimH", "batteryType",
  "tempRange", "protoBatch", "pilotBatch", "sopAnnual", "vehicle", "installLoc", "mountScheme",
  "powerQuality", "enclosurePreset", "connectorOption", "custConnectorPN", "saltSpray", "customRequirements", "masterRequirements", "masterRequirementsOnly",
]);

function displayValue(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

function flattenSuggestions(value: unknown, path: string, result: Array<{ label: string; value: string }>): void {
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      if (item && typeof item === "object") {
        const row = item as Record<string, unknown>;
        const meaningful = [row["type"], row["label"], row["purpose"], row["spec"], row["text"]]
          .map(displayValue).filter(Boolean);
        if (meaningful.length) result.push({ label: `${path} ${index + 1}`, value: meaningful.join(" · ") });
        else flattenSuggestions(item, `${path} ${index + 1}`, result);
      } else {
        const text = displayValue(item);
        if (text) result.push({ label: `${path} ${index + 1}`, value: text });
      }
    });
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      flattenSuggestions(child, `${path} · ${key.replace(/([A-Z])/g, " $1")}`, result);
    }
    return;
  }
  const text = displayValue(value);
  if (text) result.push({ label: path, value: text });
}

/** Turn the guided HTML state into known draft fields plus visible, reviewable unmapped suggestions. */
export function guidedConfigurationToDraft(state: Record<string, unknown>): GuidedRequirementDraft {
  const text = (value: unknown) => displayValue(value);
  const enabled = (key: string) => state[key] === true;
  const pins = Array.isArray(state["pins"]) ? state["pins"].filter((pin): pin is Record<string, unknown> => Boolean(pin) && typeof pin === "object") : [];
  const countPins = (type: string) => pins.filter(pin => pin["type"] === type).length;
  const pinSummary = (type: string) => pins.filter(pin => pin["type"] === type)
    .map(pin => [pin["label"], pin["purpose"], pin["spec"]].map(text).filter(Boolean).join(" — ")).filter(Boolean).join("; ");
  const values: Record<string, string> = {
    system_voltage: text(state["voltageSystem"]),
    cellular: [enabled("has4G") ? "4G/LTE" : "", enabled("has2G") ? "2G fallback" : ""].filter(Boolean).join("; "),
    region: Array.isArray(state["targetCountries"]) ? state["targetCountries"].map(text).filter(Boolean).join(", ") : text(state["targetCountry"]),
    sim: text(state["simType"]),
    gnss: text(state["gnssOption"]),
    can: enabled("hasCAN") ? `${Math.max(1, countPins("CAN"))} CAN interface requested; confirm protocol, speed and topology.` : "No CAN interface selected in wizard draft.",
    digital_inputs: `${countPins("DI")} digital input(s)${pinSummary("DI") ? `: ${pinSummary("DI")}` : ""}`,
    digital_outputs: `${countPins("DO")} digital output(s)${pinSummary("DO") ? `: ${pinSummary("DO")}` : ""}`,
    analog_inputs: `${countPins("AI")} analog input(s)${pinSummary("AI") ? `: ${pinSummary("AI")}` : ""}`,
    serial_ports: [enabled("hasRS485") ? "RS485" : "", enabled("hasRS232") ? "RS232" : ""].filter(Boolean).join(", "),
    ip: text(state["ipRating"]),
    dimensions: [state["dimL"], state["dimW"], state["dimH"]].map(text).every(Boolean) ? `${text(state["dimL"])} × ${text(state["dimW"])} × ${text(state["dimH"])} mm` : "",
    battery: text(state["batteryType"]),
    temperature: state["tempRange"] ? `Wizard preset: ${text(state["tempRange"])}. Confirm numeric minimum/maximum with customer.` : "",
    quantity: `Prototype: ${text(state["protoBatch"])}; pilot: ${text(state["pilotBatch"])}; annual production: ${text(state["sopAnnual"])}`,
    use_case: `Vehicle: ${text(state["vehicle"])}; installation: ${text(state["installLoc"])}; mounting: ${text(state["mountScheme"])}; power profile: ${text(state["powerQuality"])}`,
  };
  const master = state["masterRequirements"];
  const masterOnly = state["masterRequirementsOnly"] === true;
  if (masterOnly) {
    for (const id of Object.keys(values)) delete values[id];
  }
  if (master && typeof master === "object" && !Array.isArray(master)) {
    for (const [id, value] of Object.entries(master)) {
      if (/^INT-\d{4}$/.test(id) && typeof value === "string" && value.trim()) values[id] = value.trim().slice(0, 2000);
    }
  }
  const parameterValues = Object.fromEntries(Object.entries(values).filter(([, value]) => value.trim()));
  const parameterSources = Object.fromEntries(Object.keys(parameterValues).map((key, index) => [key, {
    label: `Guided requirements · ${key.replace(/_/g, " ")}`,
    line: index + 1,
    sourceType: "wizard" as const,
  }]));
  const extra: Array<{ label: string; value: string }> = [];
  for (const [key, value] of Object.entries(state)) {
    if (masterOnly) break;
    if (AUTO_MAPPED_KEYS.has(key)) {
      if (key === "pins" || key === "customRequirements") flattenSuggestions(value, key === "pins" ? "Pin detail" : "Custom requirement", extra);
      continue;
    }
    flattenSuggestions(value, key.replace(/([A-Z])/g, " $1"), extra);
  }
  const unassignedSuggestions = extra.map((item, index) => ({
    id: `wizard-${index + 1}`,
    label: item.label,
    value: item.value,
    line: index + 1,
  }));
  const rawSnippet = JSON.stringify({ source: "Auto-guided requirements wizard", status: "Draft suggestions; customer confirmation required", wizardConfiguration: state }).slice(0, 30000);
  return {
    projectTitle: `${text(state["vehicle"]) || "Device"} requirements · Draft`,
    scopeSummary: "Auto-guided vehicle/device requirement suggestions. Review with the customer; wizard defaults are not approved requirements.",
    parameterValues,
    parameterSources,
    unassignedSuggestions,
    rawSnippet,
  };
}
