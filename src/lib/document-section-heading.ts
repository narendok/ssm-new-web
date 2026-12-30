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

// Trial headings describe provenance but are not editable narrative revisions.
export function hasAiDraftLabel(title: unknown): boolean {
  return title === narrativeTitle || (typeof title === "string" && title.endsWith(" / AI-assisted TEST"));
}

export const manualTitle="Engineering narrative · manual draft";
export function isNarrative(title:string|undefined){return title===narrativeTitle||title===manualTitle}

export function currentDraftSections<T extends {title:string;paragraphs?:readonly string[]|undefined}>(sections:readonly T[]){
  if(!isNarrative(sections[0]?.title)||!sections[0]?.paragraphs?.some(p=>p.trim())||
    !sections[1]?.title.endsWith(" / AI-assisted TEST")) return sections;
  return sections.filter((_,index)=>index!==1);
}

export function numberedSectionTitle(title: string, index: number, firstTitle?: string) {
  if (isNarrative(title)) return title;
  // A numbered reference can contain subsections that shift later array indices.
  if (/^\d+(?:\.\d+[.]?|[.)])\s+/.test(title.trim())) return title.trim();
  const chapter = isNarrative(firstTitle) ? index - 1 : index;
  return `${chapter + 1}.0 ${documentSectionTitle(title, chapter)}`;
}
