const pngPrefix = "data:image/png;base64,";
export const maxDocumentLogoBytes = 64 * 1024;

export function parseDocumentLogo(dataUrl: string | undefined) {
  if (!dataUrl?.startsWith(pngPrefix) || dataUrl.length > pngPrefix.length + 4 * Math.ceil(maxDocumentLogoBytes / 3)) return undefined;
  try {
    const binary = atob(dataUrl.slice(pngPrefix.length));
    if (!binary.startsWith("\x89PNG\r\n\x1a\n") || binary.slice(12, 16) !== "IHDR" || binary.length > maxDocumentLogoBytes) return undefined;
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
    const header = new DataView(bytes.buffer);
    const width = header.getUint32(16);
    const height = header.getUint32(20);
    if (!width || !height || width > 960 || height > 320) return undefined;
    return { bytes, width, height };
  } catch {
    return undefined;
  }
}
