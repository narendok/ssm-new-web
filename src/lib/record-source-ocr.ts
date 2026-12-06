import { unzipSync } from "fflate";
import { parseDelimitedText } from "@/lib/document-ingestion-extractor";

export type RecordSourcePair = { id: string; label: string; value: string };
export type RecordSourceField = { key: string; label: string; master?: string; readOnly?: boolean; options?: string[] };

const normalized = (value: string) => value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "").trim();
const aliases: Record<string, string[]> = {
  controllednumber: ["record number", "record no", "document number", "document no", "reference number", "reference no", "enquiry number", "enquiry no", "po number", "po no", "purchase order number"],
  title: ["record title", "document title", "request title", "enquiry title", "subject"],
  targetdate: ["target date", "required date", "planned date", "due date"],
  duedate: ["due date", "required date", "target date"],
  invoicenumber: ["invoice no", "invoice number", "bill number", "bill no"],
  ponumber: ["po", "po no", "po number", "purchase order", "purchase order number"],
  customerreference: ["customer id", "customer code", "client id"],
  supplierreference: ["supplier id", "supplier code", "vendor id", "vendor code"],
};

export function parseRecordSourcePairs(text: string): RecordSourcePair[] {
  const lines = text.replace(/\r/g, "").split("\n").map(line => line.trim()).filter(Boolean);
  const found = new Map<string, RecordSourcePair>();
  for (let index = 0; index < lines.length && found.size < 40; index++) {
    const line = lines[index];
    if (!line) continue;
    const match = line.match(/^([^:：=\t]{2,80})\s*[:：=\t]\s*(.*)$/);
    if (!match) continue;
    const label = (match[1] ?? "").trim().replace(/^[•*\-\s]+|[\s:：=]+$/g, "");
    let value = (match[2] ?? "").trim();
    if (!value) {
      const next = lines[index + 1]?.trim() ?? "";
      if (next && next.length <= 180 && !/^[^:：=\t]{2,80}\s*[:：=\t]/.test(next)) value = next;
    }
    if (!label || !value || value.length > 240) continue;
    const id = normalized(label);
    if (!id || found.has(id)) continue;
    found.set(id, { id, label, value });
  }
  return [...found.values()];
}

export function suggestRecordFieldKey(label: string, fields: RecordSourceField[]): string {
  const target = normalized(label);
  const matches = fields.filter(field => {
    if (field.master || field.readOnly || (field.options?.length ?? 0) > 0) return false;
    const key = normalized(field.key);
    const candidates = [field.key, field.label, ...(aliases[key] ?? [])].map(normalized);
    return candidates.includes(target);
  });
  return matches.length === 1 ? matches[0]?.key ?? "" : "";
}

function xmlText(xml: string, localName: string): string[] {
  const document = new DOMParser().parseFromString(xml, "application/xml");
  if (document.querySelector("parsererror")) return [];
  return Array.from(document.getElementsByTagNameNS("*", localName), node => node.textContent ?? "").filter(Boolean);
}

function docxText(bytes: Uint8Array): string {
  const files = unzipSync(bytes);
  const xml = files["word/document.xml"];
  if (!xml) return "";
  const document = new DOMParser().parseFromString(new TextDecoder().decode(xml), "application/xml");
  return Array.from(document.getElementsByTagNameNS("*", "p"), paragraph =>
    Array.from(paragraph.getElementsByTagNameNS("*", "t"), node => node.textContent ?? "").join(""),
  ).filter(Boolean).join("\n");
}

function xlsxText(bytes: Uint8Array): string {
  const files = unzipSync(bytes);
  const sharedXml = files["xl/sharedStrings.xml"] ? new TextDecoder().decode(files["xl/sharedStrings.xml"]) : "";
  const shared = xmlText(sharedXml, "si").map(value => value.replace(/\s+/g, " ").trim());
  const sheetPath = Object.keys(files).filter(path => /^xl\/worksheets\/sheet\d+\.xml$/.test(path)).sort()[0];
  if (!sheetPath) return "";
  const doc = new DOMParser().parseFromString(new TextDecoder().decode(files[sheetPath]), "application/xml");
  const rows = Array.from(doc.getElementsByTagNameNS("*", "row"), row => Array.from(row.getElementsByTagNameNS("*", "c"), cell => {
    const ref = cell.getAttribute("r") ?? "";
    const column = ref.match(/^[A-Z]+/)?.[0] ?? "";
    const type = cell.getAttribute("t");
    const raw = cell.getElementsByTagNameNS("*", "v")[0]?.textContent ?? "";
    const inline = Array.from(cell.getElementsByTagNameNS("*", "t"), node => node.textContent ?? "").join("");
    return { column, value: type === "s" ? shared[Number(raw)] ?? "" : inline || raw };
  }).filter(cell => cell.column));
  const headers = rows[0] ?? [];
  const firstData = rows.slice(1).find(row => row.some(cell => cell.value.trim()));
  if (!firstData) return "";
  return headers.map((header, index) => {
    const value = firstData[index]?.value.trim();
    return header.value.trim() && value ? `${header.value.trim()}: ${value}` : "";
  }).filter(Boolean).join("\n");
}

