import { unzipSync } from "fflate";
import { maxSubmissionBytes } from "./submission-policy";

type SubmissionFile = {
  fileName: string;
  contentType: string;
  content: Uint8Array<ArrayBuffer>;
};

function isDocx(content: Uint8Array) {
  const requiredEntries = new Set(["[Content_Types].xml", "_rels/.rels", "word/document.xml"]);
  try {
    unzipSync(content, {
      filter(entry) {
        requiredEntries.delete(entry.name);
        return false; // Inspect ZIP entry names without decompressing their contents.
      },
    });
  } catch {
    return false;
  }
  return requiredEntries.size === 0;
}

export async function readSubmissionFile(
  entry: FormDataEntryValue | null,
): Promise<SubmissionFile | { error: string }> {
  if (!(entry instanceof File) || entry.size === 0) {
    return { error: "Choose a PDF or DOCX file." };
  }
  if (entry.size > maxSubmissionBytes) {
    return { error: "Choose a file of 5 MB or less." };
  }

  const fileName = entry.name.replace(/[\x00-\x1f\x7f]/g, "").split(/[\\/]/).at(-1)?.trim() ?? "";
  if (fileName.length > 180) {
    return { error: "Use a file name of 180 characters or fewer." };
  }

  const lowerName = fileName.toLowerCase();
  const content = new Uint8Array(await entry.arrayBuffer());
  if (lowerName.endsWith(".pdf")) {
    const bytes = Buffer.from(content.buffer, content.byteOffset, content.byteLength);
    if (bytes.subarray(0, 5).toString("ascii") === "%PDF-" && bytes.subarray(-1024).includes("%%EOF")) {
      return { fileName, contentType: "application/pdf", content };
    }
  }
  if (lowerName.endsWith(".docx") && isDocx(content)) {
    return {
      fileName,
      contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      content,
    };
  }
  return { error: "Choose a valid PDF or DOCX file." };
}
