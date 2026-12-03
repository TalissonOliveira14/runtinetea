import { Injectable, inject, signal } from '@angular/core';
import { createClient } from '@supabase/supabase-js';
import { CLOUD } from './cloud-config';
import { CloudBlob, ProgressService } from './progress.service';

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
@Injectable({ providedIn: 'root' })
export class CloudService {
  private progress = inject(ProgressService);

  readonly enabled = !!(CLOUD.url && CLOUD.anonKey);
  readonly user = signal<CloudUser | null>(null);
  readonly status = signal<'off' | 'idle' | 'syncing' | 'ok' | 'error'>(this.enabled ? 'idle' : 'off');
  readonly message = signal('');
  readonly lastSync = signal(0);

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
    void this.sb.auth.getSession().then(({ data }) => this.setUser(data.session?.user ?? null));
    this.sb.auth.onAuthStateChange((_e, session) => this.setUser(session?.user ?? null));
    this.progress.onSaved = (blob) => this.schedulePush(blob);
  }

  /** o cliente do Supabase (para as salas online) */
  get client(): SbLite | undefined {
    return this.sb;
  }

  private setUser(u: SbUser | null): void {
    const before = this.user()?.id;
    this.user.set(u ? { id: u.id, email: u.email ?? '', name: u.user_metadata?.full_name ?? u.user_metadata?.name ?? u.email ?? 'Responsável' } : null);
    if (u && u.id !== before) void this.sync();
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
    this.user.set(null);
    this.status.set(this.enabled ? 'idle' : 'off');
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
      if (cloud && cloud.savedAt > this.progress.savedAt) {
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
    this.status.set('ok');
    this.lastSync.set(Date.now());
  }

  /** Apaga da nuvem os dados desta família (direito de exclusão, LGPD) */
  async deleteCloudData(): Promise<boolean> {
    const u = this.user();
    if (!this.sb || !u) return false;
    const { error } = await this.sb.from('family_data').delete().eq('user_id', u.id);
    return !error;
  }
}
