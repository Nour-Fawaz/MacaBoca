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

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

export function downloadTxt(p: Patient, a: Assessment, text: string) {
  download(fileName(p, a, 'txt'), text, 'text/plain');
}

// one row per sentence, opens in excel / sheets
export function transcriptCsv(segments: Segment[], roles: Record<string, Role | undefined> = {}) {
  // quote every field so commas, quotes and line breaks in the text are safe
  const cell = (v: string | number | boolean) => `"${String(v).replace(/"/g, '""')}"`;
  const header = ['id', 'chunk', 'start', 'end', 'speaker', 'role', 'text', 'original', 'confidence', 'verified'];
  const rows = [...segments]
    .sort((x, y) => x.start - y.start)
    .map((s) =>
      [s.id, s.chunk, s.start, s.end, s.speaker, s.role ?? roles[s.speaker] ?? '', s.text, s.original, s.confidence, s.verified]
        .map(cell)
        .join(','),
    );
  return [header.join(','), ...rows].join('\r\n');
}

export function downloadCsv(p: Patient, a: Assessment, csv: string) {
  // the BOM tells excel the file is utf-8, so mandarin text shows up correctly
  download(fileName(p, a, 'csv'), '\uFEFF' + csv, 'text/csv');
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
