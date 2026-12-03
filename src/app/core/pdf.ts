import { DevReport, STATUS_TEXT, Status } from './development';

/**
 * Gerador de PDF mínimo (sem biblioteca): texto, retângulos e várias páginas A4, com as fontes
 * padrão Helvetica (acentos em português funcionam). Emojis e setas não existem nessas fontes e são omitidos.
 */
type RGB = [number, number, number];
const W = 595;
const H = 842;
const M = 48;

/** converte o texto para os bytes do PDF (WinAnsi) e escapa ( ) \ */
function enc(s: string): string {
  const map: Record<string, string> = { '–': '\x96', '—': '\x97', '•': '\x95', '“': '\x93', '”': '\x94', '‘': '\x91', '’': '\x92', '…': '\x85', '→': '->', '×': 'x' };
  let out = '';
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    if (map[ch] !== undefined) out += map[ch];
    else if ((c >= 32 && c <= 126) || (c >= 160 && c <= 255)) out += ch;
    else if (ch === '\n') out += ' ';
  }
  return out.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

/** largura aproximada de um caractere da Helvetica (em fração do tamanho da fonte) */
function cw(ch: string, bold: boolean): number {
  if ('ilI.,;:!|\'’ '.includes(ch)) return 0.28;
  if ('fjrt()[]-/'.includes(ch)) return 0.36;
  if ('mwMW'.includes(ch)) return 0.85;
  if (ch >= 'A' && ch <= 'Z') return bold ? 0.72 : 0.68;
  if (ch >= '0' && ch <= '9') return 0.56;
  return bold ? 0.58 : 0.54;
}
const width = (s: string, size: number, bold: boolean) => [...s].reduce((a, c) => a + cw(c, bold), 0) * size;

export class PdfDoc {
  private pages: string[] = [];
  private cur = '';
  y = H - M;

  constructor(private footer: string) {
    this.newPage();
  }

  newPage(): void {
    if (this.cur) this.pages.push(this.cur);
    this.cur = '';
    this.y = H - M;
  }

  private rg(c: RGB): string {
    return `${(c[0] / 255).toFixed(3)} ${(c[1] / 255).toFixed(3)} ${(c[2] / 255).toFixed(3)}`;
  }

  rect(x: number, y: number, w: number, h: number, c: RGB): void {
    this.cur += `${this.rg(c)} rg ${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f\n`;
  }

  text(x: number, y: number, s: string, size = 10, bold = false, c: RGB = [30, 41, 59]): void {
    this.cur += `BT /${bold ? 'F2' : 'F1'} ${size} Tf ${this.rg(c)} rg ${x.toFixed(1)} ${y.toFixed(1)} Td (${enc(s)}) Tj ET\n`;
  }

  /** quebra o texto em linhas que cabem em `maxW` */
  wrap(s: string, maxW: number, size: number, bold = false): string[] {
    const lines: string[] = [];
    let line = '';
    for (const w of s.replace(/\s+/g, ' ').trim().split(' ')) {
      const t = line ? line + ' ' + w : w;
      if (width(t, size, bold) > maxW && line) {
        lines.push(line);
        line = w;
      } else line = t;
    }
    if (line) lines.push(line);
    return lines;
  }

  ensure(h: number): void {
    if (this.y - h < M + 20) this.newPage();
  }

  /** parágrafo com quebra automática de linha e de página */
  para(s: string, size = 10, bold = false, c: RGB = [30, 41, 59], indent = 0, gap = 3): void {
    const lines = this.wrap(s, W - 2 * M - indent, size, bold);
    for (const l of lines) {
      this.ensure(size * 1.4);
      this.y -= size * 1.35;
      this.text(M + indent, this.y, l, size, bold, c);
    }
    this.y -= gap;
  }

  space(h: number): void {
    this.y -= h;
  }

  build(): Uint8Array<ArrayBuffer> {
    if (this.cur || !this.pages.length) this.pages.push(this.cur);
    const n = this.pages.length;
    const objs: string[] = [];
    // 1 catálogo, 2 páginas, 3 e 4 fontes; depois (página, conteúdo) para cada página
    const kids = this.pages.map((_, i) => `${5 + i * 2} 0 R`).join(' ');
    objs.push('<< /Type /Catalog /Pages 2 0 R >>');
    objs.push(`<< /Type /Pages /Kids [${kids}] /Count ${n} >>`);
    objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    this.pages.forEach((content, i) => {
      const foot = `BT /F1 8 Tf 0.45 0.5 0.56 rg ${M} 28 Td (${enc(`${this.footer}  ·  página ${i + 1} de ${n}`)}) Tj ET\n`;
      const stream = content + foot;
      objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`);
      objs.push(`<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
    });
    let out = '%PDF-1.4\n';
    const offsets: number[] = [];
    objs.forEach((o, i) => {
      offsets.push(out.length);
      out += `${i + 1} 0 obj\n${o}\nendobj\n`;
    });
    const xref = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offsets.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('');
    out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
    const u = new Uint8Array(new ArrayBuffer(out.length));
    for (let i = 0; i < out.length; i++) u[i] = out.charCodeAt(i) & 255;
    return u;
  }
}

