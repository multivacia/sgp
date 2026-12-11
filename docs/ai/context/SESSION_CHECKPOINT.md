# SESSION_CHECKPOINT — SGP+ | 11/12/2026 (17h15, SP)

> Handoff para novo chat. Validar refs e evidências antes de qualquer alteração. Este checkpoint substitui o estado anterior, preservado no histórico Git. Registra a auditoria de confiabilidade (rastreabilidade + indicadores), suas limitações e decisões pendentes; não autoriza implementação.

## Identificação e estado

- Repositório: `multivacia/sgp`.
- TASK_ID: `auditoria-confiabilidade-sgp + previsibilidade-atividades + revisao-ci-cd`.
- Branch de referência: `develop`, versão **1.2.8**, commit funcional auditado `014717f096a828bfb208236efb3e28d9a254b474`. PR #45 já integrado em 11/12/2026 às 00h52 SP; CI #209 success. Merge ocorreu antes da revisão do CI/CD, não foi executado pela assistência nesta conversa.
- Main e homol permanecem em 1.11.0 (app-version.json); divergência de ordenação SemVer entre 1.11.0 e 1.2.8 permanece pendente, não renumerar. 1.3.0 apenas sugestão anterior, sem autorização.
- Ambiente local Windows/PowerShell: `C:\Users\gustavoalmeida\Documents\sgp-local`. Última evidência local: branch feature/dashboard-drilldown-1.2.8, HEAD 01858083, árvore limpa, versão 1.2.8. Não presumir que o usuário já mudou para develop.
- Gestão de Apontamentos, Pendências de Produção e Dashboard experimental 1.2.8 integrados à develop. Validação funcional completa local e HML ainda pendente. Não promover.
- Única autorização de escrita atual: atualizar este checkpoint documental na develop. Nenhuma mudança funcional, de versão, workflow, infraestrutura ou banco autorizada. Push documental aciona CI, não deploy, segundo workflows examinados.

## Branches conferidas (estado atual e referências históricas)

