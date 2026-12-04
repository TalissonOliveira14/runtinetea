import { Injectable, inject, signal } from '@angular/core';
import { createClient } from '@supabase/supabase-js';
import { CLOUD } from './cloud-config';
import { CloudBlob, ProgressService, ageOf } from './progress.service';

/** Só o pedaço do Supabase que o jogo usa (mantém o código simples e fácil de trocar de serviço) */
export interface SbChannel {
  on(type: string, filter: Record<string, unknown>, cb: (payload: any) => void): SbChannel;
  subscribe(cb?: (status: string) => void): SbChannel;
  track(payload: Record<string, unknown>): Promise<unknown>;
  send(msg: { type: string; event: string; payload: Record<string, unknown> }): Promise<unknown>;
  presenceState(): Record<string, Record<string, unknown>[]>;
  unsubscribe(): Promise<unknown>;
}
interface SbUser {
  id: string;
  email?: string;
  user_metadata?: { full_name?: string; name?: string; avatar_url?: string };
}
interface SbLite {
  auth: {
    getSession(): Promise<{ data: { session: { user: SbUser } | null } }>;
    onAuthStateChange(cb: (event: string, session: { user: SbUser } | null) => void): unknown;
    signInWithOAuth(o: { provider: string; options?: { redirectTo?: string } }): Promise<{ error?: { message: string } | null }>;
    signOut(): Promise<unknown>;
  };
  from(table: string): any;
  rpc(fn: string, args?: Record<string, unknown>): Promise<{ data: any; error: { message: string } | null }>;
  functions: { invoke(name: string, opts: { body: unknown }): Promise<{ data: any; error: { message: string } | null }> };
  channel(name: string, opts?: Record<string, unknown>): SbChannel;
  removeChannel(ch: SbChannel): Promise<unknown>;
}

export interface CloudUser {
  id: string;
  email: string;
  name: string;
}

/**
 * Conta dos pais com o Google + cópia dos dados da família na nuvem (Supabase).
 * - Só os pais entram com a conta Google. A criança nunca tem login.
 * - Tudo é opcional: sem `cloud-config.ts` preenchido, o jogo segue só neste aparelho.
 * - Regra de cópia: vale o dado mais recente (compara o momento do último salvamento).
 */
const USER_KEY = 'runtinetea.cloudUser';

@Injectable({ providedIn: 'root' })
export class CloudService {
  private progress = inject(ProgressService);

  readonly enabled = !!(CLOUD.url && CLOUD.anonKey);
  readonly user = signal<CloudUser | null>(null);
  readonly status = signal<'off' | 'idle' | 'syncing' | 'ok' | 'error'>(this.enabled ? 'idle' : 'off');
  readonly message = signal('');
  readonly lastSync = signal(0);
  /** você (desenvolvedor) está na tabela `admins`? Só então o painel do desenvolvedor abre */
  readonly isAdmin = signal(false);
  /** a conta foi bloqueada pelo administrador */
  readonly blocked = signal(false);
  /** já conferimos a sessão com o servidor? (antes disso usamos a conta lembrada, para funcionar sem internet) */
  readonly checked = signal(false);

  private started = false;
  private sb?: SbLite;
  private timer?: number;
  private pulling = false;

  constructor() {
    if (!this.enabled) return;
    try {
      this.sb = createClient(CLOUD.url, CLOUD.anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) as unknown as SbLite;
    } catch (e) {
      this.status.set('error');
      this.message.set('Não consegui ligar na nuvem. Confira a URL e a chave em cloud-config.ts.');
      return;
    }
    // a sessão fica guardada (persistSession): fechar e abrir o jogo NÃO desconecta a conta.
    // Lembramos também quem era, para o jogo abrir direto mesmo sem internet.
    try {
      const c = localStorage.getItem(USER_KEY);
      if (c) this.user.set(JSON.parse(c) as CloudUser);
    } catch {
      /* ignora */
    }
    void this.sb.auth
      .getSession()
      .then(({ data }) => {
        if (data.session) this.setUser(data.session.user);
        else if (navigator.onLine) this.setUser(null);
        else this.checked.set(true);
      })
      .catch(() => this.checked.set(true));
    this.sb.auth.onAuthStateChange((event, session) => {
      if (session) this.setUser(session.user);
      else if (event === 'SIGNED_OUT') this.setUser(null);
    });
    this.progress.onSaved = (blob) => this.schedulePush(blob);
  }