const COLOR: Record<Status, RGB> = { nodata: [148, 163, 184], above: [22, 163, 74], on: [37, 99, 235], building: [217, 119, 6], support: [220, 38, 38] };
const pct = (x: number | null) => (x === null ? '-' : Math.round(x * 100) + '%');
const date = (t: number) => new Date(t).toLocaleDateString('pt-BR');

/** O relatório de desenvolvimento em PDF (para imprimir, guardar ou mandar por WhatsApp e e-mail) */
export function buildReportPdf(r: DevReport, developer: string, appName: string): Uint8Array<ArrayBuffer> {
  const d = new PdfDoc(`${appName}  ·  Desenvolvido por ${developer}`);
  d.rect(0, H - 92, W, 92, [79, 70, 229]);
  d.text(M, H - 42, 'Relatório de desenvolvimento', 20, true, [255, 255, 255]);
  d.text(M, H - 64, `${r.name}  ·  ${r.ageKnown ? r.age.toFixed(1).replace('.', ',') + ' anos' : 'idade não informada'}  ·  gerado em ${date(r.generatedAt)}`, 10.5, false, [224, 231, 255]);
  d.y = H - 112;
  if (r.conditions.length) d.para(`Informado pelos pais: ${r.conditions.join(', ')}${r.autism ? ' - ' + r.autism : ''}`, 9.5, false, [71, 85, 105]);
  d.para(`${r.totalAnswers} respostas registradas nos desafios do jogo.`, 9.5, false, [71, 85, 105], 0, 6);

  for (const dom of r.domains) {
    d.ensure(70);
    d.space(6);
    d.y -= 14;
    d.text(M, d.y, dom.name, 13, true);
    const label = STATUS_TEXT[dom.status];
    d.text(W - M - Math.max(60, width(label, 9, true)) - 6, d.y, label, 9, true, COLOR[dom.status]);
    d.para(`Acertos de primeira: ${pct(dom.acc)}  ·  ${dom.n} respostas  ·  BNCC: ${dom.bncc}`, 8.5, false, [100, 116, 139], 0, 4);
    for (const s of dom.skills) {
      d.ensure(34);
      d.y -= 12;
      d.text(M, d.y, s.skill.name, 10, true);
      const right = `Nível ${s.lvl || '-'}/5  ·  ${pct(s.acc)}${s.n ? ' ±' + Math.round(((s.hi - s.lo) / 2) * 100) : ''}  ·  ${s.n} resp.  ·  esperado ~${s.expected}${s.lowConfidence && s.n ? '  ·  poucos dados' : ''}`;
      d.text(W - M - width(right, 8.5, false), d.y, right, 8.5, false, [71, 85, 105]);
      d.y -= 9;
      d.rect(M, d.y - 3, 200, 6, [226, 232, 240]);
      if (s.lvl) d.rect(M, d.y - 3, 200 * (s.lvl / 5), 6, COLOR[s.status]);
      d.rect(M + 200 * (s.expected / 5) - 1, d.y - 6, 2, 12, [30, 41, 59]);
      d.text(M + 210, d.y - 3, s.lvl ? s.skill.levels[s.lvl - 1] : 'ainda não treinou', 8.5, false, [100, 116, 139]);
      d.y -= 8;
    }
  }

  const x = r.routine;
  d.ensure(80);
  d.space(8);
  d.para('Rotinas e autonomia', 13, true, [30, 41, 59], 0, 2);
  d.para(`Fases feitas: ${x.done} de ${x.available} para a idade  ·  Estrelas: ${x.stars}/${x.maxStars}  ·  Nível de ajuda: ${x.helpLevel}  ·  Pedidos de ajuda por fase: ${x.avgHelps.toFixed(1)}`, 9.5);
  d.para(`Tempo jogado: ${x.minutes} min  ·  Dias seguidos: ${x.streak}  ·  Dias ativos nos últimos 14: ${x.activeDays14}`, 9.5, false, [30, 41, 59], 0, 8);

  d.ensure(60);
  d.para('Sugestões para a família', 13, true, [30, 41, 59], 0, 2);
  r.recs.forEach((t) => d.para('•  ' + t, 9.5, false, [30, 41, 59], 6, 2));
  d.space(8);
  d.ensure(60);
  d.para('Como ler este relatório', 12, true, [30, 41, 59], 0, 2);
  r.notes.forEach((t) => d.para('•  ' + t, 8.5, false, [71, 85, 105], 6, 2));
  return d.build();
}

export function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