| Branch | SHA |
|---|---|
| main | 6407bb780484625b3d418d3a8e953b04b233624c |
| homol | f8873d04ed5ab91f093441638c93fec9f8633bbc |
| develop (código funcional auditado, antes deste checkpoint) | 014717f096a828bfb208236efb3e28d9a254b474 |
| develop (base histórica antes do PR #45) | 2aeb9b80ef1f18b18dc04e825c457a2a7ebbf774 |
| feature/dashboard-drilldown-1.2.8 | 01858083cff9452a633f1db85b7e0f68e12de2d6 |
| feature/gestao-apontamentos | 0204c59db5b33a4c603ac5ac682db016c1d8c86a |
| feature/pendencias-producao | 2bba57ffb03ea601f0d9e0756690d25001b7e9ec |
| backup/develop-before-pendencias-producao-2026-12-10 | 192de6c5db9f8fe17efd7ce895ab1e020ba8777a |

Backup confirmado; develop avançou 17 commits até main e depois 11 commits até feature/pendencias-producao, via fast-forward, sem force push. A nova feature nasceu da gestão de apontamentos. Não houve merge em homol/main nem deploy manual.

## CI e correções realizadas

- TS2339 do ExcelJS corrigido na develop em `2aeb9b80ef1f18b18dc04e825c457a2a7ebbf774`: validação por célula `detail.getCell(row, 5).dataValidation` da linha 5 até a última; named range ColaboradoresPendencias e validação STOP preservados. Sem dependências novas.
- CI develop #204: https://github.com/multivacia/sgp/actions/runs/48626702066 — **success**, confirmado em 11/12.
- Dashboard experimental: PR #45 https://github.com/multivacia/sgp/pull/45, fechado e integrado à develop. CI pós-merge #209: https://github.com/multivacia/sgp/actions/runs/48709013421 — completed/success, reconfirmado nesta atualização.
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

## Dashboard experimental 1.2.8 — integrado, evolução funcional pendente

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
- Decisão aprovada pelo usuário: nesta fase, visão **atual da fábrica**, não fotografia histórica. A proposta apresentada e aceita como direção inclui primeiro dia do mês corrente até hoje (SP), abertas atuais inclusive anteriores, encerramentos no período, horas no período e acumuladas separadas, saldo atual. A implementação e os critérios finos ainda requerem validação; não pressupor que a persistência do último período tenha sido formalmente aprovada. O print mostrou 01/10 a 31/10, consistente com preferência salva na chave `sgp.dashboard.period`; fallback fixo termina em 20/10.
- A abrangência previamente discutida para Bravo (ativas do mês + anteriores ainda abertas) deve ser reconciliada com o significado de períodos passados. Não tratar uma fotografia histórica como se fosse situação atual filtrada por criação.

## Histórico e rastreabilidade — contexto técnico anterior (complementado pela auditoria abaixo)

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

## Direção de negócio aprovada e limites

- SGP+ é gestão de produção; financeiro, custos, faturamento, rentabilidade e contabilidade estão **fora do escopo**. Pensar no proprietário da empresa: decisões operacionais, prazos, capacidade e desempenho.
- O usuário quer antecipar desvios, não somente exibir gráficos ou informar atrasos consumados. Backend deve controlar os cálculos; telas são consumidoras. Começar por atividade, depois jornada diária de colaborador, setor e somente mais adiante esteira completa.
- Exemplo do usuário: colaborador A tem cinco atividades planejadas para hoje; atividade concluída no previsto = OK; concluída com menos esforço = ganho; atividade em curso com horas consumidas superiores à evolução física = risco. Distinguir cumprimento de data/planejamento de consumo de tempo e produtividade; não inventar percentuais de progresso. Nenhuma fórmula preditiva/limiar aprovado.
- Auditoria ampliada para dois eixos: rastreabilidade dos dados e integridade dos indicadores. Usuário autorizou somente itens 7.1–7.5: inventário técnico, auditoria de rastreabilidade, catálogo de fórmulas e consumidores, identificação de lacunas/divergências, validação de regras de negócio com ele. Testes novos, correções, migrations e deploy não autorizados.
- Gestão preventiva: determinística, explicável, auditável e dentro do backend existente; reaproveitar PostgreSQL, funções compartilhadas, eventos e planejamento. Sem microsserviços ou IA generativa necessária.

## Auditoria de confiabilidade — evidências e limites (11/12/2026)

Base de código fixada no merge 014717f096a828bfb208236efb3e28d9a254b474. Dump fornecido pelo usuário: sgp_prod_20261210.dump (produção mascarada, fotografia de 10/12). Números abaixo são resultados registrados no relatório desta conversa; não foram recalculados nesta atualização documental. Não anexar dump, registros individuais, hashes, PINs, tokens ou dados pessoais ao repositório. Verificar a equivalência do mascaramento e reproduzir contagens em ambiente isolado antes de certificá-las.

Inventário: 54 migrations listadas (principais lidas; varredura integral interrompida pelo limite de chamadas GitHub), 34 tabelas extraídas no relatório anterior, 90 esteiras, 4.633 nós, 2.835 atividades, 3.439 alocações, 20 colaboradores (10 ativos não excluídos), 1.389 apontamentos de esteira (1.379 válidos), 691 extraesteira, 2.388 eventos operacionais, 72 administrativos, 140 planos semanais e 8.491 itens (1.027 ativos e 7.464 históricos). Inclui registros históricos/excluídos conforme indicado. Dump não restaurado; testes automatizados lidos, não executados; não aferida infra; schema integral/triggers e consumidores secundários ainda não certificados.

### Matriz de rastreabilidade — achados principais

| Operação | Cobertura observada | Persistência / evento / integridade | Risco e adequação |
|---|---|---|---|
| Criação de esteira | Ausente como evento específico no caminho lido | Cabeçalho/nós/alocações, transação; sem snapshot inicial dedicado | Alta; baixa |
| Exclusão de esteira | Ausente como evento; perda possível | DELETE físico transacional; FK eventos em cascata; dependências ativas bloqueiam alguns casos | Crítica; média |
| Status manual/finalização/cancelamento | Insuficiente | operational_status, completed_at/canceled_at, updated_at; sem evento genérico anterior/novo/ator; eventual evento atraso separado | Alta; baixa/média |
| A iniciar → Em andamento | Sem evento específico | Atualização na transação do apontamento convencional/produção | Alta; baixa/média |
| Retornos backlog/planejamento | Boa, não certificada | Evento anterior/novo, ator, data, justificativa; mesma transação do status; evento de atraso posterior ao commit | Média; baixa |
| Prazo/prioridade | Parcial | MANUAL_NOTE com campos e motivo fora da elaboração quando aplicável, sem valores anteriores/novos completos; atraso eventual na TX | Alta; baixa/média |
| Planejamento semanal | Parcial | DRAFT/PUBLISHED, autor/data publicação, revisão preserva publicado e arquiva anterior na TX; rascunho pode perder itens por DELETE | Alta; média |
| Plano individual da esteira | Parcial | Persistência de itens e alterações transacionais; não demonstrado versionamento integral | Alta; média |
| Alocação | Indireta | Inserção e soft delete; sem evento específico de mudança/ator/motivo no caminho direto | Alta; baixa/média |
| Tempo/quantidade prevista e estrutura | Parcial | CONVEYOR_STRUCTURE_UPDATED com IDs, ator/data e motivo quando aplicável, sem diffs completos; TX; inclusão tardia tem evento/idempotência | Alta; média |
| Apontamento convencional/produção | Indireta | Registro de colaborador, data realização/gravação, minutos/quantidade; TX; eventos específicos de exceção/conclusão, não criação normal | Média/alta; baixa/média |
| Apontamento em nome de outro | Boa com limites | time_entry_created_on_behalf, ator/alvo/razão/ID, TX; sem snapshot integral | Média; baixa |
| Apontamento extraesteira | Indireta na criação | Registro próprio; edição/exclusão gerencial com auditoria e TX | Média; baixa |
| Correção gerencial | Boa | time_entry_edited_by_manager, ator/alvo/motivo/campo/anterior/novo, TX e controle de concorrência | Baixa/média; baixa |
| Exclusão gerencial | Boa com limites | Soft delete, ator/motivo/ID, TX, reabertura opcional atômica; depende da linha excluída para conteúdo completo | Média; baixa |
| Exclusão própria | Indireta | Soft delete; sem trilha administrativa equivalente no caminho próprio | Média; baixa |
| Conclusão/reabertura | Boa | Estado, data/ator, anterior/novo, eventos específicos e TX; conclusão registra previsto/realizado | Baixa/média; baixa |
| Dispensa/restauração | Boa | Eventos, razões, ator/data, lock/TX/idempotência | Baixa/média; baixa |
| Arquivamento/desarquivamento manual | Boa | Evento seção anterior/nova, ator/data, lock/TX; virada automática do mês é regra derivada | Baixa/média; baixa |

Boa = mecanismos verificados no código, não certificação em execução. Complexidade qualitativa. Riscos AUD-01 a AUD-08: cascata/imutabilidade; transições; prazo; estimativas/estrutura; alocação; planejamento; exclusão própria; proteção da trilha. Migration 0026 também prevê GRANT SELECT/INSERT/UPDATE/DELETE para sgp_app quando role existe; não afirmar ACL real sem conferir. Migration 0054 tem backfill aproximado de canceled_at por updated_at. Não fabricar eventos pretéritos.

Evidências do relatório no dump: 1.098 eventos fora de sequência, 1.066 conclusão, 103 alteração estrutural (85 com justificativa na metadata), 50 inclusão estrutural, 37 retorno backlog, 22 retorno planejamento, 9 reabertura, 3 nota manual; total 2.388 (2.387 com usuário associado). Três correções gerenciais e dez exclusões gerenciais. 120 planos publicados arquivados e 20 vigentes. Nenhum evento atraso/dispensa/restauração/arquivamento/desarquivamento observado; ausência no dump não prova ausência de implementação ou ocorrência histórica.

Referências:
- `server/migrations/0012_admin_audit_events.sql`, `0026_conveyor_operational_events.sql`, `0034_operational_work_plans.sql`, `0049_operational_work_plan_revision.sql`, `0054_conveyors_canceled_at.sql`.
- `server/src/modules/conveyors/conveyors.service.ts` (461–528 status, 725–882 criação, 1032–1096 dados, 1348–1368 estrutura, 1464–1495 exclusão); `conveyors.repository.ts` (948–1005 exclusão/dependências); `conveyorAssignments.service.ts` (128–247 alocação, 689–752 apontamento, 912–977 delegação, 1039–1305 gestão); `conveyor-lifecycle.service.ts`, `conveyor-step-operational.service.ts`, `conveyor-step-abort.service.ts`, `conveyor-panel-archive.service.ts`, `conveyor-structure-append.service.ts`.
- `server/src/modules/operational-planning/operational-planning.{service,repository}.ts`; `conveyor-operational-plan/`; `manager-time-entries/`; `production/production-time-entries.service.ts`.
- Testes lidos: conveyors.delete.test.ts (inclusive exclusão com evento/ARGOS), time-entry-managerial-edit.integration.test.ts (falha auditoria → rollback), operational-planning.revision.test.ts, conveyor-lifecycle-return.integration.test.ts, conveyor-step-completion.integration.test.ts, conveyor-step-abort.idempotency.unit.test.ts, conveyors-panel-history.integration.test.ts.

### Indicadores — achados e consumidores

| ID | Achado | Evidência / efeito | Prioridade |
|---|---|---|---|
| IND-01 | Parser de prazo incompatível com dados | estimated_deadline armazena composição textual Início previsto/Fim previsto. Relatório: 74 prazos não nulos, 0 reconhecidos pelo parser atual; 30 esteiras abertas (20 início+fim, 3 só início, 7 sem prazo); 12 com fim anterior a 11/12 versus 0 pelo parser. Confirmar formato não alterado pelo mascaramento e semântica de fim previsto antes de corrigir. | Crítica |
| IND-02 | Duas regras de atraso | Dashboard/Painel usam dia civil local, prazo ultrapassado e não encerrada; eventos usam instante, prazo válido e saldo pendente > 0. Divergência de fuso e interpretação. | Alta |
| IND-03 | Eficiência parcial | computeTimeEfficiencyMetrics usa previsto/realizado mesmo incompleta, isPartial=true; teste 30/15 prevê MAIS_RAPIDO 200%. 116 abertas com horas (35 abaixo, 14 iguais, 67 acima do previsto), segundo relatório. Não interpretar como ganho efetivo. | Alta |
| IND-04 | Pendências omite atividade aberta sem saldo positivo | buildPendingReport exclui COMPLETED/ABORTED e remainingMinutes<=0. Relatório: 803 abertas elegíveis na produção; 700 exibíveis, 81 com orçamento esgotado, 22 sem previsto positivo, 103 omitidas (12,8%). Regra correta para saldo positivo, insuficiente como inventário de trabalho. | Crítica |
| IND-05 | Concluída pode manter saldo matemático | Evolução usa max(previsto-realizado,0), sem zerar COMPLETED como faz workload. Relatório: 151 concluídas em esteiras abertas com 76h15 de diferença positiva. Não assumir ganho se faltam apontamentos. | Alta |
| IND-06 | Evolução confundida com consumo | progressPercent=realizado/previsto; ARGOS completionRatio limitado a 1, pode atingir 100% sem conclusão; sem análises ARGOS persistidas no dump. | Alta |
| IND-07 | Quantidade executada não basta | 2.816 de 2.835 atividades com quantidade prevista 1; 111/116 abertas com apontamentos atingiram/superaram quantidade prevista mas continuam abertas; dialog produção inicia quantidade em 1. Investigar prática, não imputar erro ao colaborador. | Alta |
| IND-08 | Percentual físico já existe | migration 0046 session_completion_pct (0–100, avaliação subjetiva); API e KioskActivityCard enviam campo. Relatório: 0/1.379 válidos preenchidos, todos entry_mode manual; investigar cobertura dos canais e motivo. Não criar novo campo sem avaliar reaproveitamento. | Alta |
| IND-09 | Período Dashboard | fallback outubro fixo, preferência localStorage, resumo operacional ignora datas nas contagens; separar fotografia atual e recorte de encerramentos/horas. | Alta |
| IND-10 | Planejamento diário | itens com data/ordem/colaborador/minutos, plano publicado, revisões, capacidade nominal 480 min; dump planejamento 30/07–27/11 e apontamentos até 10/12, sem override individual. Ausência de plano não é descumprimento. | Alta |
| IND-11 | Execução fora de sequência | relatório: 1.091/1.379 válidos (79,1%); causa ainda não comprovada. | Investigar |

Outras conciliações reportadas: 90 cabeçalhos com total previsto compatível com atividades ativas; 1.055 atividades ativas concluídas com evento; nenhum apontamento válido ou evento operacional com nó inexistente; 5 apontamentos válidos ligados a nós inativos/fora do conjunto ativo; 139 atividades ativas concluídas sem minutos. Investigar permissões/semântica antes de classificar como inconsistência. 1.374 apontamentos com quantidade positiva, 3 zero, 2 nula.

Fórmulas: tempo previsto unitário × quantidade; realizado soma minutos não excluídos; saldo orçamentário max(previsto-realizado,0), excedente max(realizado-previsto,0); eficiência atual previsto/realizado, não prova trabalho físico; capacidade nominal padrão/override; ocupação planejada planejado/capacidade. Diferenciar saldo orçamentário, trabalho pendente, esforço restante estimado, consumo de tempo, progresso físico, eficiência efetiva/projetada, aderência ao planejamento e atraso. Não aplicar mudança global sem mapa de consumidores. Planejamento pode usar execução acumulada por atividade, não exclusivamente colaborador/dia. Minha Jornada mede cobertura de tempo, não produtividade.

Referências de código:
- `server/src/shared/operationalBucket.ts` 30–57, `src/lib/backlog/operationalBuckets.ts`, `server/src/modules/conveyors/operational-events/conveyor-delay-state.ts` 35–62; `dashboard/dashboard.repository.ts`, `dashboard/dashboard-drilldown.service.ts`.
- `server/src/shared/conveyorProgressMetrics.ts` 70–163, `server/src/modules/conveyor-progress/conveyor-progress.service.ts` 137–172, `server/src/tests/conveyor-progress-metrics.test.ts` 131–147.
- `server/src/modules/production-pending/production-pending.service.ts` 31–44 e 68–104; `conveyors/conveyorNodeWorkload.service.ts`; `conveyors/health/conveyor-health.snapshot-builder.ts`.
- `server/src/shared/activityOperationalQuantity.ts`, `server/migrations/0044_conveyor_time_entry_executed_quantity.sql`, `0046_kiosk_time_entry_fields.sql`, `src/features/kiosk/KioskActivityCard.tsx`, `src/features/production/ProductionTimeEntryDialog.tsx`, `production/production-time-entries.schemas.ts`.
- `operational-planning/buildCapacityByCollaboratorDay.ts`, `operational-journey/operational-journey.service.ts`, `my-work-queue/my-work-queue.service.ts`, `server/src/shared/coberturaTempo.ts`. Consumidores: Dashboard antigo/novo, Evolução, Pendências, Planejamento/Agenda, Minha Jornada/Fila, Painel Operacional, Modo Fábrica, ARGOS. Revisar consumidores secundários antes de alterar.

## CI/CD — revisão somente leitura e pendências

- Três workflows idênticos nas branches examinadas: `.github/workflows/verify-deploy.yml` (push/PR develop, homol, main); `deploy-hml.yml` (push homol + manual); `deploy-hostgator-vps.yml` (push main + manual). Develop só CI, não deploy; sem promoção automática entre branches nos workflows lidos.
- CI e CD independentes em homol/main: deploy pode ocorrer antes do sucesso do CI. Branches retornaram protected=false, rulesets vazias; endpoint administrativo proteção 403, confirmar no painel. Manual sem guard explícito do ref; deploy faz fetch/reset origin/branch, não SHA validado, metadata deriva GITHUB_SHA do runner. Sem rollback automático nem verificação obrigatória de migrations pendentes.
- CI Node 22: verify:deploy inclui build/test frontend, build server e subconjuntos operational-planning, my-work-queue, conveyorActivitySequence; não toda suíte backend, não inclui explicitamente dashboard-drilldown, não provisiona PostgreSQL de teste nem lint explícito. Testes de integração usam skipIf quando banco indisponível. Verde não equivale à certificação.
- Preservar: backup pré-deploy PROD com abort em falha, SSH separado e known_hosts, backup frontend, health check, concorrência por ambiente, migrations intencionalmente manuais.
- Proposta NÃO aprovada para implementação: exigir CI antes de merge/deploy, proteger branches, publicar SHA exato, separar autorização de merge main da autorização de deploy PROD, ampliar testes e banco de teste isolado, rollback, versionamento. Revisar segurança antes de publicar adequações. Sem alterar workflow nesta etapa.

## Decisões de negócio pendentes (etapa 7.5)

| ID | Decisão a validar com usuário | Proposta inicial, não aprovada como regra |
|---|---|---|
| D01 | O que representa prazo da esteira? | Confirmar Fim previsto, fuso e granularidade (data/horário), compatibilidade do formato e mascaramento |
| D02 | O que é atividade pendente? | Aberta enquanto não concluída/dispensada, independentemente do saldo |
| D03 | Quando reconhecer ganho? | Conclusão com dados suficientes e referência adequada |
| D04 | Como avaliar incompleta? | Consumo x evolução confiável, não ganho definitivo; dados insuficientes explícitos |
| D05 | Como medir evolução física? | Avaliar campo session_completion_pct existente; atividades unitárias e vários canais |
| D06 | Qual referência de tempo? | Preservar previsão original e vigente |
| D07 | Qual referência de plano diário? | Preservar primeiro publicado e revisões; separar execução do colaborador e acumulado da atividade |
| D08 | Conclusão sem horas | Categoria própria, sem ganho automático |
| D09 | Sem prazo | Categoria explícita sem prazo |
| D10 | Quantidade em atividade unitária | Confirmar prática da Bravo e significado da quantidade informada |
| D11 | Correções retroativas | Recalcular visão atual preservando alterações e referência temporal |
| D12 | Exclusões | Preservar evidências e decidir política de retenção |

Proposta incremental: (1) corrigir leitura do presente, após aprovação das regras: prazos/atraso, saldo vs pendência, eficiência parcial, período; (2) completar e proteger trilha histórica, baseline/data de corte; (3) medir evolução física; (4) acompanhamento diário por colaborador/atividade; (5) previsibilidade de entregas. Revisão de CI/CD antes das publicações. A ordem final e qualquer implementação exigem autorização.

Parecer atual: rastreabilidade parcialmente confiável; indicadores com confiabilidade condicionada. Auditoria estática abrangente, mas não exaustiva nem certificação. Prioridade próxima: D01 e confirmar formato original do prazo, depois D02/D03. Completar leitura das migrations/triggers, caminhos de mutação e consumidores ainda não revisados. Conferir dados e fórmulas independentemente em ambiente isolado quando autorizado. Não inferir dados passados inexistentes.

## Arquivos de referência

- `src/features/gestor/GestaoApontamentosPage.tsx`
- `server/src/modules/manager-time-entries/`
- `server/src/modules/conveyors/conveyor-step-operational.service.ts`
- `src/features/production-pending/ProductionPendingPage.tsx`, `PendingPeopleChecklist.tsx`, `summarizeSelectedPendingPeople.ts`
- `server/src/modules/production-pending/production-pending.{service,routes,export}.ts`
- `src/lib/shell/app-nav-config.ts`, `src/routes/AppRoutes.tsx`, `app-version.json`
- Testes: `server/src/tests/{manager-time-entries,production-pending}.test.ts`, `time-entry-managerial-edit.integration.test.ts`, testes de tema/menu/checklist/sumarização.

## Validação e próximos passos

1. Ler integralmente este checkpoint; verificar HEAD e estado do CI documental, sem modificar nada.
2. Retomar etapa 7.5 pela D01: confirmar com usuário o significado de Fim previsto, granularidade/fuso, formato real e efeito do mascaramento. Investigar como campo é gravado na criação/edição. Não corrigir antes da aprovação.
3. Completar auditoria de migrations/triggers e consumidores, registrar evidências e lacunas com caminho/linha. Validar D02–D12 incrementalmente. Não repetir definições já aprovadas.
4. Quando usuário quiser atualizar local: git fetch origin --prune; git switch develop; git pull --ff-only origin develop; git status -sb; Get-Content .\\app-version.json -Encoding UTF8. Não alternar novamente para feature já integrada.
5. Validação funcional integrada ainda pendente: gestão apontamentos (remoção/reabertura/extraesteira/rollback), pendências (Excel, filtros, totais e temas), Dashboard 1.2.8 (drill-down, temas, período). Com autorização específica e banco de teste isolado, executar builds, verify:deploy, suíte backend e testes específicos. Nenhuma promoção implícita.
6. Manter CI/CD, filtro por período, Dashboard 1.2.8 e versionamento como pendências. Monitorar contexto; percentual exato indisponível; novo chat a partir deste checkpoint.

## Guardrails

- NÃO alterar main/homol, VPS ou banco de produção sem autorização explícita e específica.
- Workflows atuais: push develop aciona verificação; deploy HML por push homol e PROD por push main, além de gatilhos manuais. Não disparar deploy manual nem alterar workflows neste handoff.
- Após aceite e CI verde, seguir develop → homol → main, com aprovação explícita em cada promoção. Nunca promover automaticamente.
- Sem force push; verificar SHAs e backup antes de integrar; não repetir perguntas já respondidas.
- Nenhuma autorização para implementar auditoria/histórico, corrigir filtro por período, alterar CI/CD ou modificar regras de negócio foi dada. Checkpoint documental autorizado em develop; PR #45 já integrado, não repetir merge. Não criar PR, promover branch ou executar deploy nesta tarefa.
- Janela de contexto: percentual exato indisponível; iniciar novo chat com este documento.
