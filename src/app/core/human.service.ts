import { Injectable, computed, signal } from '@angular/core';

/**
 * Guarda o resultado da verificação "não sou robô". O token do Turnstile vale uma vez só
 * (e expira em poucos minutos); a verificação local vale por 5 minutos.
 */
@Injectable({ providedIn: 'root' })
export class HumanService {
  readonly token = signal('');
  private at = signal(0);
  /** a verificação está feita (e ainda vale)? */
  readonly ok = computed(() => !!this.token() && Date.now() - this.at() < 5 * 60 * 1000);

  set(token: string): void {
    this.token.set(token);
    this.at.set(token ? Date.now() : 0);
  }

  /** depois de usar (o token do servidor não pode ser reutilizado) */
  clear(): void {
    this.set('');
  }
}
