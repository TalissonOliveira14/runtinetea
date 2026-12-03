import { HearDirective } from '../../core/hear.directive';
import { Component, inject, signal } from '@angular/core';
import { GameEngineService, CharacterType } from '../../core/game-engine';
import { RoutineService } from '../../core/routine.service';
import { ChildRec, ProgressService } from '../../core/progress.service';
import { PlanService } from '../../core/plan.service';
import { ParentComponent } from '../parent/parent';
import { InclusionComponent } from '../inclusion/inclusion';

@Component({
  selector: 'app-start',
  standalone: true,
  imports: [HearDirective, ParentComponent, InclusionComponent],
  templateUrl: './start.html',
  styleUrl: './start.scss'
})
export class StartScreenComponent {
  private engine = inject(GameEngineService);
  private routine = inject(RoutineService);
  readonly progress = inject(ProgressService);
  private planSvc = inject(PlanService);

  /** 'pick' = escolher quem vai jogar; 'new' = cadastrar uma criança */
  view = signal<'pick' | 'new'>(this.progress.children().length ? 'pick' : 'new');
  parentOpen = signal(false);
  inclOpen = signal(false);
  limitMsg = signal('');

  name = signal('');
  avatar = signal<CharacterType>(this.progress.profile().avatar);
  pets: { type: CharacterType; icon: string; label: string }[] = [
    { type: 'cachorro', icon: '🐶', label: 'Cão' },
    { type: 'gato', icon: '🐱', label: 'Gato' },
    { type: 'coelho', icon: '🐰', label: 'Coelho' },
    { type: 'panda', icon: '🐼', label: 'Panda' },
  ];

  choose(type: CharacterType): void {
    this.avatar.set(type);
    this.engine.selectCharacter(type);
  }

  petOn(type: CharacterType): boolean {
    return (this.engine.activePets() as CharacterType[]).includes(type);
  }

  togglePet(type: CharacterType): void {
    this.engine.selectCharacter(type);
  }

  stars(c: ChildRec): number {
    return this.progress.childStars(c);
  }

  /** Toque numa criança: ela passa a jogar com o próprio progresso */
  playAs(c: ChildRec): void {
    this.progress.switchChild(c.id);
    this.engine.applyProfile();
    this.engine.begin();
  }

  newChild(): void {
    if (!this.planSvc.canAddChild(this.progress.children().length)) {
      this.limitMsg.set('O plano gratuito chegou no limite de crianças. Peça ajuda a um adulto.');
      return;
    }
    this.limitMsg.set('');
    this.name.set('');
    this.view.set('new');
  }

  canStart(): boolean {
    return this.name().trim().length > 0;
  }

  start(): void {
    if (!this.canStart()) return;
    // cada criança tem o próprio progresso
    this.progress.addChild(this.name(), this.avatar() as 'menino' | 'menina', [...this.engine.activePets()]);
    this.routine.setName(this.name());
    this.engine.begin(); // libera o som e a voz e abre o mapa de fases
  }
}