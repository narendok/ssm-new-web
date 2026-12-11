export const firmwareReleaseTypes = ["firmware release", "firmware binary", "firmware build"];

export const engineeringOriginalTypes = {
  schematic: ["Schematic PDF"],
  bom: ["BOM"],
  pinout: ["Pinout schedule"],
  fixture: ["Fixture wiring"],
  firmware: ["Firmware binary"],
  unitTest: ["Unit test evidence"],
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
