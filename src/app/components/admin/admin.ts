import { DatePipe } from '@angular/common';
import { Component, EventEmitter, OnInit, Output, computed, inject, signal } from '@angular/core';
import { APP_CONFIG } from '../../core/app-config';
import { CloudService } from '../../core/cloud.service';
import { HumanService } from '../../core/human.service';
import { HumanCheckComponent } from '../human/human';

type Tab = 'resumo' | 'cadastros' | 'pro' | 'sugestoes';
const KIND: Record<string, string> = { sugestao: '💡 Sugestão', melhoria: '✨ Melhoria', problema: '🐞 Problema', elogio: '💛 Elogio' };
const BAND: Record<string, string> = { peq: '3 a 5 anos', med: '6 a 9 anos', gra: '10 anos ou mais', '?': 'sem idade' };
const COND: Record<string, string> = {
  tea: 'Autismo (TEA)', tdah: 'TDAH', down: 'Síndrome de Down', linguagem: 'Fala/linguagem', dI: 'Deficiência intelectual',
  visual: 'Visual', auditiva: 'Auditiva', dislexia: 'Dislexia', outra: 'Outra',
};

/**
 * Painel do desenvolvedor. Só abre para quem está na tabela `admins` do Supabase; e mesmo que alguém
 * tente abrir à força, o servidor (RLS) recusa os dados. Mostra cadastros, pedidos do plano Premium,
 * sugestões e números somados (sem nomes de crianças).
 */
