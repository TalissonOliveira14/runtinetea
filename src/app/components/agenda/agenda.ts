import { Component, EventEmitter, Output, inject } from '@angular/core';
import { ProgressService } from '../../core/progress.service';
import { RoutineService } from '../../core/routine.service';
import { GameEngineService } from '../../core/game-engine';
import { ROOMS, WORLDS, isUnlocked } from '../../scenes/catalog';
import { HearDirective } from '../../core/hear.directive';

/**
 * Minha agenda: um quadro visual da rotina (apoio visual). Mostra o que já foi feito,
 * o que é "agora" e o que vem "depois", e leva direto para a fase.
 */
@Component({
  selector: 'app-agenda',
  standalone: true,
  imports: [HearDirective],
  templateUrl: './agenda.html',
  styleUrl: './agenda.scss',
})
export class AgendaComponent {
  private progress = inject(ProgressService);
  readonly routine = inject(RoutineService);
  private engine = inject(GameEngineService);

  @Output() closed = new EventEmitter<void>();

  readonly worlds = WORLDS.map((w) => ({
    ...w,
    rooms: ROOMS.map((r, i) => ({ r, i })).filter((x) => x.r.world === w.id),
  }));

  done(id: string): boolean {
    return this.progress.stars(id) > 0;
  }

  unlocked(i: number): boolean {
    return isUnlocked(i, (id) => this.progress.stars(id));
  }

  /** índice da primeira fase liberada que ainda não foi feita */
  get nowIndex(): number {
    return ROOMS.findIndex((r, i) => this.unlocked(i) && !this.done(r.id));
  }

  get next(): number {
    const now = this.nowIndex;
    return ROOMS.findIndex((r, i) => i > now && this.unlocked(i) && !this.done(r.id));
  }

  play(i: number): void {
    if (!this.unlocked(i)) return;
    this.closed.emit();
    this.engine.startLevel(i);
  }

  close(): void {
    this.closed.emit();
  }

  ROOMS_NAME(i: number): string {
    return ROOMS[i].name;
  }

  ROOMS_ICON(i: number): string {
    return ROOMS[i].icon;
  }

  fam(t: string): string {
    return this.routine.t(t);
  }
}
