import { parseDocumentLogo } from "./document-logo";
import { strToU8, zipSync } from "fflate";
import type { PersistedDocumentDraftSnapshot } from "./document-draft";
import { hardwareDraftParameterLabel, verificationScopeSection } from "./hardware-requirement-trace";
import { engineeringValueKey } from "./engineering-value";
import { blockedTestRequirements, bringUpProcedureColumns, bringUpProcedureSection, fixtureRequirementColumns, fixtureRequirementSection, jigCircuitColumns, jigCircuitSection, nominalToleranceIssue, reviewedFunctionalCriteriaSection, reviewedTestPlanSection, stationFixtureTables, stationQualificationColumns, stationQualificationSection } from "./hardware-engineering-sources";
import { analogScalingColumns, analogScalingSection, communicationColumns, communicationSection, connectorPinColumns, connectorPinSection, failSafeColumns, failSafeSection, mcuPinColumns, mcuPinSection, programmingInterfaceColumns, programmingInterfaceSection } from "./hardware-engineering-sources";

const sheetNames = ["Procedure", "EOL Setup", "Test Parameters", "Jig Connection Map", "Firmware and Jig Handoff"];
const matrixHeaders = [
  "Test ID", "Stage", "Net / Test Point", "Stimulus / Condition", "Nominal Expected", "Requirement / Master ID", "Verification specification & revision",
  "Min / Max Tolerance", "Tolerance Source & Revision", "Actual Reading", "Units",
  "Result (PASS/FAIL/BLOCKED/NT/NA)", "Tech Initials", "Timestamp", "Requirement provenance",
];
const namespace = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const relationships = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const packageRelationships = "http://schemas.openxmlformats.org/package/2006/relationships";
const specificationReference = "TCU03_HND_RA_20261123 · Rev 1.0 · Bring-Up Procedure";
const procedureControls = [
  ["Mandatory power isolation", "Power the DUT off before mating harnesses, attaching probes, moving jumpers, or changing load connections.", specificationReference],
  ["Required stage order", "Visual and ESD check → unpowered continuity and short check → current-limited power-up → rail verification → programming → functional and communication checks → shipping configuration restoration.", specificationReference],
  ["Before energizing", "Verify the locked requirements, schematic, BOM, pinout and approved current-limit setting. Stop if any required source or setting is missing.", specificationReference],
  ["Before dispatch", "Verify restoration to the released shipping configuration and retain the applicable inspection and raw test evidence.", specificationReference],
];
const runRecordFields = ["DUT serial", "PCB serial and revision", "Firmware build used", "Fixture and station revision", "Instrument and calibration references", "Operator initials", "Run timestamp and time zone", "Recorded disposition", "Evidence or NCR reference"];

