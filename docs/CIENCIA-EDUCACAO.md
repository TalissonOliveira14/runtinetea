# Base científica do módulo educacional

## O que a pesquisa sustenta (e o que não)

| Tema | O que se sabe | Como o jogo usa |
|---|---|---|
| Letras e sons | Nome das letras, consciência fonológica (rimas, sílabas) e palavras escritas são preditores robustos da leitura (Painel Nacional de Alfabetização Precoce, NELP 2008). | Habilidades `pt.letras`, `pt.som`, `pt.palavras`, com palavras da rotina jogada. |
| Número | Contagem, comparação e juntar/tirar no pré-escolar predizem a matemática posterior (Duncan et al., 2007). | `num.contar`, `num.simbolo`, `num.operacoes`; figuras antes de símbolos. |
| Funções executivas | Memória de trabalho, atenção e flexibilidade se desenvolvem na infância (Diamond, 2013). Treino melhora a tarefa treinada; transferência ampla é pequena (Melby-Lervåg & Hulme, 2013). | `cog.*`: treina e MEDE habilidades específicas; o jogo não promete "aumentar a inteligência". |
| Ordem da rotina | Sequenciar passos ("primeiro, depois") é pilar de rotinas visuais e de apoio a crianças autistas. | `cog.sequencia` usa os passos da rotina que acabou de ser jogada. |
| Aprendizagem sem erro | Começar fácil, dar dica e subir aos poucos reduz frustração. | Nível inicial abaixo do esperado, dica após 2 erros, escada de 3 acertos / 2 erros. |
| Idade | BNCC: Educação Infantil em campos de experiência; alfabetização nos 2 primeiros anos do Fundamental. | Idade escolhe fases do mapa e nível inicial. |

Referências de memória do autor deste patch, para você conferir: NELP (2008) *Developing Early Literacy*; Duncan et al. (2007) *School readiness and later achievement*, Developmental Psychology; Diamond (2013) *Executive functions*, Annual Review of Psychology; Melby-Lervåg & Hulme (2013) *Is working memory training effective?*, Developmental Psychology. Links verificados na aba Ciência do jogo: NELP, BNCC (Nova Escola) e revisão de tarefas de funções executivas (2025).

## Idades de referência (ordem didática, não norma clínica)

Cada habilidade tem 5 níveis e uma idade em que se espera chegar a cada um (`ageForLevel` em `core/learning-data.ts`). Exemplo, letras: 3, 4, 5, 6 e 7 anos. Contar: 3, 4, 5, 6 e 7. Memória: 3, 4, 5, 7 e 9. São **estimativas pedagógicas** montadas a partir da BNCC e da literatura de prontidão. **Não são tabelas normativas validadas** (como Denver II ou Bayley). Se quiser rigor clínico, peça a uma psicopedagoga ou neuropsicóloga para revisar essa tabela: é só editar os números.

## Como o relatório calcula

- **Nível**: o nível atual da escada de cada habilidade.
- **Esperado**: quantos níveis a idade informada alcança (`expectedLevel`).
- **Situação**: nível menos esperado. Acima (+1 ou mais), dentro (0), em construção (-1), precisa de apoio (-2 ou menos, e só com 15+ respostas). Com menos de 8 respostas, "poucos dados".
- **Acertos de primeira** com **intervalo de confiança de Wilson 95%**: a margem aparece como ±.
- **Tendência**: últimas 10 respostas contra as 10 anteriores (mudança de 15 pontos ou mais).
- Para crianças com apoio (TEA nível 2 ou 3, Down, DI), o jogo começa um nível abaixo; por isso a situação deve ser lida junto com a tendência.

## Cuidados

- Não é diagnóstico. Crianças autistas têm perfis desiguais: ir bem numa área e precisar de apoio em outra é comum.
- O relatório só sugere conversar com pediatra/escola quando há muitos dados e várias áreas abaixo do esperado.
- O nível de suporte (1, 2, 3) vem dos critérios DSM-5 e é **informado pelos pais**: o jogo não avalia nem confirma.
