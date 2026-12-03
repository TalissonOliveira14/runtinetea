import { ageOf, ChildRec, Condition, AnswerEvent } from './progress.service';
import { DOMAINS, Domain, HOME_TIPS, SKILLS, SkillDef, expectedLevel } from './learning-data';
import { ROOMS, fitsAge } from '../scenes/catalog';
import { adaptFor } from './adapt';

export const CONDITION_NAMES: Record<Condition, string> = {
  tea: 'Autismo (TEA)', tdah: 'TDAH', down: 'Síndrome de Down', linguagem: 'Atraso de fala ou linguagem', dI: 'Deficiência intelectual',
  visual: 'Deficiência visual', auditiva: 'Deficiência auditiva', dislexia: 'Dislexia', outra: 'Outra condição',
};
export const AUTISM_LEVEL_NAMES = ['Não informado', 'Nível 1 (precisa de apoio)', 'Nível 2 (precisa de apoio substancial)', 'Nível 3 (precisa de apoio muito substancial)'];

export type Status = 'nodata' | 'above' | 'on' | 'building' | 'support';
export const STATUS_TEXT: Record<Status, string> = {
  nodata: 'Poucos dados ainda', above: 'Acima do esperado para a idade', on: 'Dentro do esperado para a idade',
  building: 'Em construção (um pouco abaixo do esperado)', support: 'Precisa de mais treino e apoio',
};

export interface SkillReport {
  skill: SkillDef; lvl: number; expected: number; delta: number; n: number;
  acc: number | null; lo: number; hi: number; trend: 'up' | 'down' | 'flat' | 'na'; avgSec: number | null; status: Status; lowConfidence: boolean;
}
export interface DomainReport { id: Domain; name: string; icon: string; bncc: string; skills: SkillReport[]; n: number; acc: number | null; status: Status }
export interface DevReport {
  name: string; age: number; ageKnown: boolean; conditions: string[]; autism: string; generatedAt: number;
  domains: DomainReport[];
  routine: { done: number; available: number; stars: number; maxStars: number; avgHelps: number; helpLevel: string; minutes: number; streak: number; activeDays14: number };
  mood: { feliz: number; calmo: number; cansado: number; triste: number; bravo: number; medo: number; total: number };
  totalAnswers: number; recs: string[]; notes: string[];
}

/** Intervalo de confiança de 95% (Wilson) para uma proporção */
export function wilson(k: number, n: number): [number, number] {
  if (!n) return [0, 0];
  const z = 1.96, p = k / n, d = 1 + (z * z) / n;
  const c = (p + (z * z) / (2 * n)) / d;
  const h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [Math.max(0, c - h), Math.min(1, c + h)];
}

const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const dayKey = (t: number) => new Date(t).toISOString().slice(0, 10);

function statusOf(delta: number, n: number, acc: number | null): Status {
  if (n < 8) return 'nodata';
  if (delta >= 1) return 'above';
  if (delta === 0) return acc !== null && acc < 0.55 ? 'building' : 'on';
  if (delta === -1) return 'building';
  return n >= 15 ? 'support' : 'building'; // só diz "precisa de apoio" com bastante dado
}

