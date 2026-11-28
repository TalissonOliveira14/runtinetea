/**
 * Símbolos de inclusão: explicados para a criança (frase curta, lida em voz alta) e para os adultos (nota).
 * Os textos usam linguagem respeitosa: falamos de pessoas, não de "problemas".
 */
export interface Symbol {
  id: string;
  icon: string;
  name: string;
  kids: string;
  adults: string;
  rainbow?: boolean;
}

export const SYMBOLS: Symbol[] = [
  { id: 'infinito', icon: '♾️', rainbow: true, name: 'Infinito colorido', kids: 'Este é o símbolo da neurodiversidade. Quer dizer que cada cérebro funciona do seu jeito, e todo jeito é bem-vindo.', adults: 'Símbolo criado pela própria comunidade autista. Muitas pessoas autistas preferem o infinito colorido ao quebra-cabeça.' },
  { id: 'puzzle', icon: '🧩', name: 'Fita quebra-cabeça', kids: 'Este é um símbolo do autismo. As peças coloridas lembram que cada pessoa é diferente e importante.', adults: 'Símbolo muito usado no Brasil e no mundo para conscientização sobre o autismo. Algumas pessoas autistas não gostam dele, por isso o jogo mostra os dois.' },
  { id: 'girassol', icon: '🌻', name: 'Girassol', kids: 'O girassol mostra que uma pessoa pode precisar de ajuda e de paciência, mesmo quando a gente não vê a deficiência.', adults: 'Cordão de fita com girassóis para identificar deficiências ocultas (Lei 14.624/2023). O uso é opcional.' },
  { id: 'acesso', icon: '♿', name: 'Símbolo de acesso', kids: 'Este símbolo mostra lugares com espaço e acesso para quem usa cadeira de rodas.', adults: 'Símbolo Internacional de Acesso: indica locais, vagas e serviços acessíveis.' },
  { id: 'libras', icon: '🤟', name: 'Libras', kids: 'Libras é a língua de sinais do Brasil. Quem é surdo conversa com as mãos e com o rosto.', adults: 'Língua Brasileira de Sinais, reconhecida pela Lei 10.436/2002.' },
  { id: 'audicao', icon: '🦻', name: 'Aparelho de ouvir', kids: 'Alguns amigos usam um aparelhinho para ouvir melhor. Para conversar, a gente olha para eles e fala com calma.', adults: 'Pessoas com perda auditiva podem usar aparelho auditivo ou implante coclear.' },
  { id: 'visao', icon: '🦯', name: 'Bengala', kids: 'Alguns amigos enxergam pouco ou nada e usam bengala. A gente avisa quando chega perto e pergunta se pode ajudar.', adults: 'Bengala longa ou cão-guia ajudam na locomoção de pessoas cegas ou com baixa visão.' },
  { id: 'sons', icon: '🎧', name: 'Abafador de barulho', kids: 'Alguns amigos se incomodam com barulho alto e usam abafador. Tudo bem pedir um cantinho quieto.', adults: 'A sensibilidade a sons é comum no autismo. Abafadores e fones ajudam a regular o ambiente.' },
  { id: 'diversidade', icon: '🌈', name: 'Todos juntos', kids: 'Todos somos diferentes, e todo mundo pode brincar junto.', adults: 'Convivência e respeito às diferenças.' },
];
