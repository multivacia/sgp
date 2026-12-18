# Prompt — avaliação independente do material de treinamento (Modo Fábrica)

**Objetivo deste arquivo:** instruir uma IA a avaliar, de forma independente, o que foi produzido em
`docs/treinamento/` e a separar com clareza o que ela conseguiu executar do que não conseguiu, para que o
trabalho continue a partir das lacunas.
**Quando usar:** ao entregar esta pasta para revisão por outra IA/agente.
**Quando não usar:** para implementar a tela "Meus apontamentos" (isso exige spec aprovada pelo fluxo do `AGENTS.md`).

---

## Prompt

Você vai avaliar o material de treinamento em vídeo do SGP+ (Modo Fábrica / Kiosk) produzido na branch
`feature/treinamento-videos-kiosk` do repositório `multivacia/sgp` (commit de referência `708d41a`).

**TASK_ID:** `avaliar-treinamento-videos-kiosk`

### Contexto

- O SGP+ é o sistema de gestão de produção da Bravo (restauração de estofamento automotivo). Os usuários dos
  vídeos são tapeceiros, bons no ofício e pouco familiarizados com computador.
- Foram produzidos, a partir das telas reais do SGP+ rodando localmente com um dump saneado de HML:
  1. Vídeo 1 — "Como marcar seu trabalho no tablet" (4 demonstrações: primeiro apontamento; novo apontamento
     na mesma atividade com conclusão; acima do previsto; fora de sequência).
  2. Vídeo 2 — "Extra esteira e Outra atividade".
  3. Vídeo demo — prévia da tela **"Meus apontamentos"**, que **ainda não existe** no SGP+ (botão injetado só na
     gravação; tela em `docs/treinamento/demo/meus-apontamentos/`).
- Os MP4 não estão no repositório (são reprodutíveis). As legendas estão em `docs/treinamento/legendas/` e
  dão o texto exato de cada vídeo. Se precisar dos MP4, peça ao Gustavo.
- O dump de HML **não** está no repositório (dados pessoais). Sem ele, o pipeline não roda de ponta a ponta;
  isso é esperado e deve ser registrado como bloqueio, não contornado.

### Leitura obrigatória (nesta ordem)

1. `AGENTS.md` e `CLAUDE.md` (protocolo do repositório — siga-o, inclusive o arquivo de retorno).
2. `docs/treinamento/README.md`
3. `docs/treinamento/demo/meus-apontamentos/contrato-api.md`
4. `docs/ai/returns/treinamento-videos-kiosk-retorno.md` e `docs/ai/returns/video-demo-meus-apontamentos-retorno.md`

Depois, leia somente o código necessário para cada verificação abaixo.

### O que avaliar

**A. Reprodutibilidade do pipeline** (`docs/treinamento/pipeline/`)
- Tente executar o que for possível no seu ambiente: `bash -n`, `py_compile`, `node --check`, instalação de
  dependências, subida do PostgreSQL 17 e do SGP+ local, `npm run migrate`/`seed` do servidor em base local
  descartável, abertura da tela demo (`python3 -m http.server -d docs/treinamento/demo/meus-apontamentos`).
- Sem o dump, avalie se o pipeline poderia rodar com a base do `seed` e o que quebraria.
- Registre cada passo: comando, resultado real (trecho curto da saída) e exit code. Falhou = falhou.

**B. Qualidade e segurança dos scripts**
- Portabilidade (`env.sh`, caminhos, `su postgres` quando root, `pkill -f "src/server.ts"`, `LANG=pt_BR.UTF-8`).
- Riscos de executar contra base errada (os scripts fazem `drop database`): estão protegidos o suficiente?
- Privacidade: `sql/anonimizar_clientes.sql` cobre tudo? Procure dados pessoais remanescentes em outras tabelas/
  colunas (observações, e-mails, telefones, `metadata_json`, auditoria). Nada de dados reais no relatório.
- Credenciais: confirme que nenhuma senha/PIN/token está versionado.

**C. Roteiros e didática** (`roteiro_*.py`, legendas)
- Linguagem adequada a usuários leigos? Algum termo técnico sobrando? Instruções ambíguas?
- Coerência com as telas reais: compare cada instrução com `src/features/kiosk/` (rótulos de botões, regras de
  justificativa, evolução, conclusão, sequência). Aponte divergências com arquivo:linha.

**D. Tela demo "Meus apontamentos" vs. SGP+**
- `index.html`/`mock-api.js`/`contrato-api.md` são implementáveis no SGP+ como estão? Compare com o schema real
  (`server/migrations/`), com o isolamento do Kiosk (`server/src/modules/production/`, autenticação por PIN) e
  com os padrões de frontend (`src/features/kiosk/`, tokens em `src/styles/`).
- Lacunas no contrato: paginação, índices/performance da consulta, fuso horário (datas civis de São Paulo),
  apontamentos editados/excluídos, permissões, consistência com a "Minha jornada" (`src/features/colaborador/JornadaPage.tsx`).

**E. Achados de backlog listados no README** ("Achados registrados durante a produção")
- Confirme ou refute cada um no código, com arquivo:linha.

**F. Próximos passos**
- Sugira próximos vídeos/telas de treinamento (ex.: gestores) e melhorias no pipeline, em ordem de valor/esforço.

### Restrições

- **Não altere código de produção, testes, migrations, workflows ou secrets.**
- Não execute nada contra HML/produção; só bases locais descartáveis.
- Não versione dump, credenciais, voz ou MP4.
- Se fizer correções, somente em `docs/treinamento/`, em uma branch nova a partir de
  `feature/treinamento-videos-kiosk`, sem PR/merge sem aprovação humana e sem force-push.
- Não invente resultados. Se não conseguiu executar, diga que não conseguiu e por quê.

### Entregável

Gere `docs/ai/returns/avaliar-treinamento-videos-kiosk-retorno.md` (formato do `CLAUDE.md`, seção 4) contendo
obrigatoriamente:

1. **Executado com sucesso** — tabela: passo · comando · resultado real · exit code.
2. **Não conseguiu executar** — tabela: passo · motivo (bloqueio de ambiente, falta de dado, falta de acesso,
   erro) · o que é necessário para destravar · quem pode destravar.
3. **Achados** por severidade (crítico/alto/médio/baixo), cada um com evidência (arquivo:linha ou saída real) e
   recomendação.
4. **Divergências roteiro x tela real** (seção C).
5. **Parecer sobre o contrato da tela "Meus apontamentos"** (seção D): implementável como está / com ajustes / não.
6. **Pendências para continuar** — lista objetiva, priorizada, do que ficou por fazer.

Resposta final curta: caminho do retorno, branch/SHA e estado do working tree.
