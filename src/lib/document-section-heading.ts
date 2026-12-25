/**
 * Remove a chapter prefix when the preview adds its own numbered heading.
 * Preserve nested numbering such as "1.1 ..." because it identifies a real
 * subsection rather than repeating the chapter number.
 */
export function documentSectionTitle(title: string, sectionIndex: number): string {
  const trimmed = title.trim();
  const match = trimmed.match(/^(\d+)(?:\.0)?[.)]?\s+(.+)$/);
  const expected = String(sectionIndex + 1);
  if (!match || match[1] !== expected) return trimmed;
  return match[2]!.trim();
}

export const narrativeTitle = "AI-assisted engineering narrative";

export function numberedSectionTitle(title: string, index: number, firstTitle?: string) {
  if (title === narrativeTitle) return title;
  // A numbered reference can contain subsections that shift later array indices.
  if (/^\d+(?:\.\d+[.]?|[.)])\s+/.test(title.trim())) return title.trim();
  const chapter = firstTitle === narrativeTitle ? index - 1 : index;
  return `${chapter + 1}.0 ${documentSectionTitle(title, chapter)}`;
}
