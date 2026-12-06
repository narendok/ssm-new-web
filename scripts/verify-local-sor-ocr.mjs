import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const baseUrl = process.env.SSM_OCR_VERIFY_URL?.trim() || "http://127.0.0.1:5183";
const browser = await chromium.launch({ channel: "chrome", headless: true });

try {
  const page = await browser.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.goto(`${baseUrl}/?role=hrops`, { waitUntil: "domcontentloaded" });

  const result = await page.evaluate(async () => {
    const { extractRecordSourceDocument } = await import("/src/lib/record-source-ocr.ts");
    const { parseSorText } = await import("/src/lib/sor-extract.ts");
    const { importSharedSor } = await import("/src/lib/sor-import-flow.ts");
    const canvas = document.createElement("canvas");
    canvas.width = 1800;
    canvas.height = 1000;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is unavailable in this browser.");
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "black";
    context.font = "bold 66px Arial";
    [
      "SMART PUMP CONTROLLER SOR",
      "System Voltage: 24V DC",
      "Operating Range: 9V to 36V",
      "Digital Inputs: 8",
      "IP Rating: IP67",
      "Target Volume: 2500 units per year",
    ].forEach((line, index) => context.fillText(line, 75, 130 + index * 145));

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("Unable to create the in-memory PNG fixture.");
    const file = new File([blob], "synthetic-smart-pump-sor.png", { type: "image/png" });
    const extracted = await extractRecordSourceDocument(file);
    const mapped = parseSorText(extracted.text, "sor_file", extracted.confidenceByLine);
    const sampleResponse = await fetch("/sample-docs/HLPL-AI4T-SAL-SOR-01.docx");
    if (!sampleResponse.ok)
      throw new Error("The public synthetic SOR DOCX fixture is unavailable.");
    const sampleFile = new File([await sampleResponse.arrayBuffer()], "HLPL-AI4T-SAL-SOR-01.docx", {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
    const sampleExtracted = await extractRecordSourceDocument(sampleFile);
    const sampleMapped = parseSorText(
      sampleExtracted.text,
      "sor_file",
      sampleExtracted.confidenceByLine,
    );
    const importData = {
      ...sampleMapped,
      projectTitle: "Tata Ace EV Telematics Gateway (synthetic probe)",
      customerId: "probe-canonical-customer-id",
      customerName: "Synthetic Probe Customer",
      customerCode: "PROBE-CUSTOMER",
      sourceCustomerName: sampleMapped.customerName,
    };
    const sheet = {
      id: "probe-requirements-sheet",
      version: 1,
      status: "Draft",
      parameter_values: {},
    };
    const writes = { opportunity: null, parameters: {}, reviews: [] };
    const run = {
      signature: JSON.stringify(importData),
      recordRequest: crypto.randomUUID(),
      approvalRequests: {},
    };
    const departmentIds = Object.fromEntries(
      importData.feasibilityDepartments.map((code) => [code, `probe-department-${code}`]),
    );
    const importedId = await importSharedSor(
      importData,
      run,
      "probe-sales-department",
      departmentIds,
      new Set(Object.keys(sampleMapped.parameterValues)),
      {
        createRecord: async (payload) => {
          writes.opportunity = payload;
          return { id: "probe-canonical-opportunity-id" };
        },
        createSheet: async (sourceId) => {
          if (sourceId !== "probe-canonical-opportunity-id")
            throw new Error("Opportunity link mismatch.");
          return sheet;
        },
        saveInput: async (payload) => {
          const next = {
            id: sheet.id,
            version: sheet.version + 1,
            status: sheet.status,
            parameter_values: {
              ...sheet.parameter_values,
              [payload.parameterId]: {
                input: payload.input,
                source: payload.source,
                finalValue: payload.finalValue,
                required: payload.required,
              },
            },
          };
          Object.assign(sheet, next);
          writes.parameters[payload.parameterId] = next.parameter_values[payload.parameterId];
          return sheet;
        },
        requestReview: async (recordId, departmentId, requestId) => {
          writes.reviews.push({ recordId, departmentId, requestId });
        },
      },
    );
    return {
      mode: extracted.mode,
      pages: extracted.pages,
      confidenceValues: Object.values(extracted.confidenceByLine),
      values: mapped.parameterValues,
      sources: mapped.parameterSources,
      sampleMode: sampleExtracted.mode,
      sampleText: sampleExtracted.text,
      sampleValues: sampleMapped.parameterValues,
      sampleSources: sampleMapped.parameterSources,
      importResult: {
        importedId,
        opportunity: writes.opportunity,
        parameterDrafts: writes.parameters,
        reviews: writes.reviews,
        sheetStatus: sheet.status,
      },
    };
  });

  assert.equal(result.mode, "ocr", "the browser should use the on-device OCR path");
  assert.equal(result.pages, 1);
  for (const [key, value] of Object.entries({
    system_voltage: "24V DC",
    operating_range: "9V to 36V",
    digital_inputs: "8",
    ip: "IP67",
    quantity: "2500 units per year",
  })) {
    assert.equal(result.values[key], value, `OCR mapping mismatch for ${key}`);
    assert.equal(result.sources[key]?.sourceType, "ocr", `${key} must remain an OCR suggestion`);
    assert.equal(result.sources[key]?.page, 1, `${key} must retain page provenance`);
    assert.ok(Number.isFinite(result.sources[key]?.confidence), `${key} must retain confidence`);
  }
  assert.ok(result.confidenceValues.length > 0, "OCR confidence metadata should be present");
  assert.equal(
    result.sampleMode,
    "text",
    "the DOCX fixture should use local text extraction, not OCR",
  );
  for (const [key, value] of Object.entries({
    operating_range: "9V-36V",
    cellular: "4G LTE Cat-1 cellular modem with 2G fallback",
    ip: "IP67",
    can: "CAN 2.0B / J1939 telematics bus",
    quantity: "50,000 units",
  })) {
    assert.equal(result.sampleValues[key], value, `sample SOR mapping mismatch for ${key}`);
    assert.equal(result.sampleSources[key]?.sourceType, "sor_file");
    assert.ok(result.sampleSources[key]?.line > 0, `${key} should retain source-line provenance`);
  }
  assert.equal(
    result.sampleValues.certifications,
    undefined,
    "standards mentioned in prose must not imply verified certification",
  );
  assert.match(
    result.sampleText,
    /IATF 16949:2016/,
    "the fixture should include unapproved compliance prose",
  );
  assert.equal(
    result.importResult.importedId,
    "probe-canonical-opportunity-id",
    "the reviewed values should flow through the shared SOR importer contract",
  );
  assert.equal(
    result.importResult.opportunity.project_id,
    null,
    "an Opportunity must not invent a project",
  );
  assert.equal(
    result.importResult.opportunity.fields.customerId,
    "probe-canonical-customer-id",
    "the importer must retain the selected canonical Customer ID",
  );
  for (const key of ["operating_range", "cellular", "ip", "can", "quantity"]) {
    const draft = result.importResult.parameterDrafts[key];
    assert.equal(
      draft?.input,
      result.sampleValues[key],
      `${key} should reach the Draft requirement sheet`,
    );
    assert.equal(draft?.finalValue, "", `${key} must remain unapproved`);
    assert.match(draft?.source ?? "", /Source file/);
    assert.match(draft?.source ?? "", /line \d+/);
  }
  assert.equal(result.importResult.sheetStatus, "Draft");
  assert.equal(
    result.importResult.reviews.length,
    result.importResult.opportunity.fields.requiredDepartments.split(",").length,
    "each configured feasibility department should receive a review request",
  );
  assert.ok(
    result.importResult.reviews.every(
      (review) => review.recordId === result.importResult.importedId,
    ),
    "review requests should point to the created canonical Opportunity",
  );
  assert.deepEqual(pageErrors, [], "the page must not report uncaught browser errors");

  console.log(
    JSON.stringify(
      {
        verification:
          "local browser OCR, synthetic SOR DOCX extraction, and isolated importer contract",
        mode: result.mode,
        pages: result.pages,
        ocrMappedFields: Object.keys(result.values).length,
        sampleDocxMode: result.sampleMode,
        sampleDocxMappedFields: Object.keys(result.sampleValues).length,
        importerDraftFields: Object.keys(result.importResult.parameterDrafts).length,
        importerReviewRequests: result.importResult.reviews.length,
        importerAdapter: "in-memory only; no Shared TEST writes",
        confidence: "present",
        savedRecord: false,
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
}