@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [DatePipe, HumanCheckComponent],
  template: `
    <div class="wrap" role="dialog" aria-label="Painel do desenvolvedor">
      <div class="card">
        <header>
          <h2>🛠️ Painel do desenvolvedor</h2>
          <button class="x" (click)="closed.emit()" aria-label="Fechar">✖</button>
        </header>

        @if (!cloud.enabled) {
          <p class="lead">A nuvem está desligada. Preencha <code>src/app/core/cloud-config.ts</code> (veja <code>docs/ATUALIZACAO.md</code>).</p>
        } @else if (!cloud.user()) {
          <p class="lead">Entre com a sua conta Google de desenvolvedor.</p>
          <app-human />
          <button class="go" [disabled]="!human.ok()" (click)="cloud.loginGoogle()">Entrar com Google</button>
        } @else if (state() === 'checking') {
          <p class="lead">Conferindo a permissão…</p>
        } @else if (state() === 'denied') {
          <p class="lead">Esta conta ({{ cloud.user()!.email }}) não é de administrador. No Supabase (SQL Editor) rode o comando que está em <code>supabase/schema.sql</code>, na seção “admins”, com o seu e-mail.</p>
          <button class="link" (click)="cloud.logout()">Sair desta conta</button>
        } @else {
          <nav class="tabs">
            <button [class.on]="tab() === 'resumo'" (click)="open('resumo')">📊 Resumo</button>
            <button [class.on]="tab() === 'cadastros'" (click)="open('cadastros')">👥 Cadastros</button>
            <button [class.on]="tab() === 'pro'" (click)="open('pro')">⭐ Plano Premium @if (proNew() > 0) { <i>{{ proNew() }}</i> }</button>
            <button [class.on]="tab() === 'sugestoes'" (click)="open('sugestoes')">💡 Sugestões @if (sugNew() > 0) { <i>{{ sugNew() }}</i> }</button>
          </nav>
          @if (err()) { <p class="err">{{ err() }}</p> }
          @if (loading()) { <p class="lead">Carregando…</p> }

          @switch (tab()) {
            @case ('resumo') {
              @if (ov(); as o) {
                <div class="kpis">
                  <div><b>{{ o.parents }}</b><span>pais cadastrados</span></div>
                  <div><b>{{ o.parents_7d }}</b><span>novos em 7 dias</span></div>
                  <div><b>{{ o.active_7d }}</b><span>ativos em 7 dias</span></div>
                  <div><b>{{ o.children }}</b><span>crianças</span></div>
                  <div><b>{{ o.pro_requests }}</b><span>querem o Premium</span></div>
                  <div><b>{{ o.premium_active }}</b><span>Premium ativos</span></div>
                  <div><b>{{ o.suggestions_new }}</b><span>sugestões novas</span></div>
                  <div><b>{{ o.answers }}</b><span>respostas nos desafios</span></div>
                </div>
                <h3>Cadastros nos últimos 30 dias</h3>
                <div class="spark">
                  @for (d of o.signups_by_day; track d.d) { <i [style.height.%]="(d.n / maxDay()) * 100" [attr.title]="d.d + ': ' + d.n"></i> }
                  @if (!o.signups_by_day.length) { <small>Sem cadastros ainda.</small> }
                </div>
                <div class="cols">
                  <div><h3>Idades</h3>@for (r of rows(o.by_age); track r[0]) { <div class="rw"><span>{{ r[0] === '?' ? 'sem idade' : r[0] + ' anos' }}</span><b>{{ r[1] }}</b></div> }</div>
                  <div><h3>Faixas</h3>@for (r of rows(o.by_band); track r[0]) { <div class="rw"><span>{{ band(r[0]) }}</span><b>{{ r[1] }}</b></div> }</div>
                  <div><h3>Condições informadas</h3>@for (r of rows(o.by_condition); track r[0]) { <div class="rw"><span>{{ cond(r[0]) }}</span><b>{{ r[1] }}</b></div> }
                    @if (!rows(o.by_condition).length) { <small>Nenhuma.</small> }</div>
                  <div><h3>Nível do autismo</h3>@for (r of rows(o.by_autism_level); track r[0]) { <div class="rw"><span>{{ r[0] === '0' ? 'não informado' : 'Nível ' + r[0] }}</span><b>{{ r[1] }}</b></div> }
                    @if (!rows(o.by_autism_level).length) { <small>Nenhum.</small> }</div>
                </div>
                <small class="priv">Por privacidade (LGPD), aqui só aparecem números somados. Nomes e dados das crianças ficam só com os pais.</small>
              }
            }
            @case ('cadastros') {
              <div class="tools">
                <input type="search" placeholder="Buscar nome ou e-mail" [value]="q()" (input)="q.set($any($event.target).value)" />
                <button (click)="csv()">⬇️ Exportar CSV</button>
              </div>
              <div class="scroll">
                <table>
                  <tr><th>Nome</th><th>E-mail</th><th>Cadastro</th><th>Crianças</th><th>Plano</th><th></th></tr>
                  @for (p of filtered(); track p.user_id) {
                    <tr>
                      <td>{{ p.name || '—' }}</td><td>{{ p.email }}</td><td>{{ p.created_at | date: 'dd/MM/yy' }}</td><td>{{ p.children }}</td>
                      <td><span class="pill" [class.pro]="p.plan === 'premium'">{{ p.plan === 'premium' ? 'Premium' : 'Grátis' }}</span>@if (p.pro_status === 'comprovante') { <span class="pill ask">💸 comprovante enviado</span> } @else if (p.pro_status === 'novo' || p.pro_status === 'contatado') { <span class="pill ask">pediu Premium</span> }@if (p.blocked) { <span class="pill">🚫 bloqueada</span> }</td>
                      <td><button class="mini" (click)="setPlan(p, p.plan === 'premium' ? 'free' : 'premium')">{{ p.plan === 'premium' ? 'Tirar Premium' : 'Dar Premium' }}</button>
                        <button class="mini" [class.bad]="!p.blocked" (click)="block(p)">{{ p.blocked ? 'Liberar' : 'Bloquear' }}</button></td>
                    </tr>
                  }
                </table>
              </div>
              <small>{{ filtered().length }} de {{ parents().length }} cadastros.</small>
            }
            @case ('pro') {
              <p class="lead">Famílias que pediram o Premium. Quando chegar o comprovante no WhatsApp, confira o Pix e toque em “Ativar Premium”.</p>
              @for (r of requests(); track r.user_id) {
                <div class="item">
                  <div><b>{{ r.name || r.email }}</b><br /><small>{{ r.email }} · {{ r.requested_at | date: 'dd/MM/yy HH:mm' }}</small>@if (r.note) { <p>“{{ r.note }}”</p> }</div>
                  <div class="acts">
                    <span class="pill" [class.ask]="r.status === 'comprovante'">{{ r.status === 'comprovante' ? '💸 comprovante enviado' : r.status }}</span>
                    <button class="mini" (click)="reqStatus(r, 'contatado')">Contatado</button>
                    <button class="mini ok" (click)="grant(r)">Ativar Premium</button>
                    <button class="mini bad" (click)="reqStatus(r, 'recusado')">Recusar</button>
                  </div>
                </div>
              }
              @if (!requests().length && !loading()) { <p class="lead">Ainda ninguém pediu.</p> }
            }
            @case ('sugestoes') {
              @for (s of sugs(); track s.id) {
                <div class="item" [class.new]="s.status === 'novo'">
                  <div><b>{{ kind(s.kind) }}</b> · <small>{{ s.name || s.email }} · {{ s.created_at | date: 'dd/MM/yy HH:mm' }}</small><p class="msg">{{ s.message }}</p></div>
                  <div class="acts">
                    <span class="pill">{{ s.status }}</span>
                    <button class="mini" (click)="sugStatus(s, 'lida')">Lida</button>
                    <button class="mini" (click)="sugStatus(s, 'em_andamento')">Fazendo</button>
                    <button class="mini ok" (click)="sugStatus(s, 'feita')">Feita</button>
                    <button class="mini bad" (click)="sugStatus(s, 'descartada')">Descartar</button>
                  </div>
                </div>
              }
              @if (!sugs().length && !loading()) { <p class="lead">Nenhuma sugestão ainda.</p> }
            }
          }
        }
        <footer>Desenvolvido por {{ cfg.developer }}</footer>
      </div>
    </div>
  `,
  styles: [`
    .wrap { position: fixed; inset: 0; background: rgba(15, 23, 42, 0.6); z-index: 100; display: flex; align-items: center; justify-content: center; padding: 12px; }
    .card { background: #fff; border-radius: 18px; width: min(880px, 100%); max-height: 92vh; overflow: auto; padding: 16px 18px; color: #1e293b; font-family: system-ui, sans-serif; }
    header { display: flex; justify-content: space-between; align-items: center; } h2 { margin: 0; font-size: 1.25rem; } h3 { margin: 14px 0 6px; font-size: 1rem; }
    .x { border: 0; background: #f1f5f9; border-radius: 10px; width: 38px; height: 38px; cursor: pointer; }
    .tabs { display: flex; gap: 6px; flex-wrap: wrap; margin: 10px 0; }
    .tabs button { border: 2px solid #c7d2fe; background: #fff; border-radius: 999px; padding: 6px 12px; cursor: pointer; font-weight: 600; color: #3730a3; }
    .tabs button.on { background: #4f46e5; color: #fff; border-color: #4f46e5; } .tabs i { background: #ef4444; color: #fff; border-radius: 99px; padding: 0 6px; font-style: normal; font-size: 0.75rem; margin-left: 4px; }
    .lead { color: #475569; } .err { color: #b91c1c; font-weight: 600; } code { background: #f1f5f9; padding: 1px 5px; border-radius: 4px; }
    .go { width: 100%; min-height: 46px; border: 0; border-radius: 12px; background: #4f46e5; color: #fff; font-weight: 700; cursor: pointer; } .go:disabled { opacity: 0.5; }
    .link { background: none; border: 0; color: #4f46e5; text-decoration: underline; cursor: pointer; }
    .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 8px; }
    .kpis div { background: #eef2ff; border-radius: 12px; padding: 10px; text-align: center; } .kpis b { display: block; font-size: 1.6rem; color: #3730a3; } .kpis span { font-size: 0.8rem; color: #475569; }
    .spark { display: flex; align-items: flex-end; gap: 3px; height: 70px; background: #f8fafc; border-radius: 10px; padding: 6px; }
    .spark i { flex: 1; min-height: 3px; background: #4f46e5; border-radius: 3px 3px 0 0; }
    .cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; } .rw { display: flex; justify-content: space-between; border-bottom: 1px solid #e2e8f0; padding: 3px 0; }
    .priv { display: block; margin-top: 12px; color: #64748b; }
    .tools { display: flex; gap: 8px; margin-bottom: 8px; } .tools input { flex: 1; border: 2px solid #c7d2fe; border-radius: 10px; padding: 8px; } .tools button, .mini { border: 2px solid #c7d2fe; background: #fff; border-radius: 10px; padding: 6px 10px; cursor: pointer; font-weight: 600; }
    .mini.ok { border-color: #16a34a; color: #15803d; } .mini.bad { border-color: #ef4444; color: #b91c1c; }
    .scroll { overflow-x: auto; } table { width: 100%; border-collapse: collapse; font-size: 0.9rem; } th, td { text-align: left; padding: 6px; border-bottom: 1px solid #e2e8f0; } th { color: #64748b; font-size: 0.8rem; }
    .pill { background: #e2e8f0; border-radius: 99px; padding: 2px 8px; font-size: 0.75rem; font-weight: 700; margin-right: 4px; } .pill.pro { background: #fde68a; color: #92400e; } .pill.ask { background: #fecaca; color: #991b1b; }
    .item { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; border: 1px solid #e2e8f0; border-radius: 12px; padding: 10px; margin: 8px 0; } .item.new { border-color: #4f46e5; background: #f5f3ff; }
    .item p { margin: 6px 0 0; } .msg { white-space: pre-wrap; } .acts { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
    footer { margin-top: 14px; text-align: center; color: #94a3b8; font-size: 0.8rem; }
  `],
})
export class AdminComponent implements OnInit {
  readonly cloud = inject(CloudService);
  readonly human = inject(HumanService);
  readonly cfg = APP_CONFIG;
  @Output() closed = new EventEmitter<void>();