function jsonText(value: unknown, prefix = "", rows: string[] = []): string {
  if (rows.length >= 40) return rows.join("\n");
  if (Array.isArray(value)) {
    if (value.length && typeof value[0] === "object") return jsonText(value[0], prefix, rows);
    return rows.join("\n");
  }
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) jsonText(child, prefix ? `${prefix} ${key}` : key, rows);
  } else if (prefix && value !== null && value !== undefined) {
    rows.push(`${prefix}: ${String(value)}`);
  }
  return rows.join("\n");
}

async function imageData(file: File): Promise<ImageBitmap> {
  return createImageBitmap(file);
}

export type RecordSourceExtraction = {
  text: string;
  mode: "text" | "ocr" | "mixed";
  pages: number;
  totalPages?: number;
  averageOcrConfidence?: number;
  confidenceByLine: Record<number, number>;
};

const MAX_SOURCE_PDF_PAGES = 25;
const MAX_SOURCE_TEXT_CHARACTERS = 80_000;

function textExtraction(text: string): RecordSourceExtraction {
  return { text: text.slice(0, 30_000), mode: "text", pages: 0, confidenceByLine: {} };
}

function recognizedLines(data: { text: string; confidence: number; lines?: Array<{ text: string; confidence: number }> }) {
  const lines = data.lines?.map(line => ({ text: line.text.trim(), confidence: line.confidence })).filter(line => line.text) ?? [];
  if (lines.length) return lines;
  return data.text.split(/\r?\n/).map(text => ({ text: text.trim(), confidence: data.confidence })).filter(line => line.text);
}

function average(values: number[]): number | undefined {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : undefined;
}

