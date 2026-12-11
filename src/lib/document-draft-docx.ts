import { strToU8, zipSync } from "fflate";
import type { PrintableDocumentProps, TemplateSettingsProps } from "@/components/DocumentStandardViewer";
import { supportsDraftDocx, type buildDocumentDraft, type PersistedDocumentDraftSnapshot } from "./document-draft";
import { analogScalingColumns, analogScalingSection, communicationColumns, communicationSection, failSafeColumns, failSafeSection, jigCircuitColumns, jigCircuitSection, mcuPinColumns, mcuPinSection, programmingInterfaceColumns, programmingInterfaceSection, stationFixtureTables } from "./hardware-engineering-sources";
import { dispatchRestorationColumns, dispatchRestorationSection, unitMeasurementColumns, unitMeasurementSection } from "./hardware-retest-evidence";

const word = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const office = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const packageBase = "http://schemas.openxmlformats.org/package/2006";

function escapeXml(value: string) {
  return Array.from(value).filter((character) => {
    const point = character.codePointAt(0)!;
    return point === 9 || point === 10 || point === 13 ||
      (point >= 32 && point <= 0xd7ff) || (point >= 0xe000 && point <= 0xfffd) || point >= 0x10000;
  }).join("").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function paragraph(value: string, heading = false) {
  const lines = value.split(/\r\n?|\n/).map((line) => `<w:t xml:space="preserve">${escapeXml(line)}</w:t>`);
  return `<w:p><w:r>${heading ? '<w:rPr><w:b/><w:sz w:val="28"/></w:rPr>' : ""}${lines.join("<w:br/>")}</w:r></w:p>`;
}

const engineeringTables = {
  HSI: [
    { title: mcuPinSection, columns: mcuPinColumns, widths: [700, 1350, 1200, 1050, 1650, 1250, 1650], sourceLabel: "Reviewed pinout" },
    { title: analogScalingSection, columns: analogScalingColumns, widths: [1050, 1200, 1850, 900, 2050, 1800], sourceLabel: "Reviewed schematic" },
    { title: failSafeSection, columns: failSafeColumns, widths: [1700, 1400, 1450, 2900, 1400], sourceLabel: "Reviewed DFMEA" },
    { title: programmingInterfaceSection, columns: programmingInterfaceColumns, widths: [950, 1300, 2700, 1900, 2000], sourceLabel: "Reviewed pinout" },
    { title: communicationSection, columns: communicationColumns, widths: [950, 1050, 1400, 1150, 1600, 1150, 1400, 1500, 1500, 1850], sourceLabel: "Reviewed pinout" },
  ],
  "STATION-WIRING": [
    { title: jigCircuitSection, columns: jigCircuitColumns, widths: [1000, 650, 1000, 1700, 1050, 850, 900, 1850], sourceLabel: "Reviewed fixture" },
    ...stationFixtureTables.map(table=>({ title:table.title, columns:table.columns, widths:table.columns.map(()=>Math.floor(9000/table.columns.length)), sourceLabel:"Reviewed fixture" })),
  ],
  "UNIT-EVIDENCE": [{ title: dispatchRestorationSection, columns: dispatchRestorationColumns,
    widths: [1600, 1600, 1400, 1400, 2000, 2000, 1000, 2700], sourceLabel: "Reviewed QA dispatch record" }],
} as const;

const measurementTable = {columns:unitMeasurementColumns,widths:[1350,950,1050,1000,850,650,900,1050,1450,1800,2850],sourceLabel:""};

function engineeringTable(rows: string[][], spec: {columns:readonly string[];widths:readonly number[];sourceLabel:string}, sourcePerRow = false) {
  const tableRow = (values: readonly string[], header = false) => `<w:tr>${header ? "<w:trPr><w:tblHeader/></w:trPr>" : ""}${values.map(value =>
    `<w:tc>${paragraph(value)}</w:tc>`).join("")}</w:tr>`;
  const borders = ["top", "left", "bottom", "right", "insideH", "insideV"].map(side => `<w:${side} w:val="single" w:sz="4" w:color="B8B8B8"/>`).join("");
  const grid = `<w:tblGrid>${spec.widths.map(width => `<w:gridCol w:w="${width}"/>`).join("")}</w:tblGrid>`;
  return `${sourcePerRow ? "" : paragraph(`${spec.sourceLabel}: ${rows[0]?.[2]}`)}<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${borders}</w:tblBorders></w:tblPr>${grid}${tableRow(sourcePerRow ? [...spec.columns,"Reviewed sources"] : spec.columns,true)}${rows.map(row => tableRow(sourcePerRow ? [...row.slice(3),row[2] ?? ""] : row.slice(3))).join("")}</w:tbl>`;
}

export function buildDraftDocx(
  document: PrintableDocumentProps,
  draft: ReturnType<typeof buildDocumentDraft> & { snapshot: Pick<PersistedDocumentDraftSnapshot, "requirementBaseline"> },
  settings: TemplateSettingsProps,
) {
  if (!draft.supported || !supportsDraftDocx(draft.type)) throw new Error("Word export is unavailable for this template.");

  const baseline = draft.snapshot.requirementBaseline;
  const tables = draft.type === "HSI" || draft.type === "STATION-WIRING" || draft.type === "UNIT-EVIDENCE" ? engineeringTables[draft.type] : [];
  const wideTables = tables.filter(table => table.title === communicationSection || table.title === dispatchRestorationSection);
  const pageSize = draft.sections.some(section => wideTables.some(table => section.title === table.title && section.rows.some(row => row.length === table.columns.length + 3)) ||
    draft.type === "UNIT-EVIDENCE" && section.title.startsWith(`${unitMeasurementSection} · `) && section.rows.some(row=>row.length === unitMeasurementColumns.length + 3))
    ? '<w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/>'
    : '<w:pgSz w:w="11906" w:h="16838"/>';
  const body = [
    paragraph("DRAFT · UNISSUED", true), paragraph(document.title, true),
    paragraph(`Document ${document.documentId} · ${document.revision}`),
    paragraph(`Project ${document.project} · ${document.stage}`),
    paragraph(`Template ${draft.type} · ${draft.templateVersion} · ${draft.catalogueFamilyId ?? "Unmapped"}`),
    paragraph(draft.snapshot.classification),
    paragraph(`Source: ${draft.snapshot.source?.reference ?? "No linked source"}`),
    ...(baseline ? [paragraph(`Requirements baseline: Rev ${baseline.revision} · version ${baseline.version} · ${baseline.sheetId}`)] : []),
    ...draft.sections.flatMap((section) => {
      const renderRow = ([field,value,source]:string[]) => paragraph(`${field}: ${value ?? ""}${source ? ` (${source})` : ""}`);
      if (draft.type === "UNIT-EVIDENCE" && section.title.startsWith(`${unitMeasurementSection} · `)) {
        const detailed = section.rows.filter(row=>row.length === unitMeasurementColumns.length + 3);
        return [paragraph(section.title,true),
          ...(detailed.length ? [engineeringTable(detailed,measurementTable,true)] : []),
          ...section.rows.filter(row=>row.length !== unitMeasurementColumns.length + 3).map(renderRow)];
      }
      const table = tables.find(candidate => candidate.title === section.title);
      const reviewedRows = table && section.rows.length > 0 &&
        section.rows.every(row => row.length === table.columns.length + 3 && row[2] && row[2] === section.rows[0]?.[2]);
      return [paragraph(section.title, true), ...(reviewedRows ? [engineeringTable(section.rows, table)]
        : section.rows.map(renderRow))];
    }),
    ...(draft.missingFields.length ? [
      paragraph("Outstanding review items", true),
      ...draft.missingFields.map(field => paragraph(field)),
    ] : []),
    paragraph("Review and sign-off", true),
    ...(["Prepared by", "Reviewed by", "Approved by"] as const).map((label, index) => {
      const person = [document.preparedBy, document.reviewedBy, document.approvedBy][index];
      return paragraph(`${label}: ${person ? `${person.name} · ${person.role} · ${person.status} · ${person.date}` : "Pending"}`);
    }),
  ].join("");
  const contentTypes = ["document", "header", "footer"].map((part) =>
    `<Override PartName="/word/${part}.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${part === "document" ? "document.main" : part}+xml"/>`,
  ).join("");
  return zipSync({
    "[Content_Types].xml": strToU8(`<Types xmlns="${packageBase}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>${contentTypes}</Types>`),
    "_rels/.rels": strToU8(`<Relationships xmlns="${packageBase}/relationships"><Relationship Id="rId1" Type="${office}/officeDocument" Target="word/document.xml"/></Relationships>`),
    "word/_rels/document.xml.rels": strToU8(`<Relationships xmlns="${packageBase}/relationships"><Relationship Id="rId1" Type="${office}/header" Target="header.xml"/><Relationship Id="rId2" Type="${office}/footer" Target="footer.xml"/></Relationships>`),
    "word/document.xml": strToU8(`<w:document xmlns:w="${word}" xmlns:r="${office}"><w:body>${body}<w:sectPr><w:headerReference w:type="default" r:id="rId1"/><w:footerReference w:type="default" r:id="rId2"/>${pageSize}<w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>`),
    "word/header.xml": strToU8(`<w:hdr xmlns:w="${word}">${paragraph(settings.companyName, true)}${paragraph([settings.techCenter, settings.plantLocation].filter(Boolean).join(" · "))}</w:hdr>`),
    "word/footer.xml": strToU8(`<w:ftr xmlns:w="${word}">${paragraph(settings.confidentialityNotice)}${paragraph(settings.complianceFooter)}<w:p><w:r><w:t xml:space="preserve">DRAFT · UNISSUED · Page </w:t></w:r><w:fldSimple w:instr="PAGE"/></w:p></w:ftr>`),
  });
}