  /** o cliente do Supabase (para as salas online) */
  get client(): SbLite | undefined {
    return this.sb;
  }

  private setUser(u: SbUser | null): void {
    const before = this.user()?.id;
    const cu: CloudUser | null = u ? { id: u.id, email: u.email ?? '', name: u.user_metadata?.full_name ?? u.user_metadata?.name ?? u.email ?? 'Responsável' } : null;
    this.user.set(cu);
    try {
      if (cu) localStorage.setItem(USER_KEY, JSON.stringify(cu));
      else localStorage.removeItem(USER_KEY);
    } catch {
      /* ignora */
    }
    this.checked.set(true);
    if (!u) {
      this.isAdmin.set(false);
      this.blocked.set(false);
    }
    if (u && (u.id !== before || !this.started)) {
      this.started = true;
      void this.sync();
      void this.afterLogin(u);
    }
  }

  /** Depois do login: registra/atualiza o cadastro dos pais, confere se é admin e traz o plano */
  private async afterLogin(u: SbUser): Promise<void> {
    if (!this.sb) return;
    try {
      await this.sb.from('parents').upsert({
        user_id: u.id, email: u.email ?? '', name: u.user_metadata?.full_name ?? u.user_metadata?.name ?? '',
        avatar_url: u.user_metadata?.avatar_url ?? null, last_seen_at: new Date().toISOString(),
      });
      const a = await this.sb.from('admins').select('user_id').eq('user_id', u.id).maybeSingle();
      this.isAdmin.set(!!a?.data);
      await this.refreshPlan();
    } catch {
      /* sem as tabelas da v2 o jogo segue normal (rode supabase/schema.sql) */
    }
  }

  /** Traz do servidor o plano (grátis ou Premium) e se a conta está bloqueada */
  async refreshPlan(): Promise<void> {
    const u = this.user();
    if (!this.sb || !u) return;
    const p = await this.sb.from('parents').select('plan,blocked').eq('user_id', u.id).maybeSingle();
    if (p?.data) {
      this.progress.setTier(p.data.plan === 'premium' ? 'premium' : 'free');
      this.blocked.set(!!p.data.blocked);
    }
  }