/** Extract file text locally, using searchable PDF text when present and OCR only for scanned pages. */
export async function extractRecordSourceDocument(file: File, onProgress?: (message: string) => void): Promise<RecordSourceExtraction> {
  if (!file.size || file.size > 25 * 1024 * 1024) throw new Error("Choose a non-empty source file up to 25 MB.");
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (["txt", "csv", "tsv"].includes(ext)) {
    const text = await file.text();
    if (ext === "txt") return textExtraction(text);
    const { headers, rows } = parseDelimitedText(text, ext === "tsv" ? "\t" : ",");
    return textExtraction(rows.slice(0, 40).flatMap(row => headers.map(header => row[header] ? `${header}: ${row[header]}` : "")).filter(Boolean).join("\n"));
  }
  if (ext === "json") return textExtraction(jsonText(JSON.parse(await file.text())));
  if (ext === "docx") return textExtraction(docxText(new Uint8Array(await file.arrayBuffer())));
  if (["xlsx", "xlsm"].includes(ext)) return textExtraction(xlsxText(new Uint8Array(await file.arrayBuffer())));
  if (ext === "doc" || ext === "xls") throw new Error("This legacy Office file can be attached, but its contents cannot be extracted. Use DOCX/XLSX or fill the form manually.");

  const isPdf = ext === "pdf" || file.type === "application/pdf";
  const isImage = file.type.startsWith("image/") || ["png", "jpg", "jpeg", "webp", "bmp", "tif", "tiff"].includes(ext);
  if (!isPdf && !isImage) throw new Error("OCR supports PDF and common images. Text/CSV/JSON/DOCX/XLSX are extracted locally; other formats remain attachable for manual entry.");
  const outputLines: string[] = [];
  const confidenceByLine: Record<number, number> = {};
  const confidences: number[] = [];
  let worker: Awaited<ReturnType<typeof import("tesseract.js")["createWorker"]>> | undefined;
  const getWorker = async () => {
    if (!worker) {
      onProgress?.("Loading on-device OCR models… selected file remains on this device.");
      const tesseract = await import("tesseract.js");
      worker = await tesseract.createWorker("eng+hin");
    }
    return worker;
  };
  let textPages = 0;
  let ocrPages = 0;
  try {
    if (isPdf) {
      const pdfjs = await import("pdfjs-dist");
      const { default: workerUrl } = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      const loadingTask = pdfjs.getDocument({ data: await file.arrayBuffer() });
      const pdf = await loadingTask.promise;
      const pageCount = Math.min(pdf.numPages, MAX_SOURCE_PDF_PAGES);
      try {
      for (let pageNumber = 1; pageNumber <= pageCount; pageNumber++) {
        onProgress?.(`Checking PDF text on page ${pageNumber} of ${pageCount} locally…`);
        const page = await pdf.getPage(pageNumber);
        const pageText = await page.getTextContent();
        const rows = new Map<number, string[]>();
        for (const item of pageText.items) {
          if (!("str" in item) || !item.str.trim()) continue;
          const y = Math.round((item.transform?.[5] ?? 0) * 2) / 2;
          rows.set(y, [...(rows.get(y) ?? []), item.str.trim()]);
        }
        const searchableLines = [...rows.entries()].sort((a, b) => b[0] - a[0]).map(([, parts]) => parts.join(" ").replace(/\s+/g, " ").trim()).filter(Boolean);
        const searchableText = searchableLines.join("\n");
        outputLines.push(`--- Page ${pageNumber} ---`);
        if (searchableText.replace(/\s/g, "").length >= 20) {
          outputLines.push(...searchableLines);
          textPages++;
        } else {
          const base = page.getViewport({ scale: 1 });
          const scale = Math.min(2, 1800 / base.width);
          const viewport = page.getViewport({ scale });
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.floor(viewport.width));
          canvas.height = Math.max(1, Math.floor(viewport.height));
          const context = canvas.getContext("2d", { willReadFrequently: true });
          if (!context) throw new Error("PDF preview canvas is unavailable.");
          await page.render({ canvas, canvasContext: context, viewport }).promise;
          const recognized = (await (await getWorker()).recognize(canvas)).data;
          for (const line of recognizedLines(recognized)) {
            outputLines.push(line.text);
            confidenceByLine[outputLines.length] = line.confidence;
            confidences.push(line.confidence);
          }
          ocrPages++;
          canvas.width = 0;
          canvas.height = 0;
        }
        page.cleanup();
      }
      if (pdf.numPages > pageCount) onProgress?.(`Read ${pageCount} of ${pdf.numPages} pages. The first ${pageCount} pages are available for review.`);
      const averageOcrConfidence = average(confidences);
      return {
        text: outputLines.join("\n").slice(0, MAX_SOURCE_TEXT_CHARACTERS),
        mode: ocrPages && textPages ? "mixed" : ocrPages ? "ocr" : "text",
        pages: pageCount,
        totalPages: pdf.numPages,
        ...(averageOcrConfidence !== undefined ? { averageOcrConfidence } : {}),
        confidenceByLine,
      };
      } finally {
        await loadingTask.destroy();
      }
    } else if (isImage) {
      onProgress?.("Reading image locally…");
      const bitmap = await imageData(file);
      try {
        const canvas = document.createElement("canvas");
        const scale = Math.min(1, 1800 / bitmap.width);
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) throw new Error("Local OCR canvas is unavailable in this browser.");
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const recognized = (await (await getWorker()).recognize(canvas)).data;
        outputLines.push("--- Page 1 ---");
        const imageLines = recognizedLines(recognized);
        for (const line of imageLines) {
          outputLines.push(line.text);
          confidenceByLine[outputLines.length] = line.confidence;
          confidences.push(line.confidence);
        }
        const averageOcrConfidence = average(confidences);
        return { text: outputLines.join("\n").slice(0, MAX_SOURCE_TEXT_CHARACTERS), mode: "ocr", pages: 1, ...(averageOcrConfidence !== undefined ? { averageOcrConfidence } : {}), confidenceByLine };
      }
      finally { bitmap.close(); }
    }
  } finally {
    await worker?.terminate();
  }
  return textExtraction("");
}

/** Backwards-compatible text-only extractor for generic record-source suggestions. */
export async function extractRecordSourceText(file: File, onProgress?: (message: string) => void): Promise<string> {
  return (await extractRecordSourceDocument(file, onProgress)).text;
}
