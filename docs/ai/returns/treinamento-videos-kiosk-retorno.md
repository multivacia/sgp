# Retorno — treinamento-videos-kiosk

- **TASK_ID:** `treinamento-videos-kiosk`
- **Data/hora:** 2026-12-17 22:45 (America/Sao_Paulo)
- **Objetivo:** versionar o pipeline de produção dos vídeos de treinamento do Modo Fábrica (Kiosk), as legendas entregues e o protótipo da tela "Meus apontamentos".
- **Status final:** CONCLUÍDO — branch publicada; sem PR, sem merge.
- **Branch:** `feature/treinamento-videos-kiosk`, criada a partir de `main` por instrução explícita do Gustavo.
- **SHA inicial:** `92819ba8b96517373c4cea9a8f01baf20a8858b3` (main, merge do PR #47).
- **SHA final:** o commit desta branch que contém este arquivo (`git log -1 origin/feature/treinamento-videos-kiosk`).

## Resumo do que foi feito

Sessão de produção (Claude, chat) fora do repositório:

1. Subida do SGP+ (commit `92819ba`) em ambiente local isolado com PostgreSQL 17 e dump saneado de HML (15/12/2026).
2. Anonimização complementar do dump: clientes, placas e IPs (o dump "saneado" ainda os continha).
3. Vídeo 1 — "Como marcar seu trabalho no tablet": 4 demonstrações (primeiro apontamento; novo apontamento na mesma atividade com conclusão; acima do previsto com justificativa e evolução; fora de sequência), voz Piper PT-BR + legendas.
4. Vídeo 2 — "Extra esteira e Outra atividade", com sincronismo por marcadores de ação (ajuste sem regravar).
5. Protótipo interativo da tela "Meus apontamentos" no Kiosk: filtro por intervalo de datas e OS, lista por atividade com Pronto/Previsto/Apontado, apontamentos da atividade (inclusive anteriores ao período), totais Previsto/Realizado/Extra esteira, evolução obrigatória (dados fictícios para validação).

Nesta atividade no repositório: somente a pasta `docs/treinamento/` e este retorno.

## Arquivos criados

- `docs/treinamento/README.md`
- `docs/treinamento/legendas/SGP_ModoFabrica_MarcarTrabalho.srt`
- `docs/treinamento/legendas/SGP_ModoFabrica_ExtraEsteira_OutraAtividade.srt`
- `docs/treinamento/prototipo/meus-apontamentos-kiosk.dc.html`
- `docs/treinamento/pipeline/`: `env.sh`, `up.sh`, `rebuild_db.sh`, `reset_db.sh`, `snapshot.sh`, `baixar_voz.sh`, `requirements.txt`, `.gitignore`, `roteiro_kiosk.py`, `roteiro_extra.py`, `gerar_voz.py`, `gravar_kiosk.py`, `gravar_extra.py`, `montar.py`, `montar_sync.py`, `sincronia_extra.json`, `sql/anonimizar_clientes.sql`, `sql/deslocar_plano.sql`, `sql/preparar_exemplo.sql`
- `docs/ai/returns/treinamento-videos-kiosk-retorno.md`

Alterados/removidos: nenhum. Código de produção, testes, migrations, workflows e secrets: não tocados.

## Migrations envolvidas

Nenhuma. Os scripts SQL de `docs/treinamento/pipeline/sql/` alteram **somente a cópia local de gravação**; não devem ser executados em HML/produção (exceto `anonimizar_clientes.sql`, recomendado para o processo de saneamento do dump).

## Decisões técnicas ou de negócio

- Nomes reais dos colaboradores mantidos nos vídeos (vídeo interno da Bravo).
- Evolução (%) passa a ser obrigatória no Kiosk a partir da semana de 21/12/2026 (decisão do Gustavo). Hoje é obrigatória só no apontamento web (`ApontamentoPage.tsx`).
- Tela "Meus apontamentos": lista por atividade; previsto = total planejado da atividade; Realizado do resumo só com atividades planejadas, Extra esteira separado; apontamentos anteriores ao período exibidos ao abrir a atividade.
- MP4 não versionados (reprodutíveis; binários grandes).

## Divergências registradas

- `docs/estrategia-branches-e-releases.md` define `feature/*` a partir de `develop`; esta branch nasceu de `main` por instrução humana explícita. Ao abrir PR, avaliar o alvo (`develop` x `main`).
- `SESSION_CHECKPOINT.md` (14/12) cita `main` em `6407bb7`; o `main` atual é `92819ba` (merge do PR #47). Checkpoint não atualizado nesta atividade.

## Achados para backlog (não implementados)

1. Kiosk "Outra atividade" sem barra de evolução — incompatível com a obrigatoriedade a partir de 21/12.
2. Kiosk "Outra atividade" grava a justificativa padronizada como texto livre (`out_of_sequence_justification`, `standard_justification_id` nulo) e `entry_origin = ASSIGNED`; o fluxo web grava `UNASSIGNED_EXCEPTION` (431 registros em HML).
3. Nenhuma API devolve `session_completion_pct` por apontamento; só o último por atividade (`my-activities.repository.ts`, `conveyorNodeWorkload.repository.ts`). Necessário para "Meus apontamentos".
4. Dados de HML: 1.435 apontamentos; evolução só 100% (924) ou nula (511); nenhum valor parcial.

## Validação executada

- `bash -n` em todos os `.sh` de `pipeline/`: OK.
- `python3 -m py_compile` em todos os `.py` de `pipeline/`: OK.
- `sincronia_extra.json`: JSON válido.
- Varredura por caminhos locais (`/home/claude`, `/mnt/user-data`) e credenciais em `docs/treinamento/`: nenhum encontrado.
- Pipeline executado de ponta a ponta no ambiente da sessão (vídeos entregues); a versão parametrizada (`env.sh`) **não** foi reexecutada após a parametrização.
- Build, lint e testes do SGP+: não executados — nenhuma alteração de código-fonte.

## Pendências, riscos e ressalvas

- Validar o pipeline parametrizado em uma máquina real (PG_BIN, LANG, Chromium do Playwright).
- Aguardando avaliação da Tati dos vídeos e do protótipo; depois, spec da tela "Meus apontamentos" com os achados 1–3.
- Vídeo de consulta pendente da implementação da tela; base de partida: snapshot `sgp_pos_video2`.

## Próximo passo recomendado

Abrir PR desta branch para revisão (definir alvo) e, após aprovação da Tati, gerar a spec de "Meus apontamentos".

## Git

- Commit/push: autorizados pelo Gustavo nesta atividade ("crie uma branch a partir da main"). Sem PR, sem merge, sem force-push.
- `git status` final: limpo após o commit (ver resposta da sessão).

Uso/tokens disponíveis: INDISPONÍVEL — a sessão não fornece métrica confiável.
