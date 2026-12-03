# Prontidão para escolas e secretarias de educação (MEC e redes de ensino)

Este documento é um **mapa honesto** do que o jogo já tem e do que falta para ser oferecido a escolas e ao poder público. Não garante venda nem aprovação.

## Como o poder público compra material digital (resumo do que existe hoje)
- **PNLD** (Programa Nacional do Livro e do Material Didático, MEC/FNDE): funciona por **editais**. O edital do PNLD Anos Iniciais 2027–2030 diz que podem participar **pessoas jurídicas nacionais**. Existe também o PNLD Educação Infantil 2026–2029 (obras literárias e informativas) e o **PNLD Digital**.
- **Guia para Seleção e Adoção de Recursos Educacionais Digitais (REDs), MEC 2026**: orienta as **redes de ensino** (estados e municípios) a escolher tecnologias educacionais. É um caminho mais realista: vender para **secretarias municipais e estaduais**, escola por escola ou rede por rede.
- Fontes: gov.br/fnde (editais do PNLD) e gov.br/mec (Guia de REDs 2026). Confira sempre o edital vigente.

## O que o jogo já tem
- Currículo ligado à BNCC (campos de experiência) e a pesquisa sobre alfabetização e número (docs/CIENCIA-EDUCACAO.md).
- Relatório de desenvolvimento por criança, em PDF, com margem de erro e aviso de que não é diagnóstico.
- Acessibilidade de base: voz, ícones, modo calmo, movimento reduzido, comunicação por figuras (CAA).
- Conta dos pais obrigatória, consentimento, dados sensíveis opcionais, painel do administrador sem acesso a dados de crianças, bloqueio de contas.
- Sem anúncios e sem venda de dados.

## O que falta (por prioridade)
1. **CNPJ** (os editais pedem pessoa jurídica) e, para vender a órgãos públicos, regularidade fiscal.
2. **LGPD e ECA Digital (Lei 15.211/2025, em vigor desde 17/03/2026)**: revisão jurídica dos termos; **Relatório de Impacto (RIPD)**; indicar um **encarregado (DPO)**; política de retenção e exclusão; registro das operações. O ECA Digital exige proteção de crianças, consentimento dos responsáveis e limite de coleta de dados; a ANPD fiscaliza. A trava "só joga depois da conta dos pais" ajuda, mas **o consentimento e a verificação de idade ainda precisam de parecer jurídico**.
3. **Modo escola**: turmas, professor, vários alunos sem Google dos pais, relatório por turma, licença por escola. Hoje o jogo é pensado para famílias.
4. **Funcionar sem internet** (muitas escolas têm conexão ruim): PWA com cache offline completo e sincronização depois.
5. **Acessibilidade verificada**: teste com leitor de tela, contraste e navegação por teclado, e laudo (WCAG 2.2 / eMAG). O PNLD tem guia próprio de acessibilidade.
6. **Validação pedagógica**: revisão da tabela de idades por pedagoga ou psicopedagoga, e um **piloto** em escolas com resultados medidos (antes e depois). É o que mais pesa na decisão de compra.
7. **Segurança**: teste de invasão, política de backup, plano de resposta a incidentes, hospedagem no Brasil se a rede exigir.
8. **Suporte e contrato**: SLA, treinamento de professores, manual do professor, versão para impressão (PDF) das atividades.
9. **Pagamento e nota fiscal** automáticos para famílias (Mercado Pago, Stripe ou Asaas).

## Sugestão de caminho
1. Abrir CNPJ e revisar LGPD/ECA Digital com advogado(a).
2. Rodar um piloto com 1 ou 2 escolas (ou uma secretaria municipal), medindo resultados.
3. Construir o modo escola e o modo offline.
4. Com o piloto e a acessibilidade documentados, apresentar a secretarias (Guia de REDs) e acompanhar os editais do PNLD.
