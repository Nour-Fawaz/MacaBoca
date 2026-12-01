import { formatDate, formatTime, type Assessment, type Patient, type Role, type Segment } from './mock';

// plain text version of a transcript, grouped by chunk
export function transcriptText(p: Patient, a: Assessment, segments: Segment[], roles: Record<string, Role | undefined> = {}) {
  const lines = [
    `${p.name} (${p.id})`,
    `${a.name} · ${a.language} · ${formatDate(a.date)}`,
    `Exported ${new Date().toLocaleString('en-US')}`,
  ];
  let chunk = 0;
  for (const s of [...segments].sort((x, y) => x.chunk - y.chunk || x.start - y.start)) {
    if (s.chunk !== chunk) {
      chunk = s.chunk;
      lines.push('', `Chunk ${chunk}`, '');
    }
    const who = s.role ?? roles[s.speaker] ?? s.speaker;
    // mark anything a reader shouldn't trust yet, or that was changed by hand
    const tags = [!s.verified && 'unverified', s.text !== s.original && 'edited'].filter(Boolean);
    lines.push(`[${formatTime(s.start)}] ${who}: ${s.text}${tags.length ? `  (${tags.join(', ')})` : ''}`);
  }
  return lines.join('\n');
}

const fileName = (p: Patient, a: Assessment, ext: string) =>
  `${p.name} ${a.name} transcript.${ext}`.replace(/\s+/g, '_');

export function downloadTxt(p: Patient, a: Assessment, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName(p, a, 'txt');
  link.click();
  URL.revokeObjectURL(url);
}

// opens a printable page; the browser's print dialog has "save as pdf"
export function printPdf(p: Patient, a: Assessment, text: string) {
  const win = window.open('', '_blank');
  if (!win) return;
  const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  win.document.write(`<!doctype html><title>${esc(fileName(p, a, 'pdf'))}</title>
    <pre style="font: 12px/1.6 ui-monospace, Menlo, monospace; white-space: pre-wrap; margin: 32px">${esc(text)}</pre>`);
  win.document.close();
  win.focus();
  win.print();
}