export function buildReport(c: ChildRec, now = Date.now()): DevReport {
  const p = c.profile;
  const age = ageOf(p);
  const byS = new Map<string, AnswerEvent[]>();
  p.events.forEach((e) => byS.set(e.s, [...(byS.get(e.s) ?? []), e]));

  const domains: DomainReport[] = (Object.keys(DOMAINS) as Domain[]).map((d) => {
    const skills: SkillReport[] = SKILLS.filter((s) => s.domain === d && age + 0.25 >= s.minAge).map((s) => {
      const ev = byS.get(s.id) ?? [];
      const n = ev.length;
      const k = ev.filter((e) => e.ok === 1).length;
      const [lo, hi] = wilson(k, n);
      const st = p.skills[s.id];
      const lvl = st?.lvl ?? 0;
      const expected = Math.max(1, expectedLevel(s, age));
      const delta = lvl - expected;
      const last = ev.slice(-10), prev = ev.slice(-20, -10);
      let trend: SkillReport['trend'] = 'na';
      if (last.length >= 5 && prev.length >= 5) {
        const diff = mean(last.map((e) => e.ok)) - mean(prev.map((e) => e.ok));
        trend = diff >= 0.15 ? 'up' : diff <= -0.15 ? 'down' : 'flat';
      }
      const acc = n ? k / n : null;
      return { skill: s, lvl, expected, delta, n, acc, lo, hi, trend, avgSec: n ? mean(ev.map((e) => e.ms)) / 1000 : null, status: n ? statusOf(delta, n, acc) : 'nodata', lowConfidence: n < 8 };
    });
    const withData = skills.filter((s) => s.status !== 'nodata');
    const n = skills.reduce((a, s) => a + s.n, 0);
    const k = skills.reduce((a, s) => a + (s.acc ?? 0) * s.n, 0);
    let status: Status = 'nodata';
    if (withData.length) {
      const md = mean(withData.map((s) => s.delta));
      status = md >= 0.75 ? 'above' : md > -0.5 ? 'on' : md > -1.5 ? 'building' : 'support';
    }
    return { id: d, name: DOMAINS[d].name, icon: DOMAINS[d].icon, bncc: DOMAINS[d].bncc, skills, n, acc: n ? k / n : null, status };
  });

  const avail = ROOMS.filter((r) => !p.ageFilter || fitsAge(r.id, age));
  const lv = avail.map((r) => p.levels[r.id]).filter(Boolean);
  const recent = p.events.filter((e) => now - e.t < 14 * 86400000);
  const helpNames = ['Sozinho(a)', 'Pouca ajuda', 'Ajuda média', 'Muita ajuda'];
  const mood = { feliz: 0, calmo: 0, cansado: 0, triste: 0, bravo: 0, medo: 0, total: 0 };
  p.moods.forEach((m) => { mood[m.m]++; mood.total++; });

  const recs: string[] = [];
  domains.forEach((d) =>
    d.skills.filter((s) => s.status === 'support' || s.status === 'building').forEach((s) => { if (HOME_TIPS[s.skill.id]) recs.push(`${s.skill.name}: ${HOME_TIPS[s.skill.id]}`); })
  );
  const total = p.events.length;
  const lowDomains = domains.filter((d) => d.status === 'support').length;
  if (total >= 40 && lowDomains >= 2) recs.push('Várias áreas seguem abaixo do esperado mesmo com bastante treino. Vale conversar com o(a) pediatra ou com a equipe da escola e levar este relatório. Ele não é um diagnóstico.');
  if (!recs.length && total >= 20) recs.push('O desenvolvimento no jogo está dentro do esperado. Continue com sessões curtas e frequentes, de 10 a 15 minutos.');
  if (total < 20) recs.push('Ainda há poucas respostas para uma leitura segura. Complete mais rotinas e desafios: a partir de umas 20 respostas o relatório fica mais confiável.');

  return {
    name: c.name, age, ageKnown: !!p.ageAt, generatedAt: now,
    conditions: p.conditions.map((x) => CONDITION_NAMES[x]), autism: p.conditions.includes('tea') ? AUTISM_LEVEL_NAMES[p.autismLevel] : '',
    domains,
    routine: {
      done: lv.length, available: avail.length, stars: lv.reduce((a, x) => a + x.stars, 0), maxStars: avail.length * 3,
      avgHelps: lv.length ? mean(lv.map((x) => x.helps)) : 0, helpLevel: helpNames[p.prompt] ?? helpNames[3], minutes: Math.round(p.totalSecs / 60), streak: p.streak,
      activeDays14: new Set(recent.map((e) => dayKey(e.t))).size,
    },
    mood, totalAnswers: total, recs,
    notes: [
      'Este relatório descreve o desempenho DENTRO DO JOGO. Não é um diagnóstico nem uma avaliação clínica ou escolar.',
      'As idades de referência seguem a ordem de aprendizagem da BNCC e da pesquisa sobre prontidão (letras, sons, contagem, memória). Cada criança tem o seu ritmo, e crianças autistas costumam ter perfis desiguais: ir bem em uma área e precisar de mais apoio em outra é comum.',
      'A margem (±) mostra a incerteza: com poucas respostas ela é grande. Leia as tendências ao longo de semanas, não de um dia.',
      'O jogo complementa terapeutas, escola e família. Não os substitui.',
      ...(adaptFor(p).shift > 0 ? ['Com o apoio ligado, o jogo começa cada habilidade um nível abaixo do esperado, para ganhar confiança. Por isso, leia o nível sempre junto com a tendência.'] : []),
    ],
  };
}

