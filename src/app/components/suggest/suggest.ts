import { Component, inject, signal } from '@angular/core';
import { APP_CONFIG } from '../../core/app-config';
import { CloudService } from '../../core/cloud.service';
import { HumanService } from '../../core/human.service';
import { HumanCheckComponent } from '../human/human';

const OUTBOX = 'runtinetea.outbox';

/** Sugestões e melhorias dos pais. Vai para o painel do desenvolvedor (nuvem); sem nuvem, fica guardada e pode ir por e-mail. */
@Component({
  selector: 'app-suggest',
  standalone: true,
  imports: [HumanCheckComponent],
  template: `
    <p class="lead">Ajude a melhorar o jogo! Conte uma ideia, um problema ou um elogio. Quem lê é o desenvolvedor, <b>{{ cfg.developer }}</b>.</p>
    <div class="kinds">
      @for (k of kinds; track k.id) {
        <button type="button" [class.on]="kind() === k.id" (click)="kind.set(k.id)">{{ k.icon }} {{ k.label }}</button>
      }
    </div>
    <textarea rows="5" maxlength="1000" placeholder="Escreva aqui (sem dados da criança, por favor)" [value]="text()" (input)="text.set($any($event.target).value)"></textarea>
    <small>{{ text().length }}/1000</small>
    @if (cloud.user()) { <app-human /> }
    @if (msg()) { <p class="err">{{ msg() }}</p> }
    @if (ok()) { <p class="okmsg">{{ ok() }}</p> }
    <button class="go" type="button" [disabled]="busy()" (click)="send()">📨 Enviar</button>
    @if (!cloud.user()) {
      <p class="hintsm">{{ cloud.enabled ? 'Entre com o Google (aba Nuvem e sala) para enviar direto.' : 'A nuvem está desligada: dá para mandar por e-mail.' }}</p>
      <button class="link" type="button" (click)="mail()">✉️ Enviar por e-mail</button>
    }
  `,
  styles: [`
    :host { display: block; }
    .kinds { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0; }
    .kinds button { border: 2px solid #c7d2fe; background: #fff; border-radius: 999px; padding: 6px 12px; cursor: pointer; font-weight: 600; color: #3730a3; }
    .kinds button.on { background: #4f46e5; color: #fff; border-color: #4f46e5; }
    textarea { width: 100%; box-sizing: border-box; border: 2px solid #c7d2fe; border-radius: 12px; padding: 10px; font: inherit; resize: vertical; }
    .go { margin-top: 8px; width: 100%; min-height: 46px; border: 0; border-radius: 12px; background: #16a34a; color: #fff; font-weight: 700; font-size: 1rem; cursor: pointer; }
    .go:disabled { opacity: 0.6; }
    .err { color: #b91c1c; } .okmsg { color: #15803d; font-weight: 600; } .hintsm { color: #64748b; font-size: 0.85rem; }
    .link { background: none; border: 0; color: #4f46e5; text-decoration: underline; cursor: pointer; }
  `],
})
export class SuggestComponent {
  readonly cfg = APP_CONFIG;
  readonly cloud = inject(CloudService);
  private human = inject(HumanService);
  readonly kinds = [
    { id: 'sugestao', icon: '💡', label: 'Sugestão' }, { id: 'melhoria', icon: '✨', label: 'Melhoria' },
    { id: 'problema', icon: '🐞', label: 'Problema' }, { id: 'elogio', icon: '💛', label: 'Elogio' },
  ];
  kind = signal('sugestao');
  text = signal('');
  msg = signal('');
  ok = signal('');
  busy = signal(false);

  async send(): Promise<void> {
    this.msg.set('');
    this.ok.set('');
    const t = this.text().trim();
    if (t.length < 5) {
      this.msg.set('Escreva um pouco mais.');
      return;
    }
    if (!this.cloud.user()) {
      this.keepLocal(t);
      this.msg.set('Você não está com o Google conectado. Guardei a sua mensagem neste aparelho; dá para enviar por e-mail.');
      return;
    }
    if (!this.human.ok()) {
      this.msg.set('Confirme primeiro que você não é um robô.');
      return;
    }
    this.busy.set(true);
    const err = await this.cloud.sendSuggestion(this.kind(), t, this.human.token());
    this.busy.set(false);
    this.human.clear();
    if (err) this.msg.set(err);
    else {
      this.ok.set('Obrigado! Recebi a sua mensagem. 💛');
      this.text.set('');
    }
  }

  private keepLocal(t: string): void {
    try {
      const l = JSON.parse(localStorage.getItem(OUTBOX) ?? '[]');
      l.push({ t: Date.now(), kind: this.kind(), text: t });
      localStorage.setItem(OUTBOX, JSON.stringify(l.slice(-20)));
    } catch {
      /* ignora */
    }
  }

  mail(): void {
    const body = encodeURIComponent(`[${this.kind()}] ${this.text()}`);
    location.href = `mailto:${APP_CONFIG.supportEmail}?subject=${encodeURIComponent('Sugestão para ' + APP_CONFIG.appName)}&body=${body}`;
  }
}
