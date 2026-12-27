export const firmwareReleaseTypes = ["firmware release", "firmware binary", "firmware build"];

const unitTestRecordTypes = new Set(["test run", "unit test record", "unit retest", "test evidence", "test report", "inspection", "eol test report", "dvp", "dvp&r"]);

export function isUnitTestEvidenceRecord(type: string) {
  return unitTestRecordTypes.has(type.trim().toLowerCase());
}

export function isUnitEvidenceDraftSource(type: string) {
  return isUnitTestEvidenceRecord(type) || /^(dispatch sign-off|dispatch inspection)$/i.test(type.trim());
}

export const engineeringOriginalTypes = {
  schematic: ["Schematic PDF"],
  bom: ["BOM"],
  pinout: ["Pinout schedule"],
  fixture: ["Fixture wiring"],
  certificate: ["Certificate"],
  firmware: ["Firmware binary"],
  unitTest: ["Unit test evidence", "Unit test waveform"],
} as const;

export type EngineeringOriginal = {
  recordId: string;
  documentId: string;
  fileId: string;
  revision: string;
  name: string;
  documentType: string;
  checksum: string;
  verified: boolean;
};
