import type { InputSheet } from "./project-inputs";
import { pcbReviewInputs, compareSourceDigests } from "./pcb-review-inputs";

export const pinoutInventoryHash = "51FBB88286FCDAFBEE8BDEBC09E9A186BC453004C50F044071FD620E9FD68605";
export const pinoutObservedHash = "98F637E8B9A64224B2392E4D6D17617E874215DDD698F8754888EDD8089EA8EA";
export const pinoutHold = "EHW · Resolve the connector workbook checksum mismatch and verify the board and harness revisions before using any pin assignment.";

export function buildPcbReview(sheet: InputSheet | undefined, projectId: string) {
  const inputs = pcbReviewInputs(sheet,projectId);
  if (!inputs) return;
  const changed = compareSourceDigests(pinoutInventoryHash,pinoutObservedHash) === "changed";
  const missingFields = [
    ...inputs.missing,
    changed ? pinoutHold : "EHW · Verify connector source applicability and orientation.",
    "Hardware · Record the approved reuse, modification or new PCB decision and the exact TOP/BOT revisions.",
    "Hardware · Reconcile component quantities against the selected schematic and PCB export.",
    "Manufacturing · Replace the invalid placement reference with the matching pick-and-place export.",
    "Purchasing · Obtain dated quotes, currency and authorized alternates before costing.",
    "Firmware · Confirm vehicle profile, reader interface and build compatibility.",
  ];
  return {missingFields, sections:[
    {title:"Review boundary",rows:[
      ["Engineering hold","Reference comparison only. No board, purchasing quantity, wiring or release is authorized.",inputs.reference],
    ]},
    {title:"Selected design inputs",rows:inputs.rows},
    {title:"BOM reconciliation",rows:[
      ["BOT reference","Candidate assembly BOT 3.3.5. Reject the external placement reference until version controlled.","TCU-03_AIS-140_BOT-BOM_V3.3.5_CAN-FW-TBD.xlsx · X-Y DATA!A4 · #ERROR! · SHA-256 F095E51F914BED1BDB86DD7D1B90CFE63DFECF3CD46C8B60B84632C36CD9A775"],
      ["TOP/BOT reference","EG915 workbook. The following rows describe separate source tabs. Do not add their quantities.","TCU-03_AIS-140_TOP-BOT-BOM_EG915_CAN-FW-TBD.xlsx · SHA-256 422B288B67A94F092F50BBD5591682637ED9B5E412C080AD866C1059248F62A6"],
      ["CC0603KRX7R9BB104","18 listed units and 18 designators. Applicability open.","BOT AIS-140 BOM · D3, F3"],
      ["Same MPN · unresolved","22 listed units and 16 designators. Short quantity formula has a broken reference.","Sheet2 · F2, J2, K2"],
      ["Same MPN · TOP only","6 listed units and 6 designators. TOP applicability open.","TOP AIS-140 BOM rs232 remove · D3, F3"],
    ]},
    {title:"Connector source discrepancy",rows:[
      ["Historical inventory","TCU-03_AIS-140_Connector-Pinout_16Pin-20Pin_CAN-FW-TBD.xlsx","SHA-256 "+pinoutInventoryHash],
      ["Observed copy",changed ? "Different checksum. File identity and change authorization require document control review." : "Verify source applicability before use.","SHA-256 "+pinoutObservedHash],
      ["Variant conflict","The two tabs disagree on contact functions including emergency signal power. Do not wire from this comparison.","OLD-AIS140(for alReady 50 unit) and New PCB-AIS140 · rows 11 and 16"],
    ]},
    {title:"Actions before design selection",rows:missingFields.map(item=>[item.slice(0,item.indexOf(" · ")),item.slice(item.indexOf(" · ")+3), "Evidence required"])},
  ]};
}