  state = signal<'checking' | 'denied' | 'ok'>('checking');
  tab = signal<Tab>('resumo');
  loading = signal(false);
  err = signal('');
  ov = signal<any>(null);
  parents = signal<any[]>([]);
  requests = signal<any[]>([]);
  sugs = signal<any[]>([]);
  q = signal('');

  readonly filtered = computed(() => {
    const t = this.q().trim().toLowerCase();
    return this.parents().filter((p) => !t || `${p.name ?? ''} ${p.email ?? ''}`.toLowerCase().includes(t));
  });
  readonly proNew = computed(() => this.requests().filter((r) => r.status === 'novo').length || (this.ov()?.pro_requests ?? 0));
  readonly sugNew = computed(() => this.sugs().filter((s) => s.status === 'novo').length || (this.ov()?.suggestions_new ?? 0));
  readonly maxDay = computed(() => Math.max(1, ...((this.ov()?.signups_by_day ?? []) as { n: number }[]).map((d) => d.n)));

  kind = (k: string) => KIND[k] ?? k;
  band = (k: string) => BAND[k] ?? k;
  cond = (k: string) => COND[k] ?? k;
  rows = (o: Record<string, number> | null): [string, number][] => Object.entries(o ?? {}).sort((a, b) => (a[0] > b[0] ? 1 : -1));

