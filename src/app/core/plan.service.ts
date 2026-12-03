import { Injectable, computed, inject } from '@angular/core';
import { APP_CONFIG, FREE_FEATURES, Feature } from './app-config';
import { ProgressService } from './progress.service';
import { isFreeRoom } from '../scenes/catalog';

/**
 * Plano do usuário e o que está liberado.
 *
 * Hoje (billingEnabled = false) TUDO está liberado. Quando a cobrança for ligada, é aqui que o jogo
 * decide se um recurso é gratuito ou Premium: `plan.can('laugh_corner')`. Pagamento só pode acontecer
 * dentro do Painel dos pais (protegido por PIN), nunca no caminho da criança.
 */
@Injectable({ providedIn: 'root' })
export class PlanService {
  private progress = inject(ProgressService);

  readonly billingOn = APP_CONFIG.billingEnabled;
  readonly tier = computed(() => this.progress.plan().tier);
  readonly isPremium = computed(() => this.tier() === 'premium');

  can(feature: Feature): boolean {
    if (!this.billingOn) return true;
    return this.isPremium() || FREE_FEATURES.includes(feature);
  }

  /** todas as fases liberadas? (Premium, ou planos desligados) */
  readonly allRooms = computed(() => !this.billingOn || this.isPremium());

  roomAllowed(id: string): boolean {
    return this.allRooms() || isFreeRoom(id);
  }

  maxChildren(): number {
    return !this.billingOn || this.isPremium() ? APP_CONFIG.premiumMaxChildren : APP_CONFIG.freeMaxChildren;
  }

  canAddChild(currentCount: number): boolean {
    return currentCount < this.maxChildren();
  }
}
