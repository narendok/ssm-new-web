import { z } from "zod";

export const vacancyTrackSchema = z.enum(["internship", "job"]);
export type VacancyTrack = z.infer<typeof vacancyTrackSchema>;

export const applicationStatusSchema = z.enum([
  "Pending",
  "Reviewing",
  "Shortlisted",
  "Rejected",
  "Hired",
]);
export type ApplicationStatus = z.infer<typeof applicationStatusSchema>;

export const certificateTemplateSchema = z.enum([
  "classic_diagonal",
  "modern_band",
  "elegant_border",
  "minimal_sidebar",
  "corporate_card",
]);
export type CertificateTemplateId = z.infer<typeof certificateTemplateSchema>;

export const CERTIFICATE_TEMPLATES: Array<{
  id: CertificateTemplateId;
  name: string;
  description: string;
}> = [
  {
    id: "classic_diagonal",
    name: "Classic Diagonal",
    description: "Diagonal corner ribbons with traditional executive typography",
  },
  {
    id: "modern_band",
    name: "Modern Band",
    description: "Bold top-and-bottom accent bands with clean grid alignment",
  },
  {
    id: "elegant_border",
    name: "Elegant Border",
    description: "Double-rule gold & navy frame for formal recognition",
  },
  {
    id: "minimal_sidebar",
    name: "Minimal Sidebar",
    description: "Left vertical identity rail with crisp whitespace",
  },
  {
    id: "corporate_card",
    name: "Corporate Card",
    description: "Structured SSM enterprise credential card layout",
  },
];

export const smtpProviderSchema = z.enum(["zoho", "gmail", "outlook", "custom"]);
export type SmtpProvider = z.infer<typeof smtpProviderSchema>;

export const SMTP_PROVIDER_PRESETS: Record<
  SmtpProvider,
  { label: string; host: string; port: number; secure: boolean; hint: string }
> = {
  zoho: {
    label: "Zoho Mail",
    host: "smtp.zoho.in",
    port: 465,
    secure: true,
    hint: "Use info@company.in/.com with Zoho App-Specific Password (smtp.zoho.in or smtp.zoho.com).",
  },
  gmail: {
    label: "Gmail App Password",
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    hint: "Requires 2FA enabled and a 16-character Google App Password.",
  },
  outlook: {
    label: "Outlook / Microsoft 365",
    host: "smtp.office365.com",
    port: 587,
    secure: false,
    hint: "Uses STARTTLS on port 587 with your Microsoft 365 credentials.",
  },
  custom: {
    label: "Custom SMTP",
    host: "",
    port: 587,
    secure: false,
    hint: "Configure any custom SMTP host, port, and TLS mode.",
  },
};

export const vacancyInputSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(2).max(160),
  track: vacancyTrackSchema,
  department: z.string().trim().min(2).max(80).default("Engineering"),
  location: z.string().trim().min(2).max(120).default("Kanpur"),
  employmentType: z.string().trim().min(2).max(60).default("Full-time"),
  stipendOrCtc: z.string().trim().max(80).default(""),
  duration: z.string().trim().max(80).default(""),
  description: z.string().trim().max(4000).default(""),
  requirements: z.string().trim().max(4000).default(""),
  isActive: z.boolean().default(true),
});

export const publicApplicationInputSchema = z.object({
  vacancyId: z.string().uuid().nullable().optional(),
  track: vacancyTrackSchema,
  fullName: z.string().trim().min(2).max(140),
  email: z.string().trim().email().max(180),
  phone: z.string().trim().min(7).max(25),
  college: z.string().trim().max(180).default(""),
  branch: z.string().trim().max(120).default(""),
  graduationYear: z.string().trim().max(16).default(""),
  linkedinUrl: z.string().trim().max(300).default(""),
  domainOfInterest: z.string().trim().min(2).max(120),
  resumePath: z.string().trim().min(3).max(400).regex(/^public\/[A-Za-z0-9._-]+$/, "Resume upload path is invalid."),
  resumeFilename: z.string().trim().min(3).max(180),
});