const pct = (x: number | null) => (x === null ? '–' : Math.round(x * 100) + '%');
const arrow = { up: '↑ melhorando', down: '↓ caiu', flat: '→ estável', na: '' };
const fdate = (t: number) => new Date(t).toLocaleDateString('pt-BR');

export function reportText(r: DevReport): string {
  const L: string[] = [];
  L.push(`RELATÓRIO DE DESENVOLVIMENTO — ${r.name}`, `Gerado em ${fdate(r.generatedAt)} · Idade: ${r.ageKnown ? r.age.toFixed(1).replace('.', ',') + ' anos' : 'não informada (usando a faixa)'}`);
  if (r.conditions.length) L.push(`Informado pelos pais: ${r.conditions.join(', ')}${r.autism ? ' — ' + r.autism : ''}`);
  L.push(`Respostas registradas: ${r.totalAnswers}`, '');
  r.domains.forEach((d) => {
    L.push(`${d.icon} ${d.name.toUpperCase()} — ${STATUS_TEXT[d.status]} (acertos de primeira: ${pct(d.acc)}, ${d.n} respostas)`);
    d.skills.forEach((s) => {
      const m = s.n ? ` ±${Math.round(((s.hi - s.lo) / 2) * 100)}` : '';
      L.push(`  • ${s.skill.name}: nível ${s.lvl || '–'} de 5 (esperado ~${s.expected}) · ${pct(s.acc)}${m} · ${s.n} resp. ${arrow[s.trend]}${s.lowConfidence ? ' · poucos dados' : ''}`);
      if (s.lvl) L.push(`      treinando agora: ${s.skill.levels[s.lvl - 1]}`);
    });
    L.push('');
  });
  const x = r.routine;
  L.push('🏠 ROTINAS E AUTONOMIA', `  • Fases feitas: ${x.done} de ${x.available} para a idade · Estrelas: ${x.stars}/${x.maxStars}`, `  • Nível de ajuda: ${x.helpLevel} · Pedidos de ajuda por fase: ${x.avgHelps.toFixed(1)}`, `  • Tempo jogado: ${x.minutes} min · Dias seguidos: ${x.streak} · Dias ativos nos últimos 14: ${x.activeDays14}`, '');
  if (r.mood.total) L.push('💛 COMO SE SENTIA (registros)', `  feliz ${r.mood.feliz} · calmo ${r.mood.calmo} · cansado ${r.mood.cansado} · triste ${r.mood.triste} · bravo ${r.mood.bravo} · medo ${r.mood.medo}`, '');
  L.push('SUGESTÕES PARA A FAMÍLIA', ...r.recs.map((x) => '  • ' + x), '', 'COMO LER ESTE RELATÓRIO', ...r.notes.map((x) => '  • ' + x));
  return L.join('\n');
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const COLORS: Record<Status, string> = { nodata: '#94a3b8', above: '#16a34a', on: '#2563eb', building: '#d97706', support: '#dc2626' };

/** Página pronta para imprimir ou salvar como PDF */
export function reportHtml(r: DevReport, dev: string): string {
  const dom = r.domains.map((d) => `
    <section><h2>${d.icon} ${esc(d.name)} <span class="tag" style="background:${COLORS[d.status]}">${esc(STATUS_TEXT[d.status])}</span></h2>
    <p class="muted">Acertos de primeira: <b>${pct(d.acc)}</b> · ${d.n} respostas · BNCC: ${esc(d.bncc)}</p>
    <table><tr><th>Habilidade</th><th>Nível (1–5)</th><th>Esperado</th><th>Acertos</th><th>Tendência</th></tr>
    ${d.skills.map((s) => `<tr><td>${s.skill.icon} ${esc(s.skill.name)}<br><small>${s.lvl ? esc(s.skill.levels[s.lvl - 1]) : 'ainda não treinou'}</small></td>
      <td><div class="bar"><i style="width:${(s.lvl / 5) * 100}%;background:${COLORS[s.status]}"></i></div>${s.lvl || '–'}</td><td>~${s.expected}</td>
      <td>${pct(s.acc)}${s.n ? ' ±' + Math.round(((s.hi - s.lo) / 2) * 100) : ''}<br><small>${s.n} resp.${s.lowConfidence ? ' · poucos dados' : ''}</small></td><td>${arrow[s.trend] || '–'}</td></tr>`).join('')}
    </table></section>`).join('');
  const x = r.routine;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Relatório — ${esc(r.name)}</title><style>
  body{font:14px/1.45 system-ui,sans-serif;color:#1e293b;max-width:820px;margin:24px auto;padding:0 16px}
  h1{margin:0 0 4px}h2{font-size:17px;margin:20px 0 4px}.muted{color:#64748b;margin:2px 0 8px}
  table{width:100%;border-collapse:collapse}td,th{border-bottom:1px solid #e2e8f0;padding:6px;text-align:left;vertical-align:top}th{font-size:12px;color:#64748b}
  .tag{color:#fff;border-radius:99px;padding:2px 10px;font-size:12px;font-weight:600;margin-left:6px}
  .bar{background:#e2e8f0;border-radius:4px;height:8px;width:90px}.bar i{display:block;height:8px;border-radius:4px}
  .box{background:#f1f5f9;border-radius:8px;padding:10px 14px;margin:10px 0}footer{margin-top:24px;color:#64748b;font-size:12px}
  @media print{body{margin:0}section{break-inside:avoid}}</style></head><body>
  <h1>Relatório de desenvolvimento — ${esc(r.name)}</h1>
  <p class="muted">Gerado em ${fdate(r.generatedAt)} · Idade: ${r.ageKnown ? r.age.toFixed(1).replace('.', ',') + ' anos' : 'não informada'} · ${r.totalAnswers} respostas registradas</p>
  ${r.conditions.length ? `<p class="box">Informado pelos pais: <b>${esc(r.conditions.join(', '))}</b>${r.autism ? ' — ' + esc(r.autism) : ''}</p>` : ''}
  ${dom}
  <section><h2>🏠 Rotinas e autonomia</h2><div class="box">Fases feitas: <b>${x.done}/${x.available}</b> · Estrelas: <b>${x.stars}/${x.maxStars}</b> · Nível de ajuda: <b>${esc(x.helpLevel)}</b> · Pedidos de ajuda por fase: <b>${x.avgHelps.toFixed(1)}</b><br>
  Tempo jogado: <b>${x.minutes} min</b> · Dias seguidos: <b>${x.streak}</b> · Dias ativos (14 dias): <b>${x.activeDays14}</b></div></section>
  <section><h2>Sugestões para a família</h2><ul>${r.recs.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></section>
  <section><h2>Como ler este relatório</h2><ul>${r.notes.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></section>
  <footer>Minha Rotina · Desenvolvido por ${esc(dev)}</footer></body></html>`;
}

/** Todas as respostas (para planilha ou terapeuta) */
export function eventsCsv(c: ChildRec): string {
  const head = 'data_hora,habilidade,nivel,acertou_de_primeira,tentativas,segundos';
  const rows = c.profile.events.map((e) => [new Date(e.t).toISOString(), e.s, e.l, e.ok, e.k, (e.ms / 1000).toFixed(1)].join(','));
  return [head, ...rows].join('\n');
}
