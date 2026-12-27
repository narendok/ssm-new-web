import type { PersistedDocumentDraftSnapshot } from "./document-draft";
import { isHardwareRequirementDraft } from "./hardware-requirement-trace";
import { certificateConfigurationSection } from "./hardware-engineering-sources";

const uuid = "[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}";
const fileAndRevision = ` · File (?<fileId>${uuid})`;
const documentRef = ` · Document (?<documentId>${uuid})`;
const checksum = " · Rev (?<revision>[^·\\r\\n]+) · SHA-256 (?<checksum>[a-f0-9]{64})";
const engineering = new RegExp(`${fileAndRevision}${documentRef}${checksum}$`, "i");
const firmware = new RegExp(`${fileAndRevision}${documentRef}${checksum} · Verified original$`, "i");
const reusable = new RegExp(`^Asset ${uuid}${fileAndRevision}${checksum}$`, "i");
const sor = new RegExp(`(?:^| · )Vault document (?<documentId>${uuid})${fileAndRevision}${checksum}(?=$| · HLPL-[A-Z0-9-]+ · INT-[0-9]{4} · [^·\\r\\n]+ · SOR import(?: · |$)| · SOR(?: \\(| · |$))`, "i");

export function savedDraftOriginals(snapshot: Pick<PersistedDocumentDraftSnapshot, "templateType" | "sections"> | undefined) {
  const originals = new Map<string, { label: string; fileName?: string; fileId: string; documentId?: string; revision: string; checksum: string }>();
  const ambiguous = new Set<string>();
  if (!snapshot?.templateType || !isHardwareRequirementDraft(snapshot.templateType)) return [];

  for (const section of snapshot.sections) {
    for (const [field = "", value = "", source = ""] of section.rows) {
      let match: RegExpExecArray | null = null;
      let label = "";
      let fileName: string | undefined;
      if (section.title === "Engineering original file review" && field.startsWith("Original · ") && value.endsWith(" · Verified original")) {
        match = engineering.exec(source);
        label = field.slice("Original · ".length);
        fileName = value.slice(0, -" · Verified original".length).trim();
      } else if (snapshot.templateType === "HSI" && section.title === certificateConfigurationSection &&
        field.startsWith("Certificate configuration · ") && !value.startsWith("BLOCKED")) {
        match = engineering.exec(source);
        label = field;
      } else if (snapshot.templateType === "UNIT-EVIDENCE" && section.title === "Unit test original file review" &&
        field.startsWith("Unit evidence original · ") && value.endsWith(" · Verified original")) {
        match = engineering.exec(source);
        label = field;
        fileName = value.slice(0, -" · Verified original".length).trim();
      } else if (snapshot.templateType === "UNIT-EVIDENCE" && section.title === "Reviewed unit execution setup" &&
        field.endsWith(" · Firmware used")) {
        const citation = engineering.exec(source);
        const declaredChecksum = citation?.groups?.["checksum"];
        if (declaredChecksum && value.endsWith(` · SHA-256 ${declaredChecksum}`) && !value.startsWith("BLOCKED")) {
          match = citation;
          label = field;
        }
      } else if (section.title === "Firmware and Jig Handoff" && field === "firmwareOriginal" && !value.startsWith("BLOCKED")) {
        match = firmware.exec(source);
        label = value;
      } else if (section.title === "Verified reusable PCB evidence" && field.startsWith("Reusable PCB · ")) {
        match = reusable.exec(source);
        label = field;
      } else if (source.startsWith("Requirements Rev ") && (
        /^INT-\d{4} · /.test(field) ||
        (section.title === "Unresolved requirement mappings" || section.title === "Other selected requirement dispositions") &&
        / · Project requirement [\w-]+$/.test(field)
      )) {
        match = sor.exec(source);
        label = "Smart SOR original";
      }
      if (!match?.groups || !label) continue;
      const { fileId, documentId, revision, checksum: digest } = match.groups;
      if (!fileId || !revision || !digest) continue;
      const id = fileId.toLowerCase();
      const original = { label, ...(fileName ? {fileName} : {}), fileId:id, ...(documentId ? {documentId:documentId.toLowerCase()} : {}), revision:revision.trim(), checksum:digest.toLowerCase() };
      const previous = originals.get(id);
      if (previous && (previous.checksum !== original.checksum || previous.revision !== original.revision ||
        previous.documentId && original.documentId && previous.documentId !== original.documentId)) ambiguous.add(id);
      if (!previous || !previous.documentId && original.documentId) originals.set(id, original);
    }
  }
  return [...originals.values()].filter(original => !ambiguous.has(original.fileId));
}
