import mammoth from "mammoth";
import pdfParse from "pdf-parse";

export interface ExtractedChunk {
  index: number;
  content: string;
  tokenEstimate: number;
}

export async function extractTextFromBuffer(
  buffer: Buffer,
  mimeType: string,
  fileName: string
): Promise<string> {
  if (mimeType === "application/pdf") {
    const parsed = await pdfParse(buffer);
    return parsed.text.trim();
  }

  if (
    mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    fileName.toLowerCase().endsWith(".docx")
  ) {
    const result = await mammoth.extractRawText({ buffer });
    return result.value.trim();
  }

  if (
    mimeType === "text/plain" ||
    mimeType === "text/csv" ||
    mimeType === "text/markdown" ||
    fileName.toLowerCase().endsWith(".txt") ||
    fileName.toLowerCase().endsWith(".csv") ||
    fileName.toLowerCase().endsWith(".md")
  ) {
    return buffer.toString("utf-8").trim();
  }

  if (mimeType.startsWith("image/")) {
    return `Image asset uploaded: ${fileName} (${mimeType}, ${buffer.length} bytes).`;
  }

  return buffer.toString("utf-8").slice(0, 50_000).trim();
}

export function chunkText(text: string, maxChars = 600, overlapChars = 100): ExtractedChunk[] {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const paragraphs = normalized
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = "";

  for (const para of paragraphs) {
    if (para.length > maxChars) {
      if (current) {
        chunks.push(current);
        current = "";
      }
      let start = 0;
      const step = Math.max(1, maxChars - overlapChars);
      while (start < para.length) {
        chunks.push(para.slice(start, start + maxChars).trim());
        start += step;
      }
      continue;
    }

    const candidate = current ? `${current}\n\n${para}` : para;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      chunks.push(current);
      const tail = overlapChars > 0 ? current.slice(-overlapChars).trim() : "";
      current = tail && tail.length + para.length < maxChars ? `${tail}\n\n${para}` : para;
    }
  }

  if (current) chunks.push(current);

  return chunks
    .filter(Boolean)
    .map((content, index) => ({
      index,
      content,
      tokenEstimate: Math.max(1, Math.ceil(content.split(/\s+/).length * 1.3)),
    }));
}
