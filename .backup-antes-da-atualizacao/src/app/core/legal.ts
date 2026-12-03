import { APP_CONFIG } from './app-config';

/**
 * Textos legais de modelo (em português). IMPORTANTE: são um ponto de partida escrito de acordo com
 * o que o aplicativo faz hoje. Antes de publicar nas lojas, peça para um(a) advogado(a) revisar,
 * principalmente por causa da LGPD (Lei 13.709/2018, art. 14: dados de crianças exigem o
 * consentimento específico de um dos pais ou responsável).
 */
export interface LegalSection {
  title: string;
  text: string;
}

export const TERMS: LegalSection[] = [
  { title: 'Quem pode usar', text: `O ${APP_CONFIG.appName} é um jogo de rotina para crianças. Quem faz o cadastro precisa ser pai, mãe ou responsável legal pela criança e ter 18 anos ou mais.` },
  { title: 'Uso do jogo', text: 'O jogo ajuda a treinar rotinas e não substitui terapia, acompanhamento médico ou orientação de profissionais. Use sempre com a supervisão de um adulto.' },
  { title: 'Gratuito por enquanto', text: 'Hoje o jogo é gratuito. Se algum dia existir um plano pago, avisaremos antes, e nenhuma cobrança será feita sem a confirmação de um adulto.' },
  { title: 'Mudanças', text: 'Podemos melhorar o jogo e atualizar estes termos. Quando houver mudança importante, pediremos que você leia e aceite de novo.' },
  { title: 'Contato', text: `Dúvidas? Escreva para ${APP_CONFIG.supportEmail}.` },
];

export const PRIVACY: LegalSection[] = [
  { title: 'O que guardamos', text: 'Nome da criança (ou apelido), fases concluídas, estrelas, figurinhas, ajustes do jogo, e, se você fizer o cadastro, seu nome, e-mail e um PIN de 4 números (guardado de forma embaralhada, nunca em texto aberto).' },
  { title: 'Onde ficam os dados', text: 'Por padrão, só neste aparelho. Se você escolher entrar com a sua conta Google (opcional, só para pais e responsáveis), uma cópia das crianças e do progresso é guardada na nuvem, no serviço Supabase, ligada à sua conta, para você usar em outros aparelhos. Você pode apagar essa cópia a qualquer momento no Painel dos pais.' },
  { title: 'Conta Google e salas online', text: 'Só os pais entram com a conta Google; a criança nunca tem conta. Numa sala online, as outras crianças veem apenas o apelido, o avatar e em que fase a criança está. As mensagens são figuras da prancha e emojis (as mensagens não ficam guardadas). Mensagens de texto só existem se os pais ligarem, e links, e-mails e telefones são bloqueados. A sala só abre por código e fecha sozinha. Pais podem silenciar alguém ou sair a qualquer momento.' },
  { title: 'Câmera e microfone', text: 'Só são usados dentro do Cantinho da Risada, quando a criança toca para ligar. Nada é gravado, salvo ou enviado: o som e a imagem ficam só na tela, na hora.' },
  { title: 'Crianças', text: 'Seguimos a LGPD: os dados da criança são usados somente para o jogo funcionar e para o relatório dos pais. Não vendemos dados, não mostramos anúncios e não fazemos perfil de consumo.' },
  { title: 'Seus direitos', text: 'Você pode ver, corrigir, recomeçar ou apagar os dados da criança e o seu cadastro a qualquer momento, no Painel dos pais.' },
  { title: 'Contato', text: `Para falar sobre privacidade: ${APP_CONFIG.supportEmail} (${APP_CONFIG.publisher}).` },
];
