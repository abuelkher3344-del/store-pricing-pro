import { describe, expect, it } from 'vitest';
import { buildPdfFilename, buildPdfFromJpegPages } from './pdfExporter';

const SAMPLE_JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x02, 0xff, 0xd9]);

function indexOfSubarray(haystack: Uint8Array, needle: Uint8Array): number {
  outer: for (let i = 0; i <= haystack.length - needle.length; i += 1) {
    for (let j = 0; j < needle.length; j += 1) {
      if (haystack[i + j] !== needle[j]) {
        continue outer;
      }
    }
    return i;
  }
  return -1;
}

describe('pdfExporter', () => {
  it('builds edition-specific dated PDF filenames', () => {
    const fixedDate = new Date('2026-12-15T09:00:00.000Z');
    expect(buildPdfFilename('demo', fixedDate)).toBe('StorePricingPro-Demo-2026-12-15.pdf');
    expect(buildPdfFilename('full', fixedDate)).toBe('StorePricingPro-Report-2026-12-15.pdf');
  });

  it('throws when building a PDF without any pages', () => {
    expect(() => buildPdfFromJpegPages([])).toThrow();
  });

  it('builds a valid single-page PDF 1.4 with accurate xref byte offsets', () => {
    const pdfBytes = buildPdfFromJpegPages([
      { jpegBytes: SAMPLE_JPEG, widthPx: 1588, heightPx: 2246 },
    ]);
    const text = new TextDecoder('latin1').decode(pdfBytes);

    expect(text.startsWith('%PDF-1.4\n')).toBe(true);
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(text).toContain('/Count 1');
    expect(text).toContain('/MediaBox [0 0 595.28 841.89]');
    expect(text).toContain('/Filter /DCTDecode');
    expect(indexOfSubarray(pdfBytes, SAMPLE_JPEG)).toBeGreaterThan(0);

    const xrefMatch = text.match(/xref\n0 (\d+)\n([\s\S]*?)trailer\n/);
    expect(xrefMatch).not.toBeNull();
    const objectCount = Number(xrefMatch![1]) - 1;
    expect(objectCount).toBe(5);

    const lines = xrefMatch![2].trimEnd().split('\n');
    expect(lines[0]).toBe('0000000000 65535 f ');

    for (let id = 1; id <= objectCount; id += 1) {
      const offset = Number(lines[id].slice(0, 10));
      const slice = text.slice(offset, offset + `${id} 0 obj\n`.length);
      expect(slice).toBe(`${id} 0 obj\n`);
    }
  });

  it('builds a valid multi-page PDF 1.4 with accurate xref offsets for 3 pages', () => {
    const pdfBytes = buildPdfFromJpegPages([
      { jpegBytes: SAMPLE_JPEG, widthPx: 1588, heightPx: 2246 },
      { jpegBytes: SAMPLE_JPEG, widthPx: 1588, heightPx: 2246 },
      { jpegBytes: SAMPLE_JPEG, widthPx: 1588, heightPx: 2246 },
    ]);
    const text = new TextDecoder('latin1').decode(pdfBytes);

    expect(text).toContain('/Count 3');
    expect(text).toContain('/Kids [3 0 R 6 0 R 9 0 R]');

    const xrefMatch = text.match(/xref\n0 (\d+)\n([\s\S]*?)trailer\n/);
    expect(xrefMatch).not.toBeNull();
    const objectCount = Number(xrefMatch![1]) - 1;
    expect(objectCount).toBe(11);

    const lines = xrefMatch![2].trimEnd().split('\n');
    for (let id = 1; id <= objectCount; id += 1) {
      const offset = Number(lines[id].slice(0, 10));
      const slice = text.slice(offset, offset + `${id} 0 obj\n`.length);
      expect(slice).toBe(`${id} 0 obj\n`);
    }
  });
});
