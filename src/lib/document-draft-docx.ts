import { strToU8, zipSync } from "fflate";
import type { PrintableDocumentProps, TemplateSettingsProps } from "@/components/DocumentStandardViewer";
import { supportsDraftDocx, type buildDocumentDraft, type PersistedDocumentDraftSnapshot } from "./document-draft";
import { analogScalingColumns, analogScalingSection, communicationColumns, communicationSection, connectorPinColumns, connectorPinSection, failSafeColumns, failSafeSection, fixtureRequirementColumns, fixtureRequirementSection, jigCircuitColumns, jigCircuitSection, mcuPinColumns, mcuPinSection, programmingInterfaceColumns, programmingInterfaceSection, stationFixtureTables, stationQualificationColumns, stationQualificationSection } from "./hardware-engineering-sources";
import { dispatchRestorationColumns, dispatchRestorationSection, unitMeasurementColumns, unitMeasurementSection } from "./hardware-retest-evidence";
import { isHardwareRequirementDraft } from "./hardware-requirement-trace";

import { engineeringValueKey } from "./engineering-value";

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

function paragraph(value: string, heading = false) {
  const lines = value.split(/\r\n?|\n/).map((line) => `<w:t xml:space="preserve">${escapeXml(line)}</w:t>`);
  return `<w:p><w:r>${heading ? '<w:rPr><w:b/><w:sz w:val="28"/></w:rPr>' : ""}${lines.join("<w:br/>")}</w:r></w:p>`;
}

function styledParagraph(value: string, style: "Title" | "Heading1") {
  return `<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr><w:r><w:t xml:space="preserve">${escapeXml(value)}</w:t></w:r></w:p>`;
}

const hardwareStyles = `<w:styles xmlns:w="${word}"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:pPr><w:jc w:val="center"/></w:pPr><w:rPr><w:b/><w:color w:val="000000"/><w:sz w:val="36"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:pPr><w:keepNext/><w:spacing w:before="200" w:after="80"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:color w:val="17365D"/><w:sz w:val="28"/></w:rPr></w:style></w:styles>`;

const engineeringTables = {
  HSI: [
    { title: mcuPinSection, columns: mcuPinColumns, widths: [700, 1350, 1200, 1050, 1650, 1250, 1650], sourceLabel: "Reviewed pinout" },
    { title: analogScalingSection, columns: analogScalingColumns, widths: [1050, 1200, 1850, 900, 2050, 1800], sourceLabel: "Reviewed schematic" },
    { title: failSafeSection, columns: failSafeColumns, widths: [1700, 1400, 1450, 2900, 1400], sourceLabel: "Reviewed DFMEA" },
    { title: programmingInterfaceSection, columns: programmingInterfaceColumns, widths: [950, 1300, 2700, 1900, 2000], sourceLabel: "Reviewed pinout" },
    { title: connectorPinSection, columns: connectorPinColumns, widths: [1250, 1000, 900, 550, 1000, 750, 1500, 1700], sourceLabel: "Reviewed pinout" },
    { title: communicationSection, columns: communicationColumns, widths: [950, 1050, 1400, 1150, 1600, 1150, 1400, 1500, 1500, 1850], sourceLabel: "Reviewed pinout" },
  ],
  "STATION-WIRING": [
    { title:fixtureRequirementSection,columns:fixtureRequirementColumns,widths:[1050,650,1050,1000,1950,3300],sourceLabel:"" },
    { title: jigCircuitSection, columns: jigCircuitColumns, widths: [1000, 650, 1000, 1700, 1050, 850, 900, 1850], sourceLabel: "Reviewed fixture" },
    {title:stationQualificationSection,columns:stationQualificationColumns,widths:[2000,1750,1750,3200],sourceLabel:"Reviewed qualification"},
    ...stationFixtureTables.map(table=>({ title:table.title, columns:table.columns, widths:table.columns.map(()=>Math.floor(9000/table.columns.length)), sourceLabel:"Reviewed fixture" })),
  ],
  "UNIT-EVIDENCE": [{ title: dispatchRestorationSection, columns: dispatchRestorationColumns,
    widths: [1600, 1600, 1400, 1400, 2000, 2000, 1000, 2700], sourceLabel: "Reviewed QA dispatch record" }],
} as const;

