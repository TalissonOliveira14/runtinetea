/**
 * Configurações do aplicativo (mude aqui antes de publicar).
 *
 * COBRANÇA: por enquanto o jogo é 100% gratuito (`billingEnabled: false`). Todos os recursos ficam
 * liberados e nenhuma tela de pagamento aparece. Quando decidirem cobrar, é só mudar para `true`,
 * ligar um provedor de pagamento (veja README, "Cobrança no futuro") e escolher em `FREE_FEATURES`
 * o que continua grátis.
 */
export const APP_CONFIG = {
  appName: 'RuntineTea',
  /** E-mail de contato mostrado nos Termos e na Política de Privacidade (troque pelo seu) */
  supportEmail: 'talissonthiago@gmail.com',
  /** Nome de quem publica o app (troque pelo seu nome ou da empresa) */
  publisher: 'Talisson Oliveira',
  /** Crédito do desenvolvedor (aparece na tela inicial, no painel dos pais e nos relatórios) */
  developer: 'Talisson Oliveira',
  /** Planos ligados: o gratuito tem poucas fases, o Premium tem todas */
  billingEnabled: true,
  /** quantas crianças cabem no plano gratuito */
  freeMaxChildren: 2,
  /** e no Premium */
  premiumMaxChildren: 6,
  /** a criança só joga depois que os pais criam a conta (ECA Digital: consentimento dos responsáveis) */
  requireParent: true,
  /** quantos aparelhos juntos numa sala online */
  maxDevices: 6,

  // ----- Premium: pagamento por Pix e comprovante pelo WhatsApp (troque pelos seus dados) -----
  premiumPrice: 'R$ 19,90 por mês',
  /** Chave Pix (CPF, CNPJ, e-mail, telefone ou aleatória) */
  pixKey: '84987439243',
  /** Nome que aparece no Pix */
  pixName: 'Talisson Pereira de Oliveira',
  /** WhatsApp que recebe o comprovante, com país e DDD, só números (ex.: 5584999999999) */
  whatsapp: '5584987439243',
  /** versão dos textos legais: se mudar, os pais precisam aceitar de novo */
  legalVersion: 3,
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
    perks: ['10 fases da rotina do dia a dia', 'Até 2 crianças', 'Desafios de letras, números e memória', 'Relatório em PDF', 'Sem anúncios'],
  },
  {
    id: 'premium',
    name: 'Premium',
    price: 'R$ 19,90 por mês',
    perks: ['TODAS as fases (32): semana, mercado, dentista, festa, casa da titia e da vovó e mais', 'Até 6 crianças', 'Salas online com até 6 aparelhos', 'Fases novas', 'Suporte por WhatsApp'],
  },
];
