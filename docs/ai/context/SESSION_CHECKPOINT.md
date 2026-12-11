# SESSION_CHECKPOINT — SGP+ | 11/12/2026

> Handoff para novo chat. Validar os refs e o código antes de qualquer alteração. O checkpoint anterior permanece no histórico Git.

## Identificação e estado

- Repositório: `multivacia/sgp`.
- TASK_ID: `dashboard-drilldown-1.2.8 + avaliacao-rastreabilidade` (continuidade de gestão de apontamentos e pendências).
- Versão da develop: **1.2.7**; versão experimental do Dashboard: **1.2.8**, autorizada pelo usuário. 1.3.0 foi apenas sugestão para histórico, não autorização.
- Branch base: `develop`; último commit funcional: `2aeb9b80ef1f18b18dc04e825c457a2a7ebbf774`. Dashboard experimental em `feature/dashboard-drilldown-1.2.8`, ainda não integrado.
- O commit deste checkpoint é exclusivamente documental. Confirmar o HEAD atual com Git.
- Ambiente local Windows/PowerShell: `C:\Users\gustavoalmeida\Documents\sgp-local`.
- Usuário confirmou `git switch develop`, pull fast-forward, árvore limpa e HEAD funcional 2bba57ff.
- Estado: gestão de apontamentos e pendências integradas na develop, CI verde; Dashboard experimental com PR em rascunho e CI verde, validação funcional local pendente. Não promover sem aceite explícito.

## Branches conferidas antes do checkpoint

| Branch | SHA |
|---|---|
| main | 6407bb780484625b3d418d3a8e953b04b233624c |
| homol | f8873d04ed5ab91f093441638c93fec9f8633bbc |
| develop (código funcional, antes deste checkpoint) | 2aeb9b80ef1f18b18dc04e825c457a2a7ebbf774 |
| feature/dashboard-drilldown-1.2.8 | 01858083cff9452a633f1db85b7e0f68e12de2d6 |
| feature/gestao-apontamentos | 0204c59db5b33a4c603ac5ac682db016c1d8c86a |
| feature/pendencias-producao | 2bba57ffb03ea601f0d9e0756690d25001b7e9ec |
| backup/develop-before-pendencias-producao-2026-12-10 | 192de6c5db9f8fe17efd7ce895ab1e020ba8777a |

Backup confirmado; develop avançou 17 commits até main e depois 11 commits até feature/pendencias-producao, via fast-forward, sem force push. A nova feature nasceu da gestão de apontamentos. Não houve merge em homol/main nem deploy manual.

## CI e correções realizadas

- TS2339 do ExcelJS corrigido na develop em `2aeb9b80ef1f18b18dc04e825c457a2a7ebbf774`: validação por célula `detail.getCell(row, 5).dataValidation` da linha 5 até a última; named range ColaboradoresPendencias e validação STOP preservados. Sem dependências novas.
- CI develop #204: https://github.com/multivacia/sgp/actions/runs/48626702066 — **success**, confirmado em 11/12.
- Dashboard experimental: PR #45 https://github.com/multivacia/sgp/pull/45, aberto, draft, não mesclado.
- Implementação inicial `97842c015927c6496c9dbbc135bbe802147a998b`; CI #205 falhou por token text-rose-400 sem override de contraste. Corrigido para text-rose-300 no commit `5c2758a44d339b43e2fac05ff7f9237d479e9303`; CI #206 success.
- Refinamento operacional em `01858083cff9452a633f1db85b7e0f68e12de2d6`; CI #207 https://github.com/multivacia/sgp/actions/runs/48658663966 — **success**, confirmado em 11/12.
- Log local anterior: build frontend OK; 17 falhas, sendo 1 contraste (corrigida) e 16 relacionadas à indisponibilidade de localStorage no ambiente local. Suspeita de Node mais novo; conferir `node -v` e alinhar à versão Node 22 do CI. Testes direcionados então executados: 13/13 OK; não afirmar que o teste específico novo de backend foi executado pelo CI, conferir script/suite. Homologação integrada e revalidação local continuam pendentes.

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

