import { describe, expect, it } from "vitest";
import { chunkText } from "./chunker";

const para = (n: number, chars = 200) => `Paragraph ${n}. ${"x".repeat(chars)}\n\n`;

describe("chunker", () => {
  it("returns a single chunk for short text", () => {
    const chunks = chunkText("Hello world, this is a short note.");
    expect(chunks).toHaveLength(1);
    expect(chunks[0].index).toBe(0);
    expect(chunks[0].text).toContain("Hello world");
  });

  it("returns no chunks for empty or whitespace-only text", () => {
    expect(chunkText("")).toHaveLength(0);
    expect(chunkText("   \n\t\n  ")).toHaveLength(0);
  });

  it("packs multiple paragraphs into chunks under the size limit", () => {
    const text = Array.from({ length: 20 }, (_, i) => para(i + 1)).join("");
    const chunks = chunkText(text, 1000, 150);
    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) expect(c.text.length).toBeLessThanOrEqual(1200); // size + overlap tail
    expect(chunks.map((c) => c.index)).toEqual(chunks.map((_, i) => i));
  });

  it("hard-splits an oversized single paragraph with overlap", () => {
    const text = "word ".repeat(700); // ~3500 chars, no paragraph breaks
    const chunks = chunkText(text, 1000, 150);
    expect(chunks.length).toBeGreaterThan(2);
    for (const c of chunks) expect(c.text.length).toBeLessThanOrEqual(1100);
    // consecutive chunks share overlapping content
    const tail = chunks[0].text.slice(-100);
    expect(chunks[1].text).toContain(tail.slice(0, 50));
  });

  it("keeps headings attached to the paragraph that follows them", () => {
    const text = "# Setup Guide\n\nRun the installer.\n\n# Usage\n\nClick the button.";
    const chunks = chunkText(text, 1000, 150);
    expect(chunks).toHaveLength(1);
    expect(chunks[0].text).toContain("# Setup Guide");
    expect(chunks[0].text).toContain("# Usage");
  });

  it("indexes chunks sequentially", () => {
    const text = Array.from({ length: 30 }, (_, i) => para(i + 1)).join("");
    const chunks = chunkText(text, 500, 100);
    chunks.forEach((c, i) => expect(c.index).toBe(i));
  });
});
