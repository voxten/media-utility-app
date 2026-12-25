/** `name` (or `fallback` when empty) with its extension replaced by .pdf. */
export function pdfName(name: string, fallback: string): string {
  return `${(name.trim() || fallback).replace(/\.[^./\\]*$/, "")}.pdf`;
}
