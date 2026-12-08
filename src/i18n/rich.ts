const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Headings are set plainly: markers are stripped, nothing is italicised or gilded. */
export function gilt(s: string): string {
  return esc(s.replace(/\*/g, ''));
}