## Dashboard experimental 1.2.8 — implementado parcialmente

- Branch `feature/dashboard-drilldown-1.2.8` criada a partir da develop 2aeb9b80. Dashboard original preservado; novo item Dashboard com tag Novo, rota `/app/dashboard-novo`.
- Duas formas de navegação para a Bravo avaliar: Navegação gráfica (gráfico muda de nível) e Visão hierárquica (gráfico inicial permanece, lista expandível). Operacional e Gerencial conforme permissões já existentes. Detalhes exigem também `conveyors.create`.
- Hierarquia existente: esteira/OS → tarefa → setor → atividade → apontamento. A navegação estrutural é recurso, NÃO objetivo principal. Objetivo aprovado: gestão à vista da fábrica a qualquer momento; identificar onde agir.
- Refinamento 01858083: rosca inicial operacional por quantidade, oito categorias (rascunho/elaboração, aguardando planejamento, em planejamento, A iniciar, Em andamento, atraso, finalizadas, canceladas). Clique em fatia ou legenda usa mesma seleção. Classificação exclusiva do novo Dashboard, sem alterar shared operationalBucket.ts nem Dashboard anterior. Atraso ainda tem precedência exclusiva; proposta de indicador transversal não aprovada.
- API novo resumo `GET /api/v1/dashboard/operational/drill-summary`; detalhamento `/dashboard/{operational,executive}/drill-down`, 30 esteiras por página; mesma função de classificação do resumo operacional, expandir tudo só na página. Gerencial permanece em barras porque ativas e atrasadas se sobrepõem. Níveis inferiores ainda em barras (saldo de horas abertas; apontamentos por realizado), não transformar todos em pizza sem definir métrica. Saldo zero não deve impedir acesso aos elementos.
- Apontamentos acumulados e coluna No período; saldo por atividade aberta sem compensar excedentes, concluídas/dispensadas sem saldo. Sem migrations ou dependências novas.
- Próximos gráficos discutidos, NÃO implementados: situação das atividades, carga pendente por setor, capacidade × demanda, previsto × realizado, evolução diária, cruzamento dos gráficos e filtros. Categorias de atividades, critérios de capacidade e dados de demonstração eram propostas fictícias, não regras confirmadas.
- Estado A iniciar → Em andamento: transição automática após primeiro apontamento aceito (convencional e Modo Fábrica), inclusive conclusão sem minutos adicionais no fluxo kiosk quando permitido. Não há transição manual direta no conjunto oficial. Em andamento significa execução registrada, não trabalho ativo em tempo real. Ver `conveyorAssignments.service.ts` ~707–716, `production-time-entries.service.ts` ~309–343, `conveyorOperationalStatus.ts` ~53–79.

## Filtro por período — diagnóstico, sem correção ainda

- Dashboard original: `listConveyorsForDashboard` consulta todas as esteiras não excluídas, sem datas. Operacional filtra horas realizadas no período, não contagem por situação; gerencial filtra finalizadas por completed_at, não ativas/atrasadas. Novo resumo operacional também não recebe datas; detalhes usam período para horas e finalização gerencial.
- `src/lib/dashboard/dashboardDateRange.ts`: fallback fixo 01/10/2026 a 20/10/2026; proposta de primeiro dia do mês corrente até hoje (SP), quando não houver preferência válida.
- Dois conceitos explicados ao usuário: (1) situação atual da fábrica + recorte de encerramentos (abertas atuais inclusive anteriores; finalizadas/canceladas pela data de encerramento no intervalo; uma esteira criada após o fim do período também aparece se atualmente aberta); (2) fotografia histórica na data final selecionada, reconstruindo o status daquele instante, sem acontecimentos posteriores. Preferência sugerida pelo assistente para operacional: cenário 1; não houve aprovação explícita da regra final/implementação dos filtros nos dois dashboards. Refinar antes de alterar.
- A abrangência previamente discutida para Bravo (ativas do mês + anteriores ainda abertas) deve ser reconciliada com o significado de períodos passados. Não tratar uma fotografia histórica como se fosse situação atual filtrada por criação.

