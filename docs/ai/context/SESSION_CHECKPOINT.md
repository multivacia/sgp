# SESSION_CHECKPOINT — SGP+ | 10/12/2026

> Handoff para novo chat. Validar os refs e o código antes de qualquer alteração. O checkpoint anterior permanece no histórico Git.

## Identificação e estado

- Repositório: `multivacia/sgp`.
- TASK_ID: `gestao-apontamentos + pendencias-producao`.
- Versão solicitada: **1.2.7** (manter; não renumerar sem autorização).
- Branch de trabalho: `develop`; último commit funcional: `2bba57ffb03ea601f0d9e0756690d25001b7e9ec`.
- O commit deste checkpoint é exclusivamente documental. Confirmar o HEAD atual com Git.
- Ambiente local Windows/PowerShell: `C:\Users\gustavoalmeida\Documents\sgp-local`.
- Usuário confirmou `git switch develop`, pull fast-forward, árvore limpa e HEAD funcional 2bba57ff.
- Estado: implementação integrada na develop; homologação completa pendente. **CI falhou — não promover.**

## Branches conferidas antes do checkpoint

| Branch | SHA |
|---|---|
| main | 6407bb780484625b3d418d3a8e953b04b233624c |
| homol | f8873d04ed5ab91f093441638c93fec9f8633bbc |
| develop (código funcional) | 2bba57ffb03ea601f0d9e0756690d25001b7e9ec |
| feature/gestao-apontamentos | 0204c59db5b33a4c603ac5ac682db016c1d8c86a |
| feature/pendencias-producao | 2bba57ffb03ea601f0d9e0756690d25001b7e9ec |
| backup/develop-before-pendencias-producao-2026-12-10 | 192de6c5db9f8fe17efd7ce895ab1e020ba8777a |

Backup confirmado; develop avançou 17 commits até main e depois 11 commits até feature/pendencias-producao, via fast-forward, sem force push. A nova feature nasceu da gestão de apontamentos. Não houve merge em homol/main nem deploy manual.

## BLOQUEIO — primeira ação no próximo chat

CI Verify deploy readiness, push de 2bba57ff, **failure**:
- Run: https://github.com/multivacia/sgp/actions/runs/48624213998
- Job: 149430382895; instalação de dependências concluída; etapa `npm run verify:deploy` falhou.
- Erro exato: `src/modules/production-pending/production-pending.export.ts(168,12): error TS2339: Property 'dataValidations' does not exist on type 'Worksheet'.`
- Investigar API tipada do ExcelJS instalado (ex.: atribuir `cell.dataValidation` para E5 até a última linha), mantendo lista suspensa e named range. Não mascarar com any nem remover a validação.
- Corrigir apenas na develop ou branch específica baseada nela; rodar build backend, testes relevantes e verificação completa. Não presumir que corrigir esse erro resolve todos os demais.
- Este checkpoint não corrige o erro. Não há aceite para promover a versão.

## Gestão de Apontamentos — implementada

- Rota `/app/gestao/apontamentos`; menu Gestão; tag Novo; tema global.
- Colaborador obrigatório; OS opcional; datas inicial/final. Esteira e extraesteira; listagem paginada.
- Correção: minutos e, quando aplicável, quantidade executada; justificativa obrigatória; permissão `time_entries.edit_any`.
- Remoção: soft delete, justificativa obrigatória, permissão `time_entries.delete_any`, auditoria transacional e proteção contra concorrência.
- Atividade concluída: decisão explícita manter concluída ou reabrir; reabertura na mesma transação, evento operacional existente e permissão `conveyors.create`; não reabrir esteira finalizada/cancelada pela tela.
- Usuário validou remoção e reflexo na Evolução das Esteiras antes da evolução de reabertura. Validar novamente os fluxos integrados, incluindo rollback e extraesteira.
- Regra anterior de remoção pelo próprio colaborador preservada.
- Consultas de horas auditadas no código: jornada, dashboard, planejamento, agenda, Modo Fábrica e evolução excluem removidos. Análises ARGOS persistidas podem ficar desatualizadas; dashboard de horas extraesteira é evolução futura, fora do escopo atual.