const measurementTable = {columns:unitMeasurementColumns,widths:[1350,950,1050,1000,850,650,900,1050,1450,1800,2850],sourceLabel:""};

function engineeringTable(rows: string[][], spec: {columns:readonly string[];widths:readonly number[];sourceLabel:string}, sourcePerRow = false) {
  const tableRow = (values: readonly string[], header = false) => `<w:tr><w:trPr><w:cantSplit/>${header ? "<w:tblHeader/>" : ""}</w:trPr>${values.map(value =>
    header ? `<w:tc><w:tcPr><w:shd w:fill="17365D"/></w:tcPr><w:p><w:pPr><w:keepNext/></w:pPr><w:r><w:rPr><w:b/><w:color w:val="FFFFFF"/></w:rPr><w:t>${escapeXml(value)}</w:t></w:r></w:p></w:tc>`
      : `<w:tc>${paragraph(value)}</w:tc>`).join("")}</w:tr>`;
  const borders = ["top", "left", "bottom", "right", "insideH", "insideV"].map(side => `<w:${side} w:val="single" w:sz="4" w:color="B8B8B8"/>`).join("");
  const grid = `<w:tblGrid>${spec.widths.map(width => `<w:gridCol w:w="${width}"/>`).join("")}</w:tblGrid>`;
  const caption = !sourcePerRow && spec.sourceLabel && rows[0]?.[2] ? paragraph(`${spec.sourceLabel}: ${rows[0][2]}`) : "";
  return `${caption}<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${borders}</w:tblBorders></w:tblPr>${grid}${tableRow(sourcePerRow ? [...spec.columns,"Reviewed sources"] : spec.columns,true)}${rows.map(row => tableRow(sourcePerRow ? [...row.slice(3),row[2] ?? ""] : row.slice(3))).join("")}</w:tbl>`;
}

