/**
 * Configurações do aplicativo (mude aqui antes de publicar).
 *
 * COBRANÇA: por enquanto o jogo é 100% gratuito (`billingEnabled: false`). Todos os recursos ficam
 * liberados e nenhuma tela de pagamento aparece. Quando decidirem cobrar, é só mudar para `true`,
 * ligar um provedor de pagamento (veja README, "Cobrança no futuro") e escolher em `FREE_FEATURES`
 * o que continua grátis.
 */
export const APP_CONFIG = {
  appName: 'Minha Rotina',
  /** E-mail de contato mostrado nos Termos e na Política de Privacidade (troque pelo seu) */
  supportEmail: 'contato@exemplo.com.br',
  /** Nome de quem publica o app (troque pelo seu nome ou da empresa) */
  publisher: 'Equipe Minha Rotina',
  billingEnabled: false,
  /** quantas crianças cabem no plano gratuito (só vale quando billingEnabled = true) */
  freeMaxChildren: 2,
  /** versão dos textos legais: se mudar, os pais precisam aceitar de novo */
  legalVersion: 2,
};

export type Feature = 'more_children' | 'laugh_corner' | 'family_levels' | 'bedtime_stories' | 'weekly_report';

/** Recursos que continuam grátis quando a cobrança for ligada (o resto vira Premium) */
export const FREE_FEATURES: Feature[] = ['bedtime_stories', 'weekly_report'];

export interface PlanInfo {
  id: 'free' | 'premium';
  name: string;
  price: string;
  perks: string[];
}

export const PLANS: PlanInfo[] = [
  {
    id: 'free',
    name: 'Gratuito',
    price: 'R$ 0',
    perks: ['Todas as fases e histórias de hoje', 'Cantinho da Risada', 'Relatório para os pais', 'Sem anúncios'],
  },
  {
    id: 'premium',
    name: 'Premium',
    price: 'em breve',
    perks: ['Mais crianças no mesmo aparelho', 'Fases novas todo mês', 'Cópia segura do progresso na nuvem', 'Relatórios para terapeutas'],
  },
];