## Pendências de Produção — implementada

- Rota `/app/gestao/pendencias-producao`; menu Gestão; tag Novo nas duas funcionalidades.
- Três abas: Resumo Geral, Por Colaborador, Atividades Pendentes; indicadores, filtro OS/situação/distribuição, detalhamento e paginação.
- Padrão: esteiras A iniciar/Em andamento, independentemente do mês; opção de incluir planejamento.
- Saldo por atividade: max(previsto unitário × quantidade prevista − horas realizadas acumuladas, 0). Não compensar excedentes entre atividades. Excluir concluídas/dispensadas e apontamentos removidos; reabertas com saldo positivo entram.
- Designação direta única = distribuída; sem designação ou múltiplos colaboradores = a distribuir. Rateio de múltiplos ainda não definido; não duplicar carga.
- Por Colaborador: checklist de ativos, inclusive sem pendências; inicialmente todos marcados; busca sem acentos, selecionar/desmarcar todos, atualização imediata dos totais. Seleção vazia explícita = nenhum; null = todos. Grupos de distribuição selecionáveis. Filtro local da aba, não altera indicadores gerais nem Excel.
- Excel: `Bravo_Pendencias_Consolidadas.xlsx` conforme modelo do usuário, três abas, seis colunas no detalhe, fórmulas, duração [h]:mm, cabeçalhos, totais, filtros e dropdown de colaboradores; dados atuais e filtros principais. Alterações offline não gravam no SGP+. Não repetir valores históricos do modelo de 25/11/2026.
- Validar equivalência visual e funcional do Excel original, fórmulas recalculadas, totais com múltiplas OS, casos sem pendências e seleção múltipla. Arquivo de referência foi anexado no chat anterior; recuperar o original se necessário.

## Arquivos de referência

- `src/features/gestor/GestaoApontamentosPage.tsx`
- `server/src/modules/manager-time-entries/`
- `server/src/modules/conveyors/conveyor-step-operational.service.ts`
- `src/features/production-pending/ProductionPendingPage.tsx`, `PendingPeopleChecklist.tsx`, `summarizeSelectedPendingPeople.ts`
- `server/src/modules/production-pending/production-pending.{service,routes,export}.ts`
- `src/lib/shell/app-nav-config.ts`, `src/routes/AppRoutes.tsx`, `app-version.json`
- Testes: `server/src/tests/{manager-time-entries,production-pending}.test.ts`, `time-entry-managerial-edit.integration.test.ts`, testes de tema/menu/checklist/sumarização.

## Validação e próximos passos

1. Ler este checkpoint, conferir branches/CI e corrigir TS2339.
2. Na pasta local: `git fetch origin --prune`; `git switch develop`; `git pull --ff-only origin develop`; `git status`.
3. Executar `npm run server:build`, `npm run verify:deploy` e testes específicos: `npm run server:test -- production-pending manager-time-entries time-entry-managerial-edit`. Testes de integração podem exigir banco local de teste isolado.
4. Iniciar backend `npm run server:dev` e frontend `npm run dev` em terminais separados. Não há migrations ou dependências novas nesta entrega.
5. Homologar as duas telas, os três temas, a remoção/reabertura e o Excel. Registrar resultados e corrigir falhas; só depois solicitar aceite para próxima promoção.

## Guardrails

- NÃO alterar main/homol, VPS ou banco de produção sem autorização explícita e específica.
- Workflows atuais: push develop aciona verificação; deploy HML por push homol e PROD por push main, além de gatilhos manuais. Não disparar deploy manual nem alterar workflows neste handoff.
- Após aceite e CI verde, seguir develop → homol → main, com aprovação explícita em cada promoção. Nunca promover automaticamente.
- Sem force push; verificar SHAs e backup antes de integrar; não repetir perguntas já respondidas.
- Janela de contexto: percentual exato indisponível; iniciar novo chat com este documento.