  async loginGoogle(): Promise<void> {
    if (!this.sb) return;
    this.message.set('');
    const { error } = await this.sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } });
    if (error) {
      this.status.set('error');
      this.message.set('Não deu para abrir o login do Google: ' + error.message);
    }
  }

  async logout(): Promise<void> {
    await this.sb?.auth.signOut();
    this.setUser(null);
    this.status.set(this.enabled ? 'idle' : 'off');
  }

  /**
   * Sair da conta com segurança: primeiro envia tudo para a nuvem; só então apaga a cópia deste aparelho
   * (o banco de dados é a cópia principal, o celular não fica com os dados). Se não conseguir enviar,
   * devolve 'unsynced' e NÃO apaga, a não ser com `force`.
   */
  async signOutSafe(force = false): Promise<'ok' | 'unsynced'> {
    window.clearTimeout(this.timer);
    if (this.user() && this.sb) {
      try {
        await this.push(this.progress.exportBlob());
      } catch {
        if (!force) return 'unsynced';
      }
    }
    await this.logout();
    try {
      Object.keys(localStorage)
        .filter((k) => k.startsWith('runtinetea'))
        .forEach((k) => localStorage.removeItem(k));
    } catch {
      /* ignora */
    }
    location.reload();
    return 'ok';
  }

  /** Traz da nuvem se for mais novo; se o aparelho for mais novo (ou a nuvem estiver vazia), envia */
  async sync(): Promise<void> {
    const u = this.user();
    if (!this.sb || !u) return;
    this.status.set('syncing');
    this.pulling = true;
    try {
      const { data, error } = await this.sb.from('family_data').select('data').eq('user_id', u.id).maybeSingle();
      if (error) throw error;
      const cloud = data?.data as CloudBlob | undefined;
      if (cloud && (cloud.children?.length || cloud.parent)) {
        this.progress.importBlob(cloud);
      } else if (this.progress.children().length) {
        await this.push(this.progress.exportBlob());
      }
      this.status.set('ok');
      this.lastSync.set(Date.now());
    } catch (e) {
      this.status.set('error');
      this.message.set('A cópia na nuvem falhou. O jogo continua salvando neste aparelho.');
    } finally {
      this.pulling = false;
    }
  }

  private schedulePush(blob: CloudBlob): void {
    if (!this.user() || this.pulling) return;
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.push(blob).catch(() => this.status.set('error')), 1800);
  }

  private async push(blob: CloudBlob): Promise<void> {
    const u = this.user();
    if (!this.sb || !u) return;
    const { error } = await this.sb.from('family_data').upsert({ user_id: u.id, data: blob, updated_at: new Date().toISOString() });
    if (error) throw error;
    await this.pushExtras(blob).catch(() => undefined);
    this.status.set('ok');
    this.lastSync.set(Date.now());
  }

  /** Resumo das crianças e consentimento dos pais (tabelas `children` e `parents`) */
  private async pushExtras(blob: CloudBlob): Promise<void> {
    const u = this.user();
    if (!this.sb || !u) return;
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const rows = blob.children
      .filter((c) => uuid.test(c.id))
      .map((c) => ({
        id: c.id, user_id: u.id, nickname: c.name, age_years: c.profile.ageAt ? Math.round(ageOf(c.profile) * 10) / 10 : null, age_band: c.profile.ageBand,
        avatar: c.profile.avatar, conditions: c.profile.conditions, autism_level: c.profile.autismLevel,
        stars: Object.values(c.profile.levels).reduce((a, l) => a + l.stars, 0), answers: c.profile.events.length, skills: c.profile.skills, updated_at: new Date().toISOString(),
      }));
    if (rows.length) await this.sb.from('children').upsert(rows);
    const keep = rows.map((r) => r.id);
    const del = this.sb.from('children').delete().eq('user_id', u.id);
    if (keep.length) await del.not('id', 'in', `(${keep.join(',')})`);
    else await del;
    if (blob.parent) {
      await this.sb.from('parents').upsert({
        user_id: u.id, wants_news: blob.parent.wantsNews, consent_at: new Date(blob.parent.consentAt).toISOString(), legal_version: blob.parent.legalVersion,
      });
    }
  }

  /** Apaga da nuvem os dados desta família (direito de exclusão, LGPD) */
  async deleteCloudData(): Promise<boolean> {
    const u = this.user();
    if (!this.sb || !u) return false;
    const { error } = await this.sb.from('family_data').delete().eq('user_id', u.id);
    await this.sb.from('children').delete().eq('user_id', u.id);
    await this.sb.from('plan_requests').delete().eq('user_id', u.id);
    await this.sb.from('parents').delete().eq('user_id', u.id);
    return !error;
  }

  // ------------------------------------------------------------------ sugestões e plano Premium
  /** Envia (com o captcha conferido no servidor, se a função `submit` estiver publicada). Devolve '' se deu certo. */
  private async submit(kind: 'suggestion' | 'pro', data: Record<string, unknown>, token: string): Promise<string> {
    const u = this.user();
    if (!this.sb || !u) return 'Entre com a conta Google primeiro.';
    if (CLOUD.turnstileSiteKey) {
      const { data: r, error } = await this.sb.functions.invoke('submit', { body: { kind, token, data } });
      if (error || r?.error) return r?.error ?? 'Não consegui enviar agora.';
      return '';
    }
    const base = { user_id: u.id, email: u.email, name: u.name };
    const { error } =
      kind === 'suggestion'
        ? await this.sb.from('suggestions').insert({ ...base, kind: data['kind'], message: data['message'] })
        : await this.sb.from('plan_requests').upsert({ ...base, plan: 'premium', note: data['note'] ?? '', status: 'novo', updated_at: new Date().toISOString() });
    return error ? 'Não consegui enviar agora. Tente mais tarde.' : '';
  }
  sendSuggestion(kind: string, message: string, token: string): Promise<string> {
    return this.submit('suggestion', { kind, message }, token);
  }
  requestPro(note: string, token: string): Promise<string> {
    return this.submit('pro', { note }, token);
  }
  /** Os pais avisam que já mandaram o comprovante (aparece destacado no painel do desenvolvedor) */
  async markPaid(): Promise<boolean> {
    const { error } = await this.sb!.rpc('plan_request_paid');
    return !error;
  }

  /** Envia o relatório em PDF para o e-mail da conta (função `send-report`, precisa da chave do Resend) */
  async emailReport(pdfBase64: string, childName: string): Promise<string> {
    if (!this.sb || !this.user()) return 'Entre com a conta Google primeiro.';
    const { data, error } = await this.sb.functions.invoke('send-report', { body: { pdf: pdfBase64, child: childName } });
    if (error || data?.error) return data?.error ?? 'O envio por e-mail ainda não está ligado (veja docs/ATUALIZACAO.md).';
    return '';
  }

  async cancelProRequest(): Promise<void> {
    const u = this.user();
    if (this.sb && u) await this.sb.from('plan_requests').delete().eq('user_id', u.id);
  }
  async myProRequest(): Promise<string> {
    const u = this.user();
    if (!this.sb || !u) return '';
    const { data } = await this.sb.from('plan_requests').select('status').eq('user_id', u.id).maybeSingle();
    return data?.status ?? '';
  }

  // ------------------------------------------------------------------ painel do desenvolvedor (RLS confere de verdade no servidor)
  async checkAdmin(): Promise<boolean> {
    const u = this.user();
    if (!this.sb || !u) return false;
    const a = await this.sb.from('admins').select('user_id').eq('user_id', u.id).maybeSingle();
    this.isAdmin.set(!!a?.data);
    return !!a?.data;
  }
  async adminOverview(): Promise<any> {
    const { data, error } = await this.sb!.rpc('admin_overview');
    if (error) throw new Error(error.message);
    return data;
  }
  async adminParents(): Promise<any[]> {
    const { data, error } = await this.sb!.rpc('admin_parents');
    if (error) throw new Error(error.message);
    return data ?? [];
  }
  async adminList(table: 'suggestions' | 'plan_requests'): Promise<any[]> {
    const col = table === 'suggestions' ? 'created_at' : 'requested_at';
    const { data, error } = await this.sb!.from(table).select('*').order(col, { ascending: false }).limit(500);
    if (error) throw new Error(error.message);
    return data ?? [];
  }
  async adminSetStatus(table: 'suggestions' | 'plan_requests', key: string | number, status: string, note?: string): Promise<boolean> {
    const col = table === 'suggestions' ? 'id' : 'user_id';
    const patch: Record<string, unknown> = { status };
    if (note !== undefined) patch['admin_note'] = note;
    if (table === 'plan_requests') patch['updated_at'] = new Date().toISOString();
    const { error } = await this.sb!.from(table).update(patch).eq(col, key);
    return !error;
  }
  async adminSetBlocked(userId: string, blocked: boolean): Promise<boolean> {
    const { error } = await this.sb!.from('parents').update({ blocked }).eq('user_id', userId);
    return !error;
  }
  async adminSetPlan(userId: string, plan: 'free' | 'premium'): Promise<boolean> {
    const { error } = await this.sb!.from('parents').update({ plan }).eq('user_id', userId);
    if (!error && plan === 'premium') await this.sb!.from('plan_requests').update({ status: 'ativo', updated_at: new Date().toISOString() }).eq('user_id', userId);
    return !error;
  }
}