## Histórico e rastreabilidade — PRIORIDADE PARA A PRÓXIMA CONVERSA (auditoria somente leitura)

- Usuário demonstrou preocupação explícita com a ausência de registro específico da transição A_INICIAR → EM_ANDAMENTO. Não confundir estado operacional correto com cobertura da auditoria. Identificar lacunas com evidências, sem presumir que todos os fluxos estejam deficientes.
- Infra disponível: PostgreSQL 18 local na VPS HostGator, Node/PM2, React/Nginx; produção e HML segregadas conforme configuração anteriormente informada (PROD sgp_prod porta 5433, HML sgp_homol porta 5434; validar no ambiente se necessário). Nenhuma aferição direta de CPU/RAM/disco nem acesso à base executada neste diagnóstico. Não afirmar capacidade real confirmada.
- Migration 0026: `conveyor_operational_events` com previous_value/new_value, occurred_at/created_at, created_by, source, metadata_json, idempotency_key e índices por esteira/tipo/nó e data. Tipos atuais em `conveyor-operational-events.types.ts`: atraso entrada/saída, conclusão/reabertura/dispensa/restauração de atividade, apontamento fora de sequência, retornos backlog/planejamento, alteração/inclusão estrutural, arquivamento/desarquivamento e nota manual. Não existe tipo genérico de mudança de status da esteira nessa lista.
- Evidência concreta: `updateConveyorOperationalStatus` em `conveyors.repository.ts` ~551–609 altera operational_status, completed_at, canceled_at, updated_at. `servicePatchConveyorStatus` em `conveyors.service.ts` ~460–535 chama atualização e detecta transição de atraso, não grava evento genérico de status. `serviceCreateConveyorTimeEntry` em `conveyorAssignments.service.ts` ~707–716 e `serviceCreateProductionTimeEntry` ~309–343 atualizam A_INICIAR → EM_ANDAMENTO sem evento explícito dessa transição nos trechos inspecionados. Confirmar cobertura indireta/triggers e demais caminhos antes de concluir auditoria.
- `conveyor-lifecycle.service.ts` grava retornos ao backlog/planejamento, com anterior/novo na mesma transação. `admin_audit_events` (migration 0012) guarda eventos administrativos, inclusive certas correções/exclusões de apontamentos; verificar granularidade, abrangência e transacionalidade de cada fluxo. `conveyor_nodes`, alocações e apontamentos têm created_at/updated_at/deleted_at; timestamps isolados não equivalem a histórico de versões. entry_at é data de realização, distinta da data de registro e de mudança de status. Kiosk pode concluir sem apontamento de minutos; não inferir início histórico apenas do primeiro entry_at.
- Migration 0042 normaliza estados legados; 0054 introduz canceled_at com backfill aproximado por updated_at para cancelamentos anteriores. completed_at pode ser limpo em transições; não assumir que representa histórico completo. Alterações retroativas e exclusões podem alterar métricas calculadas hoje em relação às registradas na época.
- Auditoria proposta: mapear criação/exclusão de esteiras, todos os status, prazos, prioridades, planejamento (publicação/revisão), alocações, estrutura/quantidades/tempos previstos, apontamentos convencionais/kiosk/extraesteira (criação/edição/remoção), conclusão/reabertura/dispensa/restauração de atividades, finalização/cancelamento/arquivamento. Para cada operação: origem/endpoint, caminho de serviço/repositório/SQL, tabela/evento, anterior/novo, ator, data de ocorrência e registro, justificativa se aplicável, atomicidade/idempotência e testes, lacuna e impacto. Distinguir evidência direta de inferência; verificar todas as migrations e triggers; avaliar se histórico resiste a soft/hard delete e restore.
- Prioridade: entregar matriz de cobertura e riscos, proposta incremental e impacto na infraestrutura; sem criar migration, código, branch funcional, deploy ou alterar banco antes de aprovação. Aproveitar estruturas existentes se adequadas; avaliar registro transacional e baseline verificável a partir de uma data de corte. Não inventar passado nem prometer reconstrução exata quando faltam eventos.
- Histórico futuro do ciclo de vida: complexidade baixa/média; fotografia por data: média; histórico analítico completo: alta. 1.3.0 apenas sugestão. Eventual backfill por backups: estratégia documentada em `docs/backup-restore-runbook.md` (03h SP, VPS/OneDrive, backup pré-deploy PROD); disponibilidade/integração dos arquivos não conferida. Backups podem recuperar pontos discretos em base isolada, não transições entre snapshots. Nunca restaurar sobre PROD para consulta histórica. Deploys HML/PROD desabilitam migrations automáticas; eventual migration deve ter plano e autorização explícitos.
- Referências: `server/migrations/{0005_conveyors_and_nodes,0006_conveyor_assignees_and_time_entries,0012_admin_audit_events,0026_conveyor_operational_events,0042_conveyor_operational_status_lifecycle,0054_conveyors_canceled_at}.sql`; `server/src/modules/conveyors/operational-events/`, `admin-audit/`, `conveyors.service.ts`, `conveyor-lifecycle.service.ts`, `conveyorAssignments.service.ts`, `production/production-time-entries.service.ts`; `docs/backup-restore-runbook.md`; `.github/workflows/{deploy-hml,deploy-hostgator-vps}.yml`.

