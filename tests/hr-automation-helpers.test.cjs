const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const {
  calculateCertificateDuration,
  formatSequentialCode,
  vacancyInputSchema,
  publicApplicationInputSchema,
  publicApplicationVacancyMatches,
  resumeBytesMatchFilename,
  certificateInputSchema,
  SMTP_PROVIDER_PRESETS,
} = require("../src/lib/hr-automation.schema.ts");

test("calculateCertificateDuration handles 28-31 days as One-Month and exact spans", () => {
  assert.equal(calculateCertificateDuration("2026-02-01", "2026-02-28"), "One-Month");
  assert.equal(calculateCertificateDuration("2026-10-01", "2026-10-31"), "One-Month");
  assert.equal(calculateCertificateDuration("2026-10-01", "2026-11-14"), "45-Days");
  assert.equal(calculateCertificateDuration("2026-10-01", "2026-10-01"), "1-Day");
  assert.equal(calculateCertificateDuration("2026-10-10", "2026-10-01"), "");
});

test("formatSequentialCode formats sequential IDs", () => {
  assert.equal(formatSequentialCode("SSM-INT", 1), "SSM-INT-001");
  assert.equal(formatSequentialCode("SSM-OFF", 42), "SSM-OFF-042");
});

test("HR automation uses SSM branding and keeps SMTP secrets outside authenticated reads", () => {
  const repoRoot = path.resolve(__dirname, "..");
  const migration = fs.readFileSync(
    path.join(repoRoot, "supabase/migrations/20261202223835_hr_automation_flow.sql"),
    "utf8",
  );
  const smtpFunctions = fs.readFileSync(path.join(repoRoot, "src/lib/hr-automation.functions.ts"), "utf8");
  const brandedScreens = [
    "src/routes/careers.tsx",
    "src/routes/admin/applications.tsx",
    "src/routes/admin/offer-letters.tsx",
    "src/routes/admin/certificates.tsx",
    "src/routes/admin/emails.tsx",
    "src/routes/verify.$certificateNo.tsx",
    "src/components/hr-automation/AdminShell.tsx",
    "src/components/hr-automation/OfferLetterTemplate.tsx",
    "src/components/hr-automation/CertificateTemplates.tsx",
    "src/lib/hr-automation.schema.ts",
  ].map((file) => fs.readFileSync(path.join(repoRoot, file), "utf8"));

  assert.doesNotMatch([migration, ...brandedScreens].join("\n"), /sfy-/i);
  assert.match(migration, /company_name text NOT NULL DEFAULT 'SSM'/);
  assert.match(migration, /CREATE POLICY "HR admins can append activity logs"[\s\S]*?ON public\.hr_activity_logs FOR INSERT[\s\S]*?WITH CHECK \(public\.is_hr_automation_admin\(\)\)/);
  assert.match(migration, /GRANT SELECT \(id, provider, label, host, port, secure, username, from_name, from_email, is_active, updated_by, updated_at\)/);
  assert.doesNotMatch(migration, /GRANT SELECT \([^)]*encrypted_password/i);
  assert.match(smtpFunctions, /\.select\("id, provider, label, host, port, secure, username, from_name, from_email, is_active, updated_at"\)/);
});

test("HR hub receives the authenticated persona role so HR leads can open HR automation", () => {
  const repoRoot = path.resolve(__dirname, "..");
  const route = fs.readFileSync(path.join(repoRoot, "src/routes/index.tsx"), "utf8");
  const workspace = fs.readFileSync(path.join(repoRoot, "src/components/HRAdministrationWorkspace.tsx"), "utf8");

  assert.match(route, /role: persona\.kind === "admin" \? "admin" : persona\.kind === "lead" \? "department_lead" : persona\.kind/);
  assert.match(workspace, /currentUser\.role === "department_lead" && \["HR", "HROPS"\]\.includes\(departmentCode\)/);
  assert.match(workspace, /to="\/admin\/jobs"/);
});

test("HR recruitment guard separates missing authorization checks from explicit role denial", () => {
  const repoRoot = path.resolve(__dirname, "..");
  const functions = fs.readFileSync(path.join(repoRoot, "src/lib/hr-automation.functions.ts"), "utf8");
  const route = fs.readFileSync(path.join(repoRoot, "src/routes/admin/jobs.tsx"), "utf8");
  assert.match(functions, /if \(authorizationError\) \{[\s\S]*?HR_AUTH_CHECK_UNAVAILABLE/);
  assert.match(functions, /if \(isAdmin !== true\) \{[\s\S]*?HR_ADMIN_REQUIRED/);
  assert.match(route, /authorizationCheckUnavailable/);
  assert.match(route, /authenticationRequired/);
});

test("HR automation Zod schemas validate valid payloads", () => {
  const vacancy = vacancyInputSchema.parse({
    title: "Hardware Engineer",
    track: "job",
    department: "Engineering",
    location: "Kanpur",
  });
  assert.equal(vacancy.isActive, true);

  const app = publicApplicationInputSchema.parse({
    track: "internship",
    fullName: "Aarav Sharma",
    email: "aarav@example.com",
    phone: "+91 9876543210",
    domainOfInterest: "Embedded Systems",
    resumePath: "public/123-resume.pdf",
    resumeFilename: "resume.pdf",
  });
  assert.equal(app.track, "internship");

  const cert = certificateInputSchema.parse({
    studentName: "Aarav Sharma",
    domain: "Embedded Systems",
    startDate: "2026-10-01",
    endDate: "2026-10-31",
    templateId: "modern_band",
  });
  assert.equal(cert.includeDpiitBadge, true);
  assert.equal(SMTP_PROVIDER_PRESETS.zoho.port, 465);
});

test("public HR applications require an uploaded resume path inside the private public/ namespace", () => {
  const base = {
    track: "internship",
    fullName: "Aarav Sharma",
    email: "aarav@example.com",
    phone: "+91 9876543210",
    domainOfInterest: "Embedded Systems",
    resumePath: "public/123-resume.pdf",
    resumeFilename: "resume.pdf",
  };
  assert.equal(publicApplicationInputSchema.safeParse(base).success, true);
  for (const resumePath of ["../private/secret.pdf", "other/123-resume.pdf", "public/%2e%2e/secret.pdf"]) {
    assert.equal(publicApplicationInputSchema.safeParse({ ...base, resumePath }).success, false, resumePath);
  }
});

test("public HR applications verify resume file signatures and active vacancy track", () => {
  assert.equal(resumeBytesMatchFilename("candidate.pdf", new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31])), true);
  assert.equal(resumeBytesMatchFilename("candidate.pdf", new Uint8Array([0x50, 0x4b, 0x03, 0x04])), false);
  assert.equal(resumeBytesMatchFilename("candidate.docx", new Uint8Array([0x50, 0x4b, 0x03, 0x04])), true);
  assert.equal(publicApplicationVacancyMatches("job", { is_active: true, track: "job" }), true);
  assert.equal(publicApplicationVacancyMatches("job", { is_active: false, track: "job" }), false);
  assert.equal(publicApplicationVacancyMatches("job", { is_active: true, track: "internship" }), false);
  assert.equal(publicApplicationVacancyMatches("job", null), false);

  const functions = fs.readFileSync(path.join(path.resolve(__dirname, ".."), "src/lib/hr-automation.functions.ts"), "utf8");
  assert.match(functions, /\.from\("resumes"\)[\s\S]*?\.download\(data\.resumePath\)/);
  assert.match(functions, /publicApplicationVacancyMatches\(data\.track, vacancy\)/);
});