export function buildDraftDocx(
  document: PrintableDocumentProps,
  draft: ReturnType<typeof buildDocumentDraft> & { snapshot: Pick<PersistedDocumentDraftSnapshot, "requirementBaseline" | "priorDraft"> },
  settings: TemplateSettingsProps,
) {
  if (!draft.supported || !supportsDraftDocx(draft.type)) throw new Error("Word export is unavailable for this template.");

  const baseline = draft.snapshot.requirementBaseline;
  const hsi = draft.type === "HSI";
  const interfaceSummary = hsi && draft.snapshot.requirementBaseline ? hsiInterfaceSummary(draft.sections) : "";
  const variantRows = hsi ? draft.sections.flatMap(section => section.rows.filter(row => row[0]?.startsWith("INT-0013 · "))) : [];
  const hsiHeader = `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${["top","left","bottom","right","insideV"].map(side=>`<w:${side} w:val="single" w:sz="4"/>`).join("")}</w:tblBorders></w:tblPr><w:tblGrid><w:gridCol w:w="2000"/><w:gridCol w:w="3400"/><w:gridCol w:w="3620"/></w:tblGrid><w:tr><w:tc>${paragraph(settings.companyName,true)}</w:tc><w:tc>${paragraph("Hardware–Software Interface")}${paragraph(document.project || "Project pending")}</w:tc><w:tc>${paragraph(document.documentId)}${paragraph(document.revision)}${paragraph(document.date || "Effective date pending")}</w:tc></w:tr></w:tbl>`;
  const hardware = isHardwareRequirementDraft(draft.type ?? "");
  const heading = (label: string) => hardware ? styledParagraph(label,"Heading1") : paragraph(label,true);
  const signers = [["Prepared By", document.preparedBy], ["Reviewed By", document.reviewedBy],
    [hardware ? "Controlled By" : "Approved By", document.approvedBy]] as const;
  const historical = signers.filter(([,person]) => person && person.status !== "Pending");
  const decisions = hardware ? historical : signers;
  const signOff = hardware ? `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/></w:tblPr><w:tblGrid>${signers.map(() => '<w:gridCol w:w="3000"/>').join("")}</w:tblGrid><w:tr>${signers.map(([label]) => `<w:tc>${paragraph(label)}${paragraph("Sign: __________________")}${paragraph("Date: __________________")}</w:tc>`).join("")}</w:tr></w:tbl>` : "";
  const tables = draft.type === "HSI" || draft.type === "STATION-WIRING" || draft.type === "UNIT-EVIDENCE" ? engineeringTables[draft.type] : [];
  const wideTables = tables.filter(table => table.title === communicationSection || table.title === dispatchRestorationSection);
  const pageSize = draft.sections.some(section => wideTables.some(table => section.title === table.title && section.rows.some(row => row.length === table.columns.length + 3)) ||
    draft.type === "UNIT-EVIDENCE" && section.title.startsWith(`${unitMeasurementSection} · `) && section.rows.some(row=>row.length === unitMeasurementColumns.length + 3))
    ? '<w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/>'
    : '<w:pgSz w:w="11906" w:h="16838"/>';
  const body = [
    paragraph("DRAFT · UNISSUED", true), hardware ? styledParagraph(document.title,"Title") : paragraph(document.title,true),
    paragraph(`Document ${document.documentId} · ${document.revision}`),
    paragraph(`Project ${document.project} · ${document.stage}`),
    paragraph(`Template ${draft.type} · ${draft.templateVersion} · ${draft.catalogueFamilyId ?? "Unmapped"}`),
    paragraph(draft.snapshot.classification),
    paragraph(`Source: ${draft.snapshot.source?.reference ?? "No linked source"}`),
    ...(baseline ? [paragraph(`Requirements baseline: Rev ${baseline.revision} · version ${baseline.version} · ${baseline.sheetId}`)] : []),
    ...(interfaceSummary ? [heading("Power supply and digital inputs"), paragraph(interfaceSummary)] : []),
    ...(hsi ? [heading("Variant applicability"), ...(!variantRows.length ? [paragraph("Variant not recorded in the saved requirements. Owner EHW · Release review pending")] : [engineeringTable(
      variantRows.map(([field,value,source])=>[field!,value!,source!,field!,value!]),
      {columns:["Variant requirement","Applicability"],widths:[2400,3650,2950],sourceLabel:""},true,
    )]), heading("Document revision history"), engineeringTable([
      ["", "", "", document.revision, "Draft · Unissued"],
      ...(draft.snapshot.priorDraft ? [["", "", "", draft.snapshot.priorDraft.reference, "Previous draft referenced by this revision"]] : []),
    ],{columns:["Revision or document reference","Saved status"],widths:[4700,4300],sourceLabel:""})] : []),
    ...draft.sections.flatMap(savedSection => {
      const section = hsi && variantRows.length ? {...savedSection,rows:savedSection.rows.filter(row=>!variantRows.includes(row))} : savedSection;
      const renderRow = ([field,value,source]:string[]) => paragraph(`${field}: ${value ?? ""}${source ? ` (${source})` : ""}`);
      if (draft.type === "UNIT-EVIDENCE" && section.title.startsWith(`${unitMeasurementSection} · `)) {
        const detailed = section.rows.filter(row=>row.length === unitMeasurementColumns.length + 3);
        return [heading(section.title),
          ...(detailed.length ? [engineeringTable(detailed,measurementTable,true)] : []),
          ...section.rows.filter(row=>row.length !== unitMeasurementColumns.length + 3).map(renderRow)];
      }
      const table = tables.find(candidate => candidate.title === section.title);
      if (table && (section.title === stationQualificationSection || section.title === fixtureRequirementSection)) {
        const details = section.rows.filter(row=>row.length === table.columns.length + 3);
        return [heading(section.title),
          ...section.rows.filter(row=>row.length !== table.columns.length + 3).map(renderRow),
          ...(details.length ? [engineeringTable(details,table,section.title === fixtureRequirementSection)] : [])];
      }
      const reviewedRows = table && section.rows.length > 0 &&
        section.rows.every(row => row.length === table.columns.length + 3 && row[2] && row[2] === section.rows[0]?.[2]);
      if (draft.type === "HSI" && table && !reviewedRows) {
        const details = section.rows.filter(row => row.length === table.columns.length + 3 && row[2]);
        if (details.length && details.every(row => row[2] === details[0]?.[2])) {
          return [heading(section.title), engineeringTable(details,table),
            ...section.rows.filter(row => !details.includes(row)).map(renderRow)];
        }
      }
      const stationSpecifications = draft.type === "STATION-WIRING" &&
        (section.title === "Station and fixture interconnect" || section.title === "Instrumentation and protection");
      if ((hsi || stationSpecifications) && !table && section.rows.length && section.rows.every(row => row.length === 3)) {
        const parameterLabel = (field: string) => /^[a-z][a-zA-Z0-9]+$/.test(field)
          ? field.replace(/([a-z0-9])([A-Z])/g,"$1 $2").replace(/^./, letter => letter.toUpperCase()) : field;
        return [heading(section.title), engineeringTable(
          section.rows.map(([field, value, source]) => [field!, value!, source!, parameterLabel(field!), value!]),
          {columns:[stationSpecifications ? "Station requirement" : "Parameter", "Specification details"],widths:[2400,3650,2950],sourceLabel:""}, true,
        )];
      }
      return [heading(section.title), ...(reviewedRows ? [engineeringTable(section.rows, table)]
        : section.rows.map(renderRow))];
    }),
    ...(draft.missingFields.length ? [
      heading("Outstanding review items"),
      ...draft.missingFields.map(field => paragraph(field)),
    ] : []),
    ...(decisions.length ? [heading(hardware ? "Historical review decisions" : "Review and sign-off"),
      ...decisions.map(([label,person]) => paragraph(`${label}: ${person ? `${person.name} · ${person.role} · ${person.status} · ${person.date}` : "Pending"}`))] : []),
  ].join("");
  const contentTypes = ["document", "header", "footer", ...(hardware ? ["styles"] : [])].map((part) =>
    `<Override PartName="/word/${part}.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${part === "document" ? "document.main" : part}+xml"/>`,
  ).join("");
  return zipSync({
    "[Content_Types].xml": strToU8(`<Types xmlns="${packageBase}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>${contentTypes}</Types>`),
    "_rels/.rels": strToU8(`<Relationships xmlns="${packageBase}/relationships"><Relationship Id="rId1" Type="${office}/officeDocument" Target="word/document.xml"/></Relationships>`),
    "word/_rels/document.xml.rels": strToU8(`<Relationships xmlns="${packageBase}/relationships"><Relationship Id="rId1" Type="${office}/header" Target="header.xml"/><Relationship Id="rId2" Type="${office}/footer" Target="footer.xml"/>${hardware ? `<Relationship Id="rId3" Type="${office}/styles" Target="styles.xml"/>` : ""}</Relationships>`),
    "word/document.xml": strToU8(`<w:document xmlns:w="${word}" xmlns:r="${office}"><w:body>${body}<w:sectPr><w:headerReference w:type="default" r:id="rId1"/><w:footerReference w:type="default" r:id="rId2"/>${pageSize}<w:pgMar w:top="1440" w:right="1440" w:bottom="${hardware ? "2160" : "1440"}" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>`),
    "word/header.xml": strToU8(`<w:hdr xmlns:w="${word}">${hsi ? hsiHeader : paragraph(settings.companyName, true)+(hardware ? paragraph(`${document.title} · ${document.documentId} · ${document.revision} · ${document.date || "Date pending"}`) : paragraph([settings.techCenter, settings.plantLocation].filter(Boolean).join(" · ")))}</w:hdr>`),
    "word/footer.xml": strToU8(`<w:ftr xmlns:w="${word}">${signOff}${paragraph(settings.confidentialityNotice)}${paragraph(settings.complianceFooter)}${hardware ? paragraph(draft.snapshot.classification) : ""}<w:p><w:r><w:t xml:space="preserve">DRAFT · UNISSUED · Page </w:t></w:r><w:fldSimple w:instr="PAGE"/></w:p></w:ftr>`),
    ...(hardware ? {"word/styles.xml":strToU8(hardwareStyles)} : {}),
  });
}
