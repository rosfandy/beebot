export interface Chunk {
  index: number;
  text: string;
}

// Split on blank lines; a markdown heading (line starting with #) glues to the block after it
function splitBlocks(text: string): string[] {
  const blocks = text
    .split(/\r?\n\s*\r?\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  const merged: string[] = [];
  for (const block of blocks) {
    const isHeading = /^#{1,6}\s/.test(block) && !block.includes("\n");
    if (isHeading && merged.length > 0) {
      // orphan heading: attach to whatever comes next by holding it
      merged.push(block);
    } else if (
      merged.length > 0 &&
      /^#{1,6}\s/.test(merged[merged.length - 1]) &&
      merged[merged.length - 1].split("\n").length === 1
    ) {
      merged[merged.length - 1] = `${merged[merged.length - 1]}\n\n${block}`;
    } else {
      merged.push(block);
    }
  }
  return merged;
}

function hardSplit(text: string, size: number, overlap: number): string[] {
  const parts: string[] = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + size, text.length);
    if (end < text.length) {
      // back off to the last word boundary inside the window
      const cut = text.lastIndexOf(" ", end);
      if (cut > start + size * 0.5) end = cut;
    }
    parts.push(text.slice(start, end).trim());
    if (end >= text.length) break;
    start = Math.max(end - overlap, start + 1);
  }
  return parts.filter(Boolean);
}

export function chunkText(text: string, size = 1000, overlap = 150): Chunk[] {
  if (!text.trim()) return [];

  const chunks: string[] = [];
  let current = "";

  const pushCurrent = () => {
    if (current.trim()) chunks.push(current.trim());
    current = current.trim() ? current.slice(Math.max(current.trim().length - overlap, 0)) : "";
  };

  for (const block of splitBlocks(text)) {
    if (block.length > size) {
      // flush what we have, then hard-split the oversized block on its own
      pushCurrent();
      const pieces = hardSplit(block, size, overlap);
      chunks.push(...pieces.slice(0, -1));
      current = pieces[pieces.length - 1];
      continue;
    }
    if (current.length + block.length + 2 > size) pushCurrent();
    current = current ? `${current}\n\n${block}` : block;
  }
  if (current.trim()) chunks.push(current.trim());

  return chunks.map((text, index) => ({ index, text }));
}