  async ngOnInit(): Promise<void> {
    if (this.cloud.user()) await this.check();
  }

  /** o login do Google volta para a página: confere de novo quando a conta chegar */
  private async check(): Promise<void> {
    this.state.set('checking');
    const ok = await this.cloud.checkAdmin().catch(() => false);
    this.state.set(ok ? 'ok' : 'denied');
    if (ok) await this.open('resumo');
  }

  constructor() {
    queueMicrotask(() => {
      const t = window.setInterval(() => {
        if (this.cloud.user() && this.state() === 'checking' && !this.loading()) {
          window.clearInterval(t);
          void this.check();
        }
      }, 700);
      window.setTimeout(() => window.clearInterval(t), 20000);
    });
  }

  async open(t: Tab): Promise<void> {
    this.tab.set(t);
    this.err.set('');
    this.loading.set(true);
    try {
      if (t === 'resumo') this.ov.set(await this.cloud.adminOverview());
      if (t === 'cadastros') this.parents.set(await this.cloud.adminParents());
      if (t === 'pro') this.requests.set(await this.cloud.adminList('plan_requests'));
      if (t === 'sugestoes') this.sugs.set(await this.cloud.adminList('suggestions'));
    } catch (e) {
      this.err.set('Não consegui carregar: ' + (e as Error).message + ' (rodou o supabase/schema.sql?)');
    } finally {
      this.loading.set(false);
    }
  }

  async setPlan(p: any, plan: 'free' | 'premium'): Promise<void> {
    if (await this.cloud.adminSetPlan(p.user_id, plan)) await this.open('cadastros');
    else this.err.set('Não consegui mudar o plano.');
  }
  async block(p: any): Promise<void> {
    if (await this.cloud.adminSetBlocked(p.user_id, !p.blocked)) await this.open('cadastros');
    else this.err.set('Não consegui mudar o bloqueio.');
  }
  async grant(r: any): Promise<void> {
    if (await this.cloud.adminSetPlan(r.user_id, 'premium')) await this.open('pro');
    else this.err.set('Não consegui ativar.');
  }
  async reqStatus(r: any, s: string): Promise<void> {
    if (await this.cloud.adminSetStatus('plan_requests', r.user_id, s)) await this.open('pro');
  }
  async sugStatus(x: any, s: string): Promise<void> {
    if (await this.cloud.adminSetStatus('suggestions', x.id, s)) await this.open('sugestoes');
  }

  csv(): void {
    const head = 'nome,email,cadastro,criancas,plano,bloqueada,pedido_premium,quer_novidades';
    const q = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = this.parents().map((p) => [q(p.name), q(p.email), p.created_at, p.children, p.plan, p.blocked, p.pro_status ?? '', p.wants_news].join(','));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + [head, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = 'cadastros-minha-rotina.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  }
}
