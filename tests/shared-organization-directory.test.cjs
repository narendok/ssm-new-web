const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

test("authenticated employee directory filters from the organization department master", () => {
  const modal = fs.readFileSync("src/components/CompanyDirectoryAndLegalHub.tsx", "utf8");
  const shared = fs.readFileSync("src/components/SharedOrganizationDirectory.tsx", "utf8");

  assert.match(shared, /configuredDepartments=\{data\.departments\.map\(department=>\(\{code:department\.code,name:department\.name\}\)\)\}/);
  assert.match(shared, /id:member\.id,name,departmentCode:department\?\.code/);
  assert.match(modal, /configuredDepartments\?\.length \? configuredDepartments : fallbackDepartments/);
  assert.match(modal, /sourceDepartments\.filter\(dept => dept\.code !== "ALL" && dept\.code !== "CLIENT"\)/);
  assert.match(modal, /departments\.slice\(7\)\.map/);
});
