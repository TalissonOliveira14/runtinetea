/**
 * Base científica do jogo, em linguagem para as famílias.
 *
 * Fonte principal: NCAEP (Centro Nacional de Evidências e Práticas em Autismo, EUA), relatório de 2020:
 * revisão de 972 estudos que identificou 28 "práticas baseadas em evidências" para crianças, jovens e
 * adultos jovens autistas (do nascimento aos 22 anos). Abaixo, cada prática que o jogo usa e onde ela aparece.
 */
export interface Evidence {
  practice: string;
  what: string;
  inGame: string;
}

export const EVIDENCE: Evidence[] = [
  { practice: 'Apoios visuais (rotinas e agendas)', what: 'Imagens, listas e agendas ajudam a criança a entender o que vem agora e depois, sem depender de ajuda de um adulto o tempo todo.', inGame: 'Quadro "Agora / Depois" em toda fase e a tela "Minha agenda".' },
  { practice: 'Análise de tarefa', what: 'Uma atividade é dividida em passos pequenos e na ordem certa, para ensinar um passo de cada vez.', inGame: 'Cada rotina tem 3 a 5 passos curtos (acordar, vestir, escovar...).' },
  { practice: 'Modelagem em vídeo', what: 'Mostrar uma demonstração de como fazer ajuda a aprender a habilidade.', inGame: 'O botão "Mostre-me" faz o personagem demonstrar a etapa.' },
  { practice: 'Narrativas sociais', what: 'Pequenas histórias que descrevem uma situação social e como agir nela.', inGame: 'A historinha em figuras antes de cada fase, e as fases de sentimentos, de brincar junto e de pedir ajuda.' },
  { practice: 'Ajuda gradual (prompting) e retirada da ajuda', what: 'Dar uma dica e ir reduzindo aos poucos, para a criança ganhar independência.', inGame: 'O jogo dá mais ou menos dicas conforme a criança vai bem, e a faixa de idade ajusta o ponto de partida.' },
  { practice: 'Reforço positivo', what: 'Elogiar e premiar o que a criança faz bem aumenta a chance de ela repetir.', inGame: 'Estrelas, figurinhas, confete e sons alegres. Nunca há punição.' },
  { practice: 'Comunicação aumentativa e alternativa (CAA)', what: 'Figuras e símbolos que ajudam quem fala pouco ou não fala a pedir e se expressar.', inGame: 'A prancha "Falar com figuras": a criança toca e o aparelho fala por ela.' },
  { practice: 'Instrução entre colegas', what: 'Brincar e treinar com outras crianças, com apoio de um adulto, ensina habilidades sociais.', inGame: 'A fase "Brincar com um amigo" e o modo "Jogar juntos", em que as crianças se revezam.' },
  { practice: 'Treino de habilidades sociais', what: 'Ensinar de forma direta como participar das interações com outras pessoas.', inGame: 'Esperar a vez, dividir, cumprimentar, pedir ajuda e reconhecer sentimentos.' },
  { practice: 'Autogerenciamento', what: 'Ensinar a criança a perceber e regular o próprio comportamento e as emoções.', inGame: 'Respirar "cheira a flor, sopra a pena", o cantinho calmo e o registro de como a criança se sente.' },
  { practice: 'Intervenções baseadas em antecedentes', what: 'Organizar o ambiente e avisar antes do que vai acontecer reduz o estresse.', inGame: 'Tudo é previsível: mesma ordem, aviso do que vem depois, e o "Hoje é..." que explica quando tem aula.' },
  { practice: 'Instrução apoiada por tecnologia', what: 'Usar computador ou aplicativo como ferramenta de ensino.', inGame: 'O próprio jogo, com voz, figuras e jogos de emoções.' },
  { practice: 'Intervenção mediada pelos pais', what: 'Pais participam e aplicam as estratégias no dia a dia.', inGame: 'O painel dos pais, o relatório e as histórias que os pais podem contar e repetir.' },
];

export interface Source {
  title: string;
  note: string;
  url: string;
}

