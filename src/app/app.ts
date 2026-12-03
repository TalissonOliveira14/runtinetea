import { Component, effect, inject, signal } from '@angular/core';
import { CloudService } from './core/cloud.service';
import { AdminComponent } from './components/admin/admin';
import { GameCanvasComponent } from './components/game-canvas/game-canvas';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [GameCanvasComponent, AdminComponent],
  template: `
    <app-game-canvas></app-game-canvas>
    @if (adminOpen()) {
      <app-admin (closed)="closeAdmin()" />
    }
  `,
  styleUrl: './app.scss'
})
export class AppComponent {
  title = 'runtinetea';
  /** o desenvolvedor abre o painel direto pelo endereço /#admin (só funciona de verdade para quem está na tabela `admins`) */
  adminOpen = signal(location.hash === '#admin');

  private cloud = inject(CloudService);

  constructor() {
    // o desenvolvedor entra com o Google e o painel abre sozinho (uma vez por sessão)
    effect(() => {
      if (this.cloud.isAdmin() && !sessionStorage.getItem('runtinetea.adminAuto')) {
        sessionStorage.setItem('runtinetea.adminAuto', '1');
        this.adminOpen.set(true);
      }
    });
    window.addEventListener('hashchange', () => this.adminOpen.set(location.hash === '#admin'));
  }

  closeAdmin(): void {
    this.adminOpen.set(false);
    if (location.hash === '#admin') history.replaceState(null, '', location.pathname + location.search);
  }
}