## Arquivos de referência

- `src/features/gestor/GestaoApontamentosPage.tsx`
- `server/src/modules/manager-time-entries/`
- `server/src/modules/conveyors/conveyor-step-operational.service.ts`
- `src/features/production-pending/ProductionPendingPage.tsx`, `PendingPeopleChecklist.tsx`, `summarizeSelectedPendingPeople.ts`
- `server/src/modules/production-pending/production-pending.{service,routes,export}.ts`
- `src/lib/shell/app-nav-config.ts`, `src/routes/AppRoutes.tsx`, `app-version.json`
- Testes: `server/src/tests/{manager-time-entries,production-pending}.test.ts`, `time-entry-managerial-edit.integration.test.ts`, testes de tema/menu/checklist/sumarização.

## Validação e próximos passos

1. Ler este checkpoint, conferir refs/CI/PR #45. TS2339 já corrigido. Priorizar auditoria de rastreabilidade em modo somente leitura; não confundir com autorização de implementação.
2. Na pasta local: `git fetch origin --prune`; `git switch develop`; `git pull --ff-only origin develop`; `git status`.
3. Executar `npm run server:build`, `npm run verify:deploy` e testes específicos: `npm run server:test -- production-pending manager-time-entries time-entry-managerial-edit`. Testes de integração podem exigir banco local de teste isolado.
4. Iniciar backend `npm run server:dev` e frontend `npm run dev` em terminais separados. Não há migrations ou dependências novas nesta entrega.
5. Homologar as duas telas, os três temas, a remoção/reabertura e o Excel. Para Dashboard, na branch experimental: git fetch origin --prune; git switch feature/dashboard-drilldown-1.2.8; git pull --ff-only origin feature/dashboard-drilldown-1.2.8; npm run server:test -- dashboard-drilldown; npm test -- dashboardDrillDownModel lightThemeContrast app-nav-config; npm run verify:deploy. Registrar resultados e corrigir falhas após autorização; só depois solicitar aceite para próxima promoção.

## Guardrails

- NÃO alterar main/homol, VPS ou banco de produção sem autorização explícita e específica.
- Workflows atuais: push develop aciona verificação; deploy HML por push homol e PROD por push main, além de gatilhos manuais. Não disparar deploy manual nem alterar workflows neste handoff.
- Após aceite e CI verde, seguir develop → homol → main, com aprovação explícita em cada promoção. Nunca promover automaticamente.
- Sem force push; verificar SHAs e backup antes de integrar; não repetir perguntas já respondidas.
- Nenhuma autorização para implementar auditoria/histórico, corrigir filtro por período ou modificar regras de negócio foi dada nesta conversa. Checkpoint documental autorizado em develop; não integrar PR #45.
- Janela de contexto: percentual exato indisponível; iniciar novo chat com este documento.