export const EVIDENCE_LEARNING: Evidence[] = [
  { practice: 'Letras, sons e rimas antes de ler', what: 'Conhecer o nome das letras e perceber os sons e as sílabas das palavras (consciência fonológica) estão entre os melhores preditores da leitura, segundo o Painel Nacional de Alfabetização Precoce (EUA, 2008).', inGame: 'Desafios de “Reconhecer letras”, “Sons das palavras” e “Ler palavras e frases”, em 5 níveis, usando as palavras da rotina que a criança acabou de fazer.' },
  { practice: 'Sentido de número e contagem', what: 'Contar, comparar quantidades e juntar e tirar com objetos no pré-escolar prediz o desempenho em matemática anos depois (Duncan et al., 2007).', inGame: 'Desafios de “Contar”, “Conhecer os números” e “Juntar e tirar”, sempre com figuras primeiro e números depois.' },
  { practice: 'Funções executivas: memória, atenção, flexibilidade', what: 'Memória de trabalho, controle da atenção e planejamento se desenvolvem muito na infância (Diamond, 2013). Treinar uma tarefa melhora essa tarefa; a transferência para outras áreas é pequena, por isso o jogo mede e treina habilidades específicas e não promete “aumentar o QI”.', inGame: 'Desafios de memória (a figura some), padrões, classificação, achar o diferente e ordem da rotina (primeiro, depois, por último).' },
  { practice: 'Aprendizagem sem erro e ajuda que diminui aos poucos', what: 'Começar fácil, dar dica e só então subir o nível aumenta a confiança e reduz a frustração, prática muito usada na educação especial.', inGame: 'O nível começa um pouco abaixo do esperado para a idade, sobe com 3 acertos de primeira e desce com 2 erros seguidos. Depois de 2 erros aparece a dica.' },
  { practice: 'Fases e desafios de acordo com a idade', what: 'A BNCC organiza a Educação Infantil em campos de experiência, e a alfabetização acontece nos primeiros anos do Fundamental.', inGame: 'A idade informada escolhe as fases do mapa e o nível de cada habilidade. As idades de cada nível são referências, não notas.' },
];

export const SOURCES_LEARNING: Source[] = [
  { title: 'National Early Literacy Panel (2008). Developing Early Literacy / Early Beginnings', note: 'Síntese de pesquisas: letras, consciência fonológica e leitura.', url: 'https://www.nichd.nih.gov/publications/pubs/Documents/NELPEarlyBeginnings09.pdf' },
  { title: 'BNCC: campos de experiência da Educação Infantil (Nova Escola)', note: 'Como a Educação Infantil é organizada no Brasil.', url: 'https://novaescola.org.br/bncc/conteudo/58/o-que-sao-os-campos-de-experiencia-da-educacao-infantil' },
  { title: 'Mapping Executive Function Tasks for Children: A Scoping Review (2025)', note: 'Tarefas usadas para medir funções executivas em crianças.', url: 'https://arxiv.org/html/2504.13867v1' },
];

export const SOURCES: Source[] = [
  { title: 'NCAEP (2020). Evidence-Based Practices for Children, Youth, and Young Adults with Autism', note: 'Revisão de 972 estudos e lista das 28 práticas baseadas em evidências.', url: 'https://ncaep.fpg.unc.edu/' },
  { title: 'Steinbrenner et al. (2021). Evidence-Based Practices... Third Generation Review. J Autism Dev Disord, 51(11)', note: 'Artigo científico da mesma revisão.', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8510990/' },
  { title: 'AFIRM: módulos gratuitos sobre cada prática', note: 'Passo a passo para famílias e escolas (em inglês).', url: 'https://afirm.fpg.unc.edu/' },
  { title: 'Serious Games for Developing Social Skills in Children and Adolescents with ASD (Healthcare, 2024)', note: 'Revisão sistemática: nove estudos com efeito positivo em habilidades sociais, reconhecimento e regulação de emoções, olhar e atenção compartilhada.', url: 'https://pubmed.ncbi.nlm.nih.gov/38470619/' },
  { title: 'Walsh, Linehan & Ryan (2024). Is there evidence that playing games promotes social skills training for autistic children and youth? Autism, 29(2)', note: 'Revisão: há interesse e bons sinais, mas ainda não há acordo sobre o melhor jeito de desenhar esses jogos.', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11816463/' },
];

export const CAVEATS: string[] = [
  'O relatório de desenvolvimento mostra o desempenho dentro do jogo. Não é diagnóstico nem avaliação clínica ou escolar.',
  'O jogo complementa o trabalho de terapeutas, professores e da família. Ele não substitui acompanhamento profissional.',
  'Os estudos sobre jogos mostram bons sinais, mas ainda não há acordo sobre qual é o melhor desenho de jogo, e levar o aprendizado do jogo para a vida real exige prática com as pessoas ao redor.',
  'Cada criança é diferente: use as faixas de idade e os ajustes como ponto de partida e observe o que funciona para a sua.',
  'Converse com a equipe que acompanha a criança para combinar quais fases e estratégias usar.',
];
