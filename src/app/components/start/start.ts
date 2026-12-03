import { HearDirective } from '../../core/hear.directive';
import { Component, computed, inject, signal } from '@angular/core';
import { GameEngineService, CharacterType } from '../../core/game-engine';
import { RoutineService } from '../../core/routine.service';
import { ChildRec, ProgressService } from '../../core/progress.service';
import { PlanService } from '../../core/plan.service';
import { APP_CONFIG } from '../../core/app-config';
import { CloudService } from '../../core/cloud.service';
import { HumanService } from '../../core/human.service';
import { HumanCheckComponent } from '../human/human';
import { AdminComponent } from '../admin/admin';
import { ParentComponent } from '../parent/parent';
import { InclusionComponent } from '../inclusion/inclusion';

@Component({
  selector: 'app-start',
  standalone: true,
  imports: [HearDirective, ParentComponent, InclusionComponent, HumanCheckComponent, AdminComponent],
  templateUrl: './start.html',
  styleUrl: './start.scss'
})
export class StartScreenComponent {
  private engine = inject(GameEngineService);
  private routine = inject(RoutineService);
  readonly progress = inject(ProgressService);
  readonly cloud = inject(CloudService);
  readonly human = inject(HumanService);
  adminOpen = signal(false);
  outMsg = signal('');
  /** a criança só joga depois que os pais criaram a conta (e, com a nuvem ligada, entraram com o Google) */
  readonly needParent = computed(() => APP_CONFIG.requireParent && !(this.progress.parent() && (!this.cloud.enabled || !!this.cloud.user())));
  /** sair da conta (envia tudo para a nuvem antes de apagar a cópia do aparelho) */
  async signOut(force = false): Promise<void> {
    this.outMsg.set('');
    if (!this.cloud.user()) {
      this.progress.removeParent();
      return;
    }
    const r = await this.cloud.signOutSafe(force);
    if (r === 'unsynced') this.outMsg.set('Não consegui salvar na nuvem agora (sem internet?). Se sair mesmo assim, o progresso que ainda não foi enviado se perde.');
  }
  private planSvc = inject(PlanService);

  /** 'pick' = escolher quem vai jogar; 'new' = cadastrar uma criança */
  view = signal<'pick' | 'new'>(this.progress.children().length ? 'pick' : 'new');
  parentOpen = signal(false);
  inclOpen = signal(false);
  limitMsg = signal('');

  readonly cfg = APP_CONFIG;
  name = signal('');
  /** idade em anos (0 = ainda não escolheu). 12 vale para "12 ou mais" */
  age = signal(0);
  readonly ages = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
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
    this.age.set(0);
    this.view.set('new');
  }

  canStart(): boolean {
    return this.name().trim().length > 0 && this.age() > 0;
  }

  start(): void {
    if (!this.canStart()) return;
    // cada criança tem o próprio progresso
    this.progress.addChild(this.name(), this.avatar() as 'menino' | 'menina', [...this.engine.activePets()], 'med', this.age());
    this.routine.setName(this.name());
    this.engine.begin(); // libera o som e a voz e abre o mapa de fases
  }
}