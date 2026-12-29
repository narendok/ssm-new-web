import type { DocumentContentSection, DocumentDraftTable } from "./document-draft";
import type { InputSheet } from "./project-inputs";
import { normalizeFrozenRequirementSourceNote } from "./hardware-requirement-trace";

export type AIS140DatasheetDraft = { sections: DocumentContentSection[]; missingFields: string[] };

const amendment3 = "AIS-140 Amendment 3 (04/2026) · Final 1779276238_6_AIS-140 with Amd 3.pdf · Rev 01 · SHA-256 f9197770a201e305e76a08235bdcfb2954a2dc6c0ee120a7a123ebba2f5fb5e7";
const datasheetReference = "TCU-03_AIS-140_SSM-AIS140-001_Datasheet_CONTENT_FINAL.docx · SHA-256 AC3C6BC4651A2A464064A675E121B9C285540A10E22FEFD3E233509390EB15FD";
const sourceDisposition = "Reference-only; not adopted for this project until the exact hardware/firmware revision is reviewed.";

const referenceValue = (value: string) => `${value} · ${sourceDisposition}`;
const referenceTable = (title: string, columns: string[], rows: string[][], level?: 2 | 3): DocumentDraftTable => ({
  ...(title ? { title } : {}), columns, rows, source: datasheetReference, ...(level ? { level } : {}),
});

/**
 * Compose the project datasheet using the supplied TCU-03 reference's actual
 * heading order and eight native table schemas. Product values copied from that
 * reference remain explicitly reference-only; this project contributes only its
 * approved requirements, their provenance, and evidence-backed project values.
 */
export function buildAIS140DatasheetDraft(sheet: InputSheet | undefined): AIS140DatasheetDraft | undefined {
  if (!sheet || sheet.status !== "Approved" || !sheet.project_record_id) return undefined;

  const selected = sheet.custom_parameters.flatMap(parameter => {
    const match = parameter.label.match(/^(INT-\d{4}|AIS140-[A-Z0-9-]+) · /i);
    const id = match?.[1]?.toUpperCase();
    const saved = sheet.parameter_values[parameter.id];
    if (!id || !saved) return [];
    return [{
      id,
      label: parameter.label.replace(/^(?:INT-\d{4}|AIS140-[A-Z0-9-]+) · /i, "").trim() || id,
      applicable: saved.required !== false,
      value: saved.required === false
        ? saved.exclusionReason?.trim() || "Approved as not applicable; rationale not recorded"
        : saved.finalValue?.trim() || "No final value recorded in the approved baseline",
      source: normalizeFrozenRequirementSourceNote(saved.source?.trim() || sheet.source_record?.reference || "Source citation not recorded", sheet),
    }];
  });
  if (!selected.some(row => row.id === "AIS140-A3-TRAILER-ID")) return undefined;

  const baseline = `Approved / frozen · Rev ${sheet.revision} · v${sheet.version}`;
  const sourceFor = (id: string) => selected.find(row => row.id === id);
  const projectValue = (id: string, label: string, fallback: string) => {
    const row = sourceFor(id);
    if (!row) return fallback;
    return `${label}: ${row.applicable ? row.value : `Excluded by approved scope · ${row.value}`}`;
  };
  const traceRows = selected.map(row => [
    `${row.id} · ${row.label}`,
    `${row.applicable ? "Approved applicable" : "Approved excluded"} · ${row.value}`,
    `Approved Rev ${sheet.revision} v${sheet.version} · ${row.source}`,
  ]);
  const referenceRows = (items: [string, string][]) => items.map(([field, value]) => [field, referenceValue(value)]);

  const specificationRows = [
    ["GPS / GNSS Specification :", "Reference-source group; no project receiver performance values are implied."],
    ...referenceRows([
      ["Constellation Supports", "GNSS (IRNSS / NavIC, GPS, GLONASS, BeiDou, Galileo, QZSS, GAGAN)"],
      ["Receive Frequency", "GPS L1 (1575.42 MHz) & IRNSS / NavIC L5 (1176.45 MHz)"],
      ["Position Accuracy", "< 5 m CEP"],
      ["Acquisition Sensitivity", "-145 dBm"],
      ["Tracking Sensitivity", "-161 dBm"],
      ["GPS Location Time (TTFF)", "Hot Start < 10 s · Warm Start < 60 s · Cold Start < 120 s"],
    ]),
    ["Network Specification (Quectel EG915U-CN) :", "Reference-source group; module identity and network-band compatibility are not selected for this project."],
    ...referenceRows([
      ["Cellular Module", "Quectel EG915U-CN (LTE Cat 1 bis, Max 10 Mbps DL / 5 Mbps UL)"],
      ["4G LTE Bands", "LTE-FDD: B1 / B3 / B5 / B8 · LTE-TDD: B34 / B38 / B39 / B40 / B41"],
      ["2G Fallback Bands", "GSM / GPRS: 900 / 1800 MHz (B3 / B8)"],
    ]),
    ["Peripherals :", "Reference-source group; pin mapping requires the selected, approved PCB revision."],
    ...referenceRows([
      ["Digital Inputs", "4"], ["Analog Inputs", "2"], ["Digital Outputs", "2"], ["CAN", "2 Channels"],
      ["Vehicle Protocols", "ISO-11898, J1939, OBD-II Supported"], ["Serial Communication", "1 × UART"],
    ]),
    ["General Specification :", "Reference-source group; values below are not project-approved."],
    ...referenceRows([
      ["Place of Origin", "Delhi, India"], ["Type / Part Code", "SSMAIS140001"],
      ["Battery Backup", "3.7 V, 2000 mAh Li-ion battery (~480 hours in Sleep Mode; > 8 hours active tracking)"],
      ["Dimension", "125 × 110 × 43 mm"], ["Weight", "~300 grams"], ["Operating Temperature", "-20°C to +85°C"],
      ["Enclosure Material", "Automotive-grade Flame-Retardant Polycarbonate"], ["Flash Memory", "128 Mb"],
      ["RAM", "144 KB"],
      ["Working Voltage", `${projectValue("INT-0047", "Approved nominal supply", "No approved nominal supply value is linked.")} · Source claim: 8 V–60 V DC, reference-only and not adopted`],
      ["Overvoltage Protection", "Yes, up to 60 V DC (with reverse polarity protection)"],
      ["Current Consumption", "Normal Operating Current: ~125 mA @ 12V · Sleep Current: ≤ 4 mA"],
      ["Transmission Protocol", "TCP/IP, HTTP/HTTPS, SMS (Fallback) — Dual-IP Simultaneous Transmission"],
      ["Accelerometer & Gyro Sensor", "6-Axis IMU (±2/4/8/16g full scale · ±125/±250/±500/±1000/±2000 dps full scale)"],
    ]),
    ["Approved project behavior", `${projectValue("INT-0022", "GNSS/location", "GNSS/location requirement is not selected in the approved baseline.")} · ${projectValue("INT-0026", "Vehicle/asset monitoring", "Vehicle/asset monitoring requirement is not selected in the approved baseline.")}`],
    ["Approved trailer identification", projectValue("AIS140-A3-TRAILER-ID", "Trailer RFID requirement", "Not selected in the approved baseline.")],
  ];

  const featureRows = referenceRows([
    ["GPS / GNSS", "GNSS (GPS, GLONASS, BeiDou, Galileo, QZSS, GAGAN) & IRNSS (NavIC)"],
    ["Antenna", "Internal High-Gain GNSS & Cellular Antennas"],
    ["Driver Behavior", "Harsh Acceleration / Braking / Sharp Turning / Tilt & Crash Detection"],
    ["Vehicle Communication", "CAN hardware interface; J1939 and OBD-II diagnostics are optional firmware features subject to vehicle profile and firmware verification"],
    ["Remote Diagnostics", "YES"], ["IVN (In-Vehicle Networking)", "YES"],
    ["Over-The-Air Flashing", "YES (FOTA / DFOTA & Remote Configuration)"],
    ["Data Buffer", "YES (> 40,000 offline records stored in non-volatile Flash)"],
    ["Geo Fencing", "YES"], ["SIM", "Embedded M2M eSIM (AIS-140 compliant multi-operator support)"],
    ["Immobilizer", "Optional (By external low-side relay)"],
    ["Tamper Detection", "YES (Enclosure open, main power disconnect, SOS wire-cut alerts)"],
  ]);

  const storageRows = [
    ["STORAGE"],
    [referenceValue("On-board Flash Memory — 128 Mb SPI Flash")],
    [referenceValue("External SD Card Memory — MicroSD up to 32 GB (Optional when specially required)")],
    ["ENVIRONMENTAL"],
    [referenceValue("Temperature — -20°C to +85°C (Operation) · -40°C to +85°C (Storage)")],
    [referenceValue("Humidity — 5%–95% RH (Non-condensing)")],
    ["MECHANICAL"],
    [referenceValue("Mounting — Industrial Double-sided Adhesive Tape or M6 Bolts")],
    [referenceValue("Ingress Protection — IP67 (Dust-tight and water immersion protected)")],
  ];

  const peripheralRows = [
    ["Digital Inputs", "4", "Active High / Active Low configurable", "2.7 V", "15 V"],
    ["Analog Inputs", "2", "Analog / resistive sensor input (12-bit ADC)", "0.1 V", "15 V"],
    ["Digital Outputs", "2", "Low-side / 12 V drive control outputs", "2.7 V", "15 V"],
  ].map(row => row.map(value => `${value} · ${sourceDisposition}`));

  const botLedRows = [
    ["Main Power LED", "Green", "Indicates baseboard power ON", "Solid ON when external system power is present"],
    ["Battery Charging Status LED", "Blue", "Indicates internal battery charging state", "ON when charging; OFF on full charge"],
  ].map(row => row.map(value => `${value} · ${sourceDisposition}`));
  const topLedRows = [
    ["Module Power ON LED", "Red", "Indicates RF/Network board power ON", "Solid ON when RF/Network module is powered"],
    ["Network LED", "Green", "Network / connectivity status", "No network: slow blink (1800 ms); home registered: blink (266 ms); data transfer: fast blink (62 ms)"],
    ["GPS Status LED", "Blue", "GPS Fix / No-Fix indication", "OFF until valid GNSS fix; 1 Hz blink when fix is established"],
  ].map(row => row.map(value => `${value} · ${sourceDisposition}`));

  const connectorRows = [
    ["1", "Battery +", "Power Input", "Main vehicle battery supply", "8 V–60 V DC", "Solid Red"],
    ["2", "Ignition", "DI", "Ignition key switch sense", "Active High (ON at ignition)", "Black on Yellow"],
    ["3", "CAN_H (250 kbps)", "CAN", "CAN High", "CAN physical interface", "Red on Yellow"],
    ["4", "CAN_L (250 kbps)", "CAN", "CAN Low", "CAN physical interface", "Red on Green"],
    ["5", "Panic button input sense", "DI", "Low detect on pressing or cutting wire of panic button", "Active Low", "Blue"],
    ["6", "Resistive load", "AI (ADC)", "Fuel level sensor input", "0.1 V–15 V Analog", "Violet"],
    ["7", "Serial_TX", "UART", "Serial Transmit", "UART", "Yellow"],
    ["8", "Serial_RX", "UART", "Serial Receive", "UART", "Green"],
    ["9", "Reverse / Panic button Power", "DI", "Reverse gear detect / Panic button Power", "12 V / 24 V Active High", "Brown"],
    ["10", "Buzzer", "DO", "External buzzer output", "12 V, triggered by GPS speed", "Grey"],
    ["11", "Oil Pressure", "DI", "Ground sense when oil pressure is low", "Active Low Sense", "Brown on Yellow"],
    ["12", "Panic button LED", "DO", "LED blink control of panic button", "Status LED Driver Output", "Yellow on White"],
    ["13", "Coolant Temperature", "AI(ADC)", "Coolant temperature sensor", "0.1 V–15 V Analog ADC", "Yellow on Blue"],
    ["14", "Spare / Panic button Power", "—", "Reserved for future expansion / Panic button Power", "—", "Orange"],
    ["15", "Ground", "Power GND", "System & chassis ground", "0 V", "Black"],
    ["16", "Relay_output", "DO", "Low-side switching control", "Immobilization / external relay", "White"],
  ].map(row => [row[0]!, row[1]!, row[2]!, `${row[3]} · ${sourceDisposition}`, `${row[4]} · reference-only`, `${row[5]} · reference-only`]);

  return {
    sections: [
      {
        title: "AIS-140 Variants", headingLevel: 1, rows: [],
        tables: [referenceTable("", ["Variant or feature", "Applicability"], [
          ["Standard AIS-140", referenceValue("For non-OBD vehicles; generic AIS-140 functions, including Panic and its dedicated indicator. OBD diagnostics and CAN-derived RPM do not apply.")],
          ["CAN/OBD", referenceValue("Dhruv-A140 hardware CAN interface; CAN/OBD diagnostics are optional firmware behavior and require selected vehicle profile and verification.")],
          ["Optional RPM over CAN", referenceValue("CAN/OBD variant only; mapping and firmware support require verification. Not approved for mandatory EOL acceptance without an approved mapping and method.")],
          ["Project decision", "Variant not selected in the approved project baseline. Reference rows above are not the project's configuration."],
        ])],
      },
      {
        title: "Overview :", headingLevel: 2, rows: [],
        paragraphs: [
          "Synthetic Shared TEST datasheet for the AIS140 Amendment 3 haulage-tracker project. Internal engineering draft only; it is not a released product datasheet, product certification, or evidence of statutory approval.",
          `Project ${sheet.project_record_id} uses requirements baseline ${baseline}. Only the approved rows in the traceability appendix are project decisions. Hardware model, PCB, TOP/BOT, harness, firmware, and interface variants remain unselected.`,
          `Layout reference: ${datasheetReference}. The controlled reference values below are retained for comparison and explicitly marked as not adopted for this project.`,
        ],
      },
      {
        title: "Specification :", headingLevel: 2, rows: [],
        tables: [
          referenceTable("", ["Parameter", "Specification Details"], specificationRows),
          referenceTable("Possible FEATURES (On Demand)", ["Possible FEATURES (On Demand)", "Remarks"], featureRows, 3),
          referenceTable("STORAGE / ENVIRONMENTAL / MECHANICAL", ["Reference category / specification"], storageRows, 3),
        ],
      },
      {
        title: "IO Pins Configuration :", headingLevel: 2, rows: [],
        paragraphs: ["Reference peripheral capacities and voltage thresholds are shown only for comparison. Project pin assignment, I/O electrical limits, and compatibility remain unapproved until the exact PCB and harness revision are selected."],
        tables: [referenceTable("", ["Peripherals", "Pins", "Remarks", "Min Voltage (V)", "Max Voltage (V)"], peripheralRows)],
      },
      {
        title: "Considered Standards :", headingLevel: 2, rows: [],
        paragraphs: [
          `${amendment3}. Its applicability is recorded in the approved project requirement baseline; that is not a certification result.`,
          "IS 16722:2018 is cited by the approved synthetic trailer RFID requirement. QA acceptance criteria and device-side reader compatibility still require project evidence.",
          "CAN/OBD and Fleet App are not treated as connected project interfaces. The source pack does not establish a selected CAN firmware revision or an approved Fleet App API contract.",
        ],
      },
      { title: "LEDs Indicators :", headingLevel: 2, rows: [], paragraphs: ["The following indicator tables reproduce the reference structure; board variants and LED behavior are not selected or approved for this project."] },
      {
        title: "BOT PCB (Base Board – v3.3.5)", headingLevel: 3, rows: [],
        tables: [referenceTable("", ["LED Name", "Color", "Function", "Notes"], botLedRows)],
      },
      {
        title: "TOP PCB (RF/Network Module – v3.0.5)", headingLevel: 3, rows: [],
        tables: [referenceTable("", ["LED Name", "Color", "Function", "Behavior / Notes"], topLedRows)],
      },
      {
        title: "16-Pin Connector :", headingLevel: 2, rows: [],
        paragraphs: ["These are the reference-pack pinout values, not an approved project pinout. Do not use them for wiring, installation, test execution, or release until the selected connector/board/harness revisions and variant applicability are reviewed."],
        tables: [referenceTable("", ["Pin", "Signal Name", "I/O Type", "Signal Description", "Typical Level / Note", "Wire Color"], connectorRows)],
      },
      { title: "Approved requirement traceability", headingLevel: 2, rows: traceRows },
    ],
    missingFields: [
      "Approved product model, order code and exact hardware revision",
      "Owner-approved operating limits, power/current and transient values",
      "Selected PCB/TOP/BOT, connector, harness and controlled drawings",
      "Firmware version/hash and approved GNSS/cellular/RFID interface details",
      "Mechanical dimensions, mass, mounting, ingress and environment claims",
      "LED behavior, labels, serial traceability and product images",
      "QA-approved EMC, environmental and functional evidence",
      "Authorized document technical review and release approval",
    ],
  };
}