export function resumeBytesMatchFilename(filename: string, bytes: Uint8Array): boolean {
  const ext = filename.split(".").pop()?.toLowerCase();
  if (!ext || !bytes.length) return false;
  if (ext === "pdf") return bytes.length >= 5 && new TextDecoder().decode(bytes.slice(0, 5)) === "%PDF-";
  if (ext === "doc") return bytes.length >= 8 && [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1].every((byte, index) => bytes[index] === byte);
  if (ext === "docx") return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
  return false;
}

export function publicApplicationVacancyMatches(
  applicationTrack: VacancyTrack,
  vacancy: { is_active: boolean; track: string } | null,
): boolean {
  return Boolean(vacancy?.is_active && vacancy.track === applicationTrack);
}

export const offerLetterInputSchema = z.object({
  id: z.string().uuid().optional(),
  offerNumber: z.string().trim().min(3).max(40).optional(),
  applicationId: z.string().uuid().nullable().optional(),
  candidateName: z.string().trim().min(2).max(140),
  candidateEmail: z.string().trim().email().max(180),
  domain: z.string().trim().min(2).max(120),
  joiningDate: z.string().trim().min(8).max(20),
  duration: z.string().trim().min(1).max(80).default("6 Months"),
  stipend: z.string().trim().max(80).default(""),
  reportingOffice: z.string().trim().min(2).max(180).default("SSM Kanpur HQ"),
  location: z.string().trim().min(2).max(120).default("Kanpur"),
  signatoryName: z.string().trim().min(2).max(120).default("Shivendra Pratap Singh"),
  signatoryTitle: z.string().trim().min(2).max(120).default("CEO & Founder"),
});

export const certificateInputSchema = z.object({
  id: z.string().uuid().optional(),
  certificateNo: z.string().trim().min(3).max(40).optional(),
  applicationId: z.string().uuid().nullable().optional(),
  studentName: z.string().trim().min(2).max(140),
  studentEmail: z.string().trim().email().max(180).or(z.literal("")).default(""),
  domain: z.string().trim().min(2).max(120),
  startDate: z.string().trim().min(8).max(20),
  endDate: z.string().trim().min(8).max(20),
  durationLabel: z.string().trim().max(60).optional(),
  templateId: certificateTemplateSchema.default("classic_diagonal"),
  stampUrl: z.string().trim().max(500).default(""),
  includeDpiitBadge: z.boolean().default(true),
  includeMsmeBadge: z.boolean().default(true),
});

export const smtpConfigInputSchema = z.object({
  id: z.string().uuid().optional(),
  provider: smtpProviderSchema,
  label: z.string().trim().min(2).max(80),
  host: z.string().trim().min(3).max(180),
  port: z.number().int().min(1).max(65535),
  secure: z.boolean(),
  username: z.string().trim().min(2).max(180),
  password: z.string().max(300).optional(),
  fromName: z.string().trim().min(2).max(120).default("SSM HR"),
  fromEmail: z.string().trim().email().max(180),
  isActive: z.boolean().default(true),
});

/**
 * Computes human-readable internship duration between two ISO dates (YYYY-MM-DD).
 * - 28 to 31 days (inclusive) -> "One-Month"
 * - 58 to 62 days (inclusive) -> "Two-Months"
 * - 88 to 92 days (inclusive) -> "Three-Months"
 * - Otherwise exact day span -> "<N>-Days" (or "1-Day")
 */
export function calculateCertificateDuration(startDate: string, endDate: string): string {
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return "";
  }
  const diffDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  if (diffDays <= 0) {
    return "";
  }
  if (diffDays >= 28 && diffDays <= 31) return "One-Month";
  if (diffDays >= 58 && diffDays <= 62) return "Two-Months";
  if (diffDays >= 88 && diffDays <= 92) return "Three-Months";
  return diffDays === 1 ? "1-Day" : `${diffDays}-Days`;
}

export function formatSequentialCode(prefix: string, number: number): string {
  const safeNum = Math.max(1, Math.floor(number));
  return `${prefix}-${String(safeNum).padStart(3, "0")}`;
}
