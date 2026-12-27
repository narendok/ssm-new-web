export function documentPaperProfile(type: string | null | undefined) {
  switch (type) {
    case "HSI":
    case "PRS":
    case "EHW-PRS":
    case "TECH-PRS":
      return "letter-engineering";
    case "OTA-GUIDE":
      return "letter-engineering-landscape";
    case "EOL-SOP":
      return "letter-eol";
    case "AIS140-INSTALL-GUIDE":
      return "letter-user-manual";
    case "DATASHEET":
      return "letter-engineering";
    case "ARCH":
    case "SYSTEM-ARCHITECTURE":
    case "ARCHITECTURE":
      return "architecture";
    default:
      return undefined;
  }
}