function xml(value: string) {
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

type WorkbookControl = {
  title: string;
  company?: string;
  logoImage?: string | undefined;
  documentId?: string;
  revision?: string;
  classification?: string | undefined;
  registration?: { name: string; date: string } | undefined;
};

function sheetXml(rows: string[][], widths: number[], control: WorkbookControl, filterRange?: string, printAcrossPages = false) {
  const filterHeader = Number(filterRange?.match(/^A(\d+)/)?.[1] ?? 0);
  const columns = widths.map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`).join("");
  const data = rows.map((row, index) => `<row r="${index + 1}">${row.map((value, col) =>
    `<c r="${String.fromCharCode(65 + col)}${index + 1}" s="${index + 1 === filterHeader || index === 0 ? 2 : 1}" t="inlineStr"><is><t xml:space="preserve">${xml(col === 0 ? hardwareDraftParameterLabel(value) : value)}</t></is></c>`,
  ).join("")}</row>`).join("");
  const printText = (value: string, limit: number) => {
    const escaped = value.replace(/\s+/g, " ").replaceAll("&", "&&");
    const fits = escaped.slice(0, limit);
    return /(?:^|[^&])(?:&&)*&$/.test(fits) ? fits.slice(0, -1) : fits;
  };
  const hasLogo = Boolean(parseDocumentLogo(control.logoImage));
  const header = `${hasLogo ? "&L&G" : ""}&C&"Arial,Bold"&9${printText(control.title, 70)}\n&"Arial,Regular"${[
    printText(control.company ?? "", 30), printText(control.documentId ?? "", 95), printText(control.revision ?? "", 15),
  ].filter(Boolean).join(" · ")}`;
  const classification = control.classification ? `\n${printText(control.classification, 72)}` : "";
  const registration = control.registration
    ? `&C&"Arial,Regular"&9Registered by ${printText(control.registration.name, 44)}\n${printText(control.registration.date, 22)}`
    : "";
  const footer = `&L&"Arial,Regular"&9Draft · Unissued${classification}${registration}&R&"Arial,Regular"&9Page &P of &N`;
  return `<worksheet xmlns="${namespace}" xmlns:r="${relationships}"><sheetPr><pageSetUpPr fitToPage="${printAcrossPages ? 0 : 1}"/></sheetPr><cols>${columns}</cols><sheetData>${data}</sheetData>${filterRange ? `<autoFilter ref="${filterRange}"/>` : ""}
    <pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>
    <pageSetup paperSize="9" orientation="landscape" ${printAcrossPages ? `scale="85"` : `fitToWidth="1" fitToHeight="0"`}/>
    <headerFooter scaleWithDoc="0"><oddHeader>${xml(header)}</oddHeader><oddFooter>${xml(footer)}</oddFooter></headerFooter>${hasLogo ? `<legacyDrawingHF r:id="rId1"/>` : ""}</worksheet>`;
}

export function buildHardwareDraftWorkbook(snapshot: PersistedDocumentDraftSnapshot, title: string, control: Omit<WorkbookControl, "title"> = {}) {
  if (snapshot.templateType !== "BRINGUP-MATRIX" || snapshot.releaseStatus !== "Unissued") {
    throw Error("A saved unissued Bring-Up & Test draft is required.");
  }
  const source = snapshot.requirementBaseline;
  const meta = [
    [title, "Draft · Unissued"],
    ["Project", snapshot.projectReference || "Not recorded"],
    ["Requirements baseline", source ? `Rev ${source.revision} · version ${source.version} · ${source.sheetId}` : "Not recorded"],
    [],
  ];
  const sections = new Map(snapshot.sections.map(({ title, rows }) => [title, rows]));
  const setupRows = sections.get("EOL Setup") ?? [];
  const isVariantRequirement = ([label]: string[]) => /^INT-0013(?: · |$)/.test(label ?? "");
  const variantRequirements = setupRows.filter(isVariantRequirement);
  const sourceApplicability = sections.get("Engineering source applicability") ?? [];
  const variantApplicability = [
    ["Variant Applicability"],
    ["Field", "Draft value", "Source"],
    ...(variantRequirements.length ? variantRequirements : [[
      "INT-0013 · Required product variant",
      "Variant not recorded in this saved draft",
      "Owner EHW · Confirm applicability before using variant-specific sources",
    ]]),
    ...sourceApplicability,
    [],
  ];
  const plannedVerification = sections.get(verificationScopeSection) ?? [];
  const circuitReview = sections.get(jigCircuitSection) ?? [];
  const circuitRows = circuitReview.filter(row => row.length === jigCircuitColumns.length + 3).map(row => [...row.slice(3), row[2] ?? ""]);
  const fixtureLinks = sections.get(fixtureRequirementSection) ?? [];
  const detailedFixtureLinks = fixtureLinks.filter(row => row.length === fixtureRequirementColumns.length + 3);
  const procedureReview = sections.get(bringUpProcedureSection) ?? [];
  const procedureRows = procedureReview.filter(row => row.length === bringUpProcedureColumns.length + 3).map(row => [...row.slice(3), row[2] ?? ""]);
  const testRows = sections.get("Test Parameters") ?? [];
  const reviewedPlan = sections.get(reviewedTestPlanSection);
  const planByMaster = new Map(reviewedPlan?.map(row=>[row[0],row]));
  const functionalByMaster = new Map<string,string[][]>();
  for (const row of sections.get(reviewedFunctionalCriteriaSection) ?? []) {
    if (row[0]) functionalByMaster.set(row[0],[...(functionalByMaster.get(row[0]) ?? []),row]);
  }
  const showFunctional = functionalByMaster.size > 0;
  const testHeaders = showFunctional ? [...matrixHeaders,"Functional pass criterion","Functional criterion source & revision"] : matrixHeaders;
  const testBlockers = blockedTestRequirements(snapshot.sections);
  const tolerances = new Map<string, string[][]>();
  for (const row of sections.get("Reviewed test tolerances") ?? []) {
    if (row[0]) tolerances.set(row[0], [...(tolerances.get(row[0]) ?? []), row]);
  }
  const tracedByValue = new Map<string, { label: string; value: string; sources: Set<string> }>();
  for (const [label = "", value = "", source = ""] of [
    ...testRows.filter(([field]) => /^INT-\d{4} · /.test(field ?? "")),
    ...(sections.get("Applicable locked master requirements") ?? []),
  ]) {
    const master = label.match(/^INT-\d{4}(?= · |$)/)?.[0];
    const key = JSON.stringify([master ?? label, engineeringValueKey(value)]);
    const entry = tracedByValue.get(key);
    if (entry) {
      if (source) entry.sources.add(source);
    } else tracedByValue.set(key, {label,value,sources:new Set(source ? [source] : [])});
  }
  const traced = [...tracedByValue.values()].map(({label,value,sources}) => [label,value,[...sources].join(" | ")]);
  const withheld = new Set((sections.get("Withheld test tolerances") ?? []).map(([id]) => id));
  const nominalIssues = new Map<string, string>();
  for (const [label, value] of traced) {
    const id = (label ?? "").split(" · ")[0] ?? "";
    const limits = tolerances.get(id);
    if (limits?.length !== 1) continue;
    const issue = nominalToleranceIssue(id, value ?? "", limits[0]?.[1] ?? "", limits[0]?.[3] ?? "");
    if (issue) nominalIssues.set(id, issue);
  }
  const files: Record<string, Uint8Array> = {};
  const printTitleRows = new Map<number, number>();
  sheetNames.forEach((name, index) => {
    const fixtureRows = stationFixtureTables.filter(table=>table.tab === name).flatMap(table=>{
      const savedRows = sections.get(table.title) ?? [];
      if (!savedRows.length) return [];
      const detailed = savedRows.filter(row=>row.length === table.columns.length + 3);
      return [[],[table.title], ...savedRows.filter(row=>!detailed.includes(row)),
        ...(detailed.length ? [[...table.columns,"Reviewed fixture revision"],...detailed.map(row=>[...row.slice(3),row[2] ?? ""])] : [])];
    });
    const qualification = name === "EOL Setup" ? sections.get(stationQualificationSection) ?? [] : [];
    const challengeRows = qualification.filter(row => row.length === stationQualificationColumns.length + 3);
    const templateRows = (sections.get(name) ?? [])
      .filter(row => name === "EOL Setup" ? !isVariantRequirement(row) :
        name !== "Test Parameters" || !/^INT-\d{4} · /.test(row[0] ?? ""))
      .map(([field, value, provenance]) => [field ?? "", value ?? "", provenance ?? ""]);
    const matrix = traced.map(([label, value, provenance]) => {
      const [id = "", ...parts] = hardwareDraftParameterLabel(label ?? "").split(" · ");
      const [, legacyUnit = "", legacyOwner = ""] = provenance?.split(" · ") ?? [];
      const units = provenance?.match(/(?:^| · )Unit (.+?)(?= · | \| |$)/)?.[1]
        ?? (/^[A-Z]{2,5}$/.test(legacyOwner) && !legacyUnit.startsWith("Owner ") ? legacyUnit : "");
      const matches = tolerances.get(id) ?? [];
      const plan = planByMaster.get(id);
      const [,,planSource, testId, stage, point, stimulus, specificationId] = plan ?? [];
      const missingPlan = reviewedPlan && !specificationId ? "reviewed test ID and execution details are missing" : undefined;
      const mismatchedLimit = specificationId && matches.length === 1 && matches[0]?.[5] !== specificationId
        ? "the tolerance does not belong to the reviewed test specification" : undefined;
      const criteria = functionalByMaster.get(id) ?? [];
      const functional = criteria.length === 1 && specificationId && criteria[0]?.[3] === specificationId ? criteria[0] : undefined;
      const conflictingMethods = criteria.length && (matches.length || !functional) ? "review conflicting functional criteria or tolerance evidence" : undefined;
      const blocker = testBlockers.get(id) ?? nominalIssues.get(id) ?? (withheld.has(id) ? "approved tolerance requires review" : undefined) ?? missingPlan ?? mismatchedLimit ?? conflictingMethods;
      const [, limits, limitSource, limitUnit, condition] = matches.length === 1 && !blocker ? matches[0]! : [];
      const referenceOnly = blocker ? `Reference only — ${blocker.charAt(0).toLowerCase()}${blocker.slice(1)}`
        : functional ? "Not applicable · functional observation"
        : matches.length > 1 ? "Reference only — conflicting approved tolerances" : "Reference only — not a pass/fail limit";
      return [testId ?? "", reviewedPlan ? stage ?? "" : snapshot.projectStage ?? "",
        reviewedPlan ? point ?? "" : parts.join(" · "), reviewedPlan ? stimulus ?? "" : condition ?? "", value ?? "",
        id, planSource ?? "", limits ?? referenceOnly, limitSource ?? "", "", functional && !blocker ? "" : limitUnit ?? units, "", "", "", provenance ?? "",
        ...(showFunctional ? [blocker ? "" : functional?.[1] ?? "",blocker ? "" : functional?.[2] ?? ""] : [])];
    });
    const acceptanceGuidance = matrix.length ? [
      ["How to use this matrix", "Use the reviewed tolerance or functional criterion shown on the test row to judge its result."],
      ["Reference-only rows", "A nominal value is a reference. Where the row says Reference only, obtain the missing approval or resolve the blocker before assigning PASS or FAIL."],
      ["Recording results", "Enter actual readings and results during execution. Retain the original evidence through Unit Test Evidence."],
      [],
    ] : [];
    const rows = name === "Test Parameters"
      ? [...meta, ...acceptanceGuidance, ["Test specification", "Draft value", "Source"], ...templateRows, [], testHeaders, ...matrix,
         ...(reviewedPlan?.some(row=>row.length === 3) ? [[], ...reviewedPlan.filter(row=>row.length === 3)] : [])]
      : [...meta, ...(name === "EOL Setup" ? variantApplicability : []),
        ["Field", "Draft value", "Source"], ...(name === "Procedure" ? procedureControls : []),
        ...templateRows, ...(name === "Jig Connection Map" && circuitReview.length ? [[],
          ...circuitReview.filter(row => row.length === 3),
          [...jigCircuitColumns,"Reviewed fixture revision"], ...circuitRows,
        ] : []), ...(name === "Jig Connection Map" && fixtureLinks.length ? [[],[fixtureRequirementSection],
          ...fixtureLinks.filter(row => row.length === 3),
          ...(detailedFixtureLinks.length ? [[...fixtureRequirementColumns,"Reviewed sources"],
            ...detailedFixtureLinks.map(row=>[...row.slice(3),row[2] ?? ""])] : []),
        ] : []), ...fixtureRows, ...(qualification.length ? [[],[stationQualificationSection],
          ...qualification.filter(row=>row.length === 3), [...stationQualificationColumns,"Reviewed qualification"],
          ...challengeRows.map(row=>[...row.slice(3),row[2] ?? ""])] : []), ...(name === "Procedure" ? [
          ...(procedureRows.length ? [[], [...bringUpProcedureColumns,"Reviewed procedure revision"], ...procedureRows] : procedureReview),
          [], ["Per-unit run record"], ["Field", "Operator entry"],
          ...runRecordFields.map(field => [field, ""]),
          ["Save the completed observations and originals through the controlled Unit Test Evidence workflow."],
          ...(plannedVerification.length ? [[],[verificationScopeSection],
            ["Master requirement", "Locked planning value", "Source"], ...plannedVerification] : []),
          ...(snapshot.missingFields ?? []).map(field => ["Outstanding review item", field, "Saved draft review register"]),
        ] : []), ...(name === "Firmware and Jig Handoff"
        ? [
            ...(sections.get("Requirements source") ?? []),
            ...(sections.get("Unresolved requirement mappings") ?? []),
            ...(sections.get("Other selected requirement dispositions") ?? []),
            ...(sections.get("Approved engineering sources") ?? []),
            ...(sections.get("Wired interface source comparisons") ?? []),
            ...(sections.get("Withheld test tolerances") ?? []),
            ...[...nominalIssues].flatMap(([id, issue]) => (tolerances.get(id) ?? []).map(([, limits, source]) =>
              [id, `BLOCKED — ${issue} · Proposed limit ${limits}`, `${source ?? ""} · Owner QA / EHW · Release review pending`])),
            ...(sections.get("Engineering original file review") ?? []),
            ...(sections.get("Verified reusable PCB evidence") ?? []),
          ] : [])];
    const matrixStart = rows.indexOf(testHeaders) + 1;
    if (matrixStart) printTitleRows.set(index, matrixStart);
    const filterRange = matrixStart && matrix.length ? `A${matrixStart}:${showFunctional ? "Q" : "O"}${matrixStart + matrix.length}` : undefined;
    files[`xl/worksheets/sheet${index + 1}.xml`] = strToU8(sheetXml(rows, name === "Test Parameters"
      ? [22, 24, 44, 28, 28, 24, 42, 40, 35, 20, 14, 36, 16, 23, 64, ...(showFunctional ? [56,58] : [])]
      : name === "Jig Connection Map" ? [33, 40, 45, 26, 20, 20, 18, 20, 64]
      : name === "EOL Setup" ? [36, 56, 58, 40, 42, 64]
      : name === "Procedure" ? [32, 56, 34, 48, 48, 48, 58] : [36, 56, 58], { ...control, title }, filterRange, Boolean(matrixStart)));
  });
  return packageWorkbook(files, sheetNames, printTitleRows, control.logoImage);
}

export function buildHsiDraftWorkbook(snapshot: PersistedDocumentDraftSnapshot, title: string, control: Omit<WorkbookControl, "title"> = {}) {
  if (snapshot.templateType !== "HSI" || snapshot.releaseStatus !== "Unissued") {
    throw Error("A saved unissued HSI draft is required.");
  }
  const baseline = snapshot.requirementBaseline;
  const specs = [
    { name: "MCU Pinout", section: mcuPinSection, columns: mcuPinColumns },
    { name: "Communication", section: communicationSection, columns: communicationColumns },
    { name: "Analog Scaling", section: analogScalingSection, columns: analogScalingColumns },
    { name: "DFMEA Fail-Safe", section: failSafeSection, columns: failSafeColumns },
    { name: "Programming and Debug", section: programmingInterfaceSection, columns: programmingInterfaceColumns },
    ...(snapshot.sections.some(section => section.title === connectorPinSection)
      ? [{ name: "Assembly Connectors", section: connectorPinSection, columns: connectorPinColumns }] : []),
  ];
  const rows = [
    [title, "Draft · Unissued"],
    ["Project", snapshot.projectReference || "Not recorded"],
    ["Requirements baseline", baseline ? `Rev ${baseline.revision} · version ${baseline.version} · ${baseline.sheetId}` : "Not recorded"],
    [],
    ["Section", "Field", "Value", "Source"],
    ...snapshot.sections.flatMap(section => section.rows.map(([field, value, source]) =>
      [section.title, hardwareDraftParameterLabel(field ?? ""), value ?? "", source ?? ""])),
    ...snapshot.missingFields.map(field => ["Open review items", field, "Release review pending"]),
  ];
  const files: Record<string, Uint8Array> = {
    "xl/worksheets/sheet1.xml": strToU8(sheetXml(rows, [38, 39, 58, 76], { ...control, title })),
  };
  specs.forEach(({section, columns}, index) => {
    const snapshotRows = snapshot.sections.find(item => item.title === section)?.rows ?? [];
    const reviewedRows = snapshotRows.filter(row => row.length === columns.length + 3);
    const reviewItems = snapshotRows.filter(row => row.length !== columns.length + 3);
    const tableRows = reviewedRows.length
      ? reviewedRows.map(row => [...row.slice(3), row[2] ?? ""])
      : [["No reviewed rows captured."]];
    files[`xl/worksheets/sheet${index + 2}.xml`] = strToU8(sheetXml(
      [[...columns, "Reviewed source"], ...tableRows,
        ...(reviewItems.length ? [[], ["Review item", "Disposition", "Source"], ...reviewItems] : [])],
      [...columns.map(() => 26), 70], { ...control, title },
    ));
  });
  return packageWorkbook(files, ["HSI Baseline", ...specs.map(spec => spec.name)], undefined, control.logoImage);
}

function packageWorkbook(files: Record<string, Uint8Array>, sheetNames: readonly string[], printTitleRows = new Map<number, number>(), logoImage?: string) {
  const logo = parseDocumentLogo(logoImage);
  if (logo) {
    const scale = Math.min(64 / logo.width, 18 / logo.height);
    files["xl/media/document-logo.png"] = logo.bytes;
    sheetNames.forEach((_, index) => {
      const sheet = index + 1;
      files[`xl/worksheets/_rels/sheet${sheet}.xml.rels`] = strToU8(
        `<Relationships xmlns="${packageRelationships}"><Relationship Id="rId1" Type="${relationships}/vmlDrawing" Target="../drawings/header-logo${sheet}.vml"/></Relationships>`,
      );
      files[`xl/drawings/_rels/header-logo${sheet}.vml.rels`] = strToU8(
        `<Relationships xmlns="${packageRelationships}"><Relationship Id="rId1" Type="${relationships}/image" Target="../media/document-logo.png"/></Relationships>`,
      );
      files[`xl/drawings/header-logo${sheet}.vml`] = strToU8(
        `<xml xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office"><o:shapelayout v:ext="edit"><o:idmap v:ext="edit" data="${sheet}"/></o:shapelayout><v:shapetype id="_x0000_t75" coordsize="21600,21600" o:spt="75" o:preferrelative="t" path="m@4@5l@4@11@9@11@9@5xe" filled="f" stroked="f"><v:stroke joinstyle="miter"/><v:formulas><v:f eqn="if lineDrawn pixelLineWidth 0"/><v:f eqn="sum @0 1 0"/><v:f eqn="sum 0 0 @1"/><v:f eqn="prod @2 1 2"/><v:f eqn="prod @3 21600 pixelWidth"/><v:f eqn="prod @3 21600 pixelHeight"/><v:f eqn="sum @0 0 1"/><v:f eqn="prod @6 1 2"/><v:f eqn="prod @7 21600 pixelWidth"/><v:f eqn="sum @8 21600 0"/><v:f eqn="prod @7 21600 pixelHeight"/><v:f eqn="sum @10 21600 0"/></v:formulas><v:path o:extrusionok="f" gradientshapeok="t" o:connecttype="rect"/><o:lock v:ext="edit" aspectratio="t"/></v:shapetype><v:shape id="LH" o:spid="_x0000_s${1024 * sheet + 1}" type="#_x0000_t75" style="position:absolute;margin-left:0;margin-top:0;width:${(logo.width * scale).toFixed(2)}pt;height:${(logo.height * scale).toFixed(2)}pt;z-index:1"><v:imagedata o:relid="rId1" o:title="Document logo"/><o:lock v:ext="edit" rotation="t"/></v:shape></xml>`,
      );
    });
  }
  files["xl/styles.xml"] = strToU8(`<styleSheet xmlns="${namespace}">
    <fonts count="2"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font></fonts>
    <fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF17365D"/><bgColor indexed="64"/></patternFill></fill></fills>
    <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
    <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
    <cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs>
    <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
  const printTitles = [...printTitleRows].map(([index, row]) => {
    const sheet = sheetNames[index].replaceAll("'", "''");
    return `<definedName name="_xlnm.Print_Titles" localSheetId="${index}">${xml(`'${sheet}'!$${row}:$${row},'${sheet}'!$A:$A`)}</definedName>`;
  }).join("");
  files["xl/workbook.xml"] = strToU8(`<workbook xmlns="${namespace}" xmlns:r="${relationships}"><sheets>${sheetNames.map((name, i) => `<sheet name="${xml(name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets>${printTitles ? `<definedNames>${printTitles}</definedNames>` : ""}</workbook>`);
  files["xl/_rels/workbook.xml.rels"] = strToU8(`<Relationships xmlns="${packageRelationships}">${sheetNames.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${relationships}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${sheetNames.length + 1}" Type="${relationships}/styles" Target="styles.xml"/></Relationships>`);
  files["_rels/.rels"] = strToU8(`<Relationships xmlns="${packageRelationships}"><Relationship Id="rId1" Type="${relationships}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  files["[Content_Types].xml"] = strToU8(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${logo ? `<Default Extension="png" ContentType="image/png"/><Default Extension="vml" ContentType="application/vnd.openxmlformats-officedocument.vmlDrawing"/>` : ""}<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheetNames.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`);
  return zipSync(files);
}
