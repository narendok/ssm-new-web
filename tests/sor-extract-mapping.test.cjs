const assert = require("node:assert/strict");
const test = require("node:test");
const { parseSorText, formatUnassignedSorSuggestion } = require("../src/lib/sor-extract.ts");

test("parseSorText captures multi-value answers, skips empty fields, and preserves traceability", () => {
  const sample = [
    "--- Page 2 ---",
    "System Voltage: 24V DC",
    "IP Rating: ",
    "Certifications: AIS-140",
    "- ECE R10",
    "- ISO 7637-2",
    "Custom Connector Pinout: 16-pin Molex MX150",
    "System Voltage: 12V DC",
    "वोल्टेज नोट: भारतीय ट्रक बैटरी",
  ].join("\n");

  const result = parseSorText(sample, "ocr");
  assert.equal(result.parameterValues.system_voltage, "24V DC");
  assert.equal(result.parameterValues.ip, undefined);
  assert.equal(result.parameterValues.certifications, "AIS-140; ECE R10; ISO 7637-2");
  assert.equal(result.parameterSources?.system_voltage?.page, 2);
  assert.equal(result.parameterSources?.system_voltage?.sourceType, "ocr");

  const unassignedLabels = (result.unassignedSuggestions ?? []).map((u) => u.label);
  assert.ok(unassignedLabels.some((l) => l.includes("Custom Connector Pinout")));
  assert.ok(unassignedLabels.some((l) => l.includes("conflicting value")));
  assert.ok(unassignedLabels.some((l) => l.includes("वोल्टेज नोट")));
});

test("OCR confidence is attached to the exact page/line and stays an unapproved suggestion", () => {
  const result = parseSorText(
    ["--- Page 3 ---", "System Voltage: 24V DC", "IP Rating: IP67"].join("\n"),
    "sor_file",
    { 2: 92, 3: 48 },
  );
  assert.equal(result.parameterSources?.system_voltage?.sourceType, "ocr");
  assert.equal(result.parameterSources?.system_voltage?.page, 3);
  assert.equal(result.parameterSources?.system_voltage?.line, 2);
  assert.equal(result.parameterSources?.system_voltage?.confidence, 92);
  assert.equal(result.parameterSources?.ip?.confidence, 48);
  assert.equal(result.parameterValues.system_voltage, "24V DC");
  assert.equal(result.parameterValues.ip, "IP67");
});

test("SOR extraction quarantines a suspect sleep-current unit and collapses repeated legal boilerplate", () => {
  const result = parseSorText(
    [
      "--- Page 1 ---",
      "Dark Current: 0.3mAh<",
      "Prior written agreement from ITL engineering authorities: This information should not be disclosed or reproduced.",
      "Note: CAN as per J1939; CAN I/Os require mapping.",
      "--- Page 2 ---",
      "Prior written agreement from ITL engineering authorities: This information should not be disclosed or reproduced.",
    ].join("\n"),
    "sor_file",
  );
  assert.equal(result.parameterValues.sleep_current, undefined);
  assert.ok(
    result.unassignedSuggestions?.some(
      (item) => item.label.includes("verify extracted unit") && item.value === "0.3mAh<",
    ),
  );
  assert.equal(
    result.unassignedSuggestions?.filter((item) =>
      /should not be disclosed or reproduced/i.test(`${item.label} ${item.value}`),
    ).length,
    1,
  );
  assert.ok(
    result.unassignedSuggestions?.some(
      (item) => item.label === "Note" && item.value.includes("CAN as per J1939"),
    ),
  );
});

test("manual SOR mapping preserves the source label as well as the extracted value", () => {
  assert.equal(
    formatUnassignedSorSuggestion({
      id: "security-1",
      label: "Controller should resist replay",
      value: "spoofing, and denial-of-service attacks.",
      line: 390,
      page: 18,
    }),
    "Controller should resist replay: spoofing, and denial-of-service attacks.",
  );
  assert.equal(
    formatUnassignedSorSuggestion({
      id: "empty-1",
      label: "",
      value: "4G LTE Cat-1",
      line: 2,
    }),
    "4G LTE Cat-1",
  );
});

test("explicit SOR narrative yields traceable draft suggestions without inferring approvals", () => {
  const text = [
    "The controller shall operate on a 9V-36V operating voltage range.",
    "Use an IP67 enclosure for outdoor installation.",
    "Provide Quectel 4G LTE Cat-1 cellular modem with 2G fallback.",
    "Vehicle communications use CAN 2.0B / J1939 telematics bus.",
    "Annual commitment: 50,000 units at INR 4067/unit.",
  ].join("\n");
  const result = parseSorText(text, "sor_text");
  assert.equal(result.parameterValues.operating_range, "9V-36V");
  assert.equal(result.parameterValues.ip, "IP67");
  assert.equal(result.parameterValues.cellular, "4G LTE Cat-1 cellular modem with 2G fallback");
  assert.equal(result.parameterValues.can, "CAN 2.0B / J1939 telematics bus");
  assert.equal(result.parameterValues.quantity, "50,000 units");
  assert.equal(result.parameterValues.system_voltage, undefined);
  assert.equal(result.parameterValues.certifications, undefined);
  for (const key of ["operating_range", "ip", "cellular", "can", "quantity"]) {
    const trace = result.parameterSources[key];
    assert.ok(trace, `missing trace for ${key}`);
    assert.ok(trace.line > 0);
    assert.equal(trace.sourceType, "sor_text");
  }
});
