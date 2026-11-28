/** Figuras da prancha de comunicação (CAA). Também são as únicas frases que podem viajar numa sala online. */
export interface AacItem {
  e: string;
  l: string;
  s: string; // frase que o aparelho fala
}
export interface AacGroup {
  id: string;
  icon: string;
  name: string;
  items: AacItem[];
}

export const AAC_GROUPS: AacGroup[] = [
  { id: 'preciso', icon: '🙋', name: 'Preciso', items: [
    { e: '💧', l: 'Água', s: 'Eu quero água.' }, { e: '🍎', l: 'Comer', s: 'Eu quero comer.' }, { e: '🚽', l: 'Banheiro', s: 'Eu preciso ir ao banheiro.' },
    { e: '🛏️', l: 'Descansar', s: 'Eu quero descansar.' }, { e: '🆘', l: 'Ajuda', s: 'Eu preciso de ajuda.' }, { e: '✋', l: 'Parar', s: 'Eu quero parar um pouquinho.' },
  ] },
  { id: 'sinto', icon: '💛', name: 'Eu sinto', items: [
    { e: '😀', l: 'Feliz', s: 'Eu estou feliz.' }, { e: '😢', l: 'Triste', s: 'Eu estou triste.' }, { e: '😠', l: 'Bravo', s: 'Eu estou bravo.' },
    { e: '😨', l: 'Medo', s: 'Eu estou com medo.' }, { e: '🥱', l: 'Cansado', s: 'Eu estou cansado.' }, { e: '🤕', l: 'Dói', s: 'Está doendo.' },
    { e: '🔊', l: 'Barulho', s: 'O barulho está alto demais.' }, { e: '😖', l: 'Não gostei', s: 'Eu não gostei disso.' },
  ] },
  { id: 'quero', icon: '🎈', name: 'Eu quero', items: [
    { e: '🎮', l: 'Brincar', s: 'Eu quero brincar.' }, { e: '🤗', l: 'Abraço', s: 'Eu quero um abraço.' }, { e: '🎵', l: 'Música', s: 'Eu quero ouvir música.' },
    { e: '🌳', l: 'Passear', s: 'Eu quero passear.' }, { e: '📖', l: 'História', s: 'Eu quero uma história.' }, { e: '🤫', l: 'Silêncio', s: 'Eu quero silêncio.' },
  ] },
  { id: 'resp', icon: '💬', name: 'Responder', items: [
    { e: '✅', l: 'Sim', s: 'Sim.' }, { e: '❌', l: 'Não', s: 'Não.' }, { e: '➕', l: 'Mais', s: 'Mais, por favor.' }, { e: '🏁', l: 'Acabou', s: 'Acabou.' },
    { e: '🙏', l: 'Por favor', s: 'Por favor.' }, { e: '💛', l: 'Obrigado', s: 'Obrigado.' }, { e: '👋', l: 'Oi', s: 'Oi!' }, { e: '👋', l: 'Tchau', s: 'Tchau!' },
  ] },
];

/** lista plana: o número da frase na sala é a posição aqui */
export const AAC_FLAT: AacItem[] = AAC_GROUPS.flatMap((g) => g.items);
