import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";

export interface PdfExportOptions {
  orientation?: "portrait" | "landscape";
  filename: string;
}

async function buildPdfFromElement(
  element: HTMLElement,
  orientation: "portrait" | "landscape" = "portrait",
): Promise<jsPDF> {
  const dataUrl = await toPng(element, {
    quality: 1,
    pixelRatio: 2.5,
    backgroundColor: "#ffffff",
    cacheBust: true,
  });

  const pdf = new jsPDF({
    orientation,
    unit: "mm",
    format: "a4",
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  pdf.addImage(dataUrl, "PNG", 0, 0, pageWidth, pageHeight, undefined, "FAST");
  return pdf;
}

export async function downloadElementAsPdf(
  element: HTMLElement,
  options: PdfExportOptions,
): Promise<void> {
  const pdf = await buildPdfFromElement(element, options.orientation ?? "portrait");
  pdf.save(options.filename);
}

export async function renderElementToPdfBase64(
  element: HTMLElement,
  orientation: "portrait" | "landscape" = "portrait",
): Promise<string> {
  const pdf = await buildPdfFromElement(element, orientation);
  const dataUri = pdf.output("datauristring");
  const commaIdx = dataUri.indexOf(",");
  return commaIdx >= 0 ? dataUri.slice(commaIdx + 1) : dataUri;
}
