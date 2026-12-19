# Retorno — feriados-dias-uteis

- **TASK_ID:** `feriados-dias-uteis`
- **Data/hora:** 2026-12-19 (São Paulo)
- **Objetivo:** tabela de feriados com tela de manutenção, e dia útil = seg–sex exceto feriados ativos, aplicado à geração do plano da esteira. Spec: `docs/ai/prompts/feriados-dias-uteis.md`.
- **Status final:** implementado e validado localmente; aguardando revisão humana. Sem PR, merge, deploy ou migration em ambiente compartilhado.
- **Branch:** `feature/feriados-dias-uteis`, criada a partir de `main` (`92819ba`).
- **SHA inicial:** `92819ba8b96517373c4cea9a8f01baf20a8858b3`
- **SHA final:** o commit desta entrega (ver `git log -1` na branch).

## Resumo

- **Migration `0056_operational_holidays.sql`**
  - Tabela `operational_holidays`: `holiday_date` único, `description`, `kind` (NACIONAL/ESTADUAL/MUNICIPAL/FACULTATIVO), `is_active`.
  - Índice parcial nos feriados ativos.
  - Carga inicial de Indaiatuba para 2026 e 2027: 36 datas, 26 ativas. Os pontos facultativos entram inativos.
  - `ON CONFLICT DO NOTHING`: reexecutar não sobrescreve ajustes feitos na tela.
- **`server/src/shared/businessDays.ts`:** regra única de dia útil (seg–sex, fora dos feriados ativos).
- **Gerador do plano da esteira**
  - `buildConveyorOperationalPlanGeneratedItems` aceita `holidays`. Sem feriados informados, o comportamento é o legado.
  - A prévia e a geração em `conveyor-operational-plan.service.ts` carregam os feriados ativos a partir da data de início e os passam ao gerador e ao ajuste da data de início.
  - Planos já gerados não são alterados (legado, por decisão do usuário).
- **API** `GET/POST /api/v1/admin/operational-settings/holidays` e `PATCH /:id`, `/:id/activate`, `/:id/deactivate`.
  - Permissão `operational_settings.manage`; na HML, os perfis ADMIN e GESTOR.
  - Data duplicada → 409; data inválida → 422 (padrão da API).
- **Frontend:** aba "Feriados" em Configurações operacionais.
  - Filtro por ano e status, cadastro e edição em modal, ativar/desativar.
  - Data mostrada com o dia da semana e aviso "Cai no fim de semana".

## Arquivos

Criados:
- `server/migrations/0056_operational_holidays.sql`
- `server/src/shared/businessDays.ts`
- `server/src/modules/operational-settings/operational-holidays.{repository,schemas,service,controller}.ts`
- `server/src/tests/businessDays.test.ts`
- `server/src/tests/operational-holidays.schemas.test.ts`
- `server/src/tests/operational-holidays-http.integration.test.ts`
- `src/domain/operational/operationalHolidays.ts`
- `src/domain/operational/operationalHolidays.test.ts`
- `src/services/operational-settings/operationalHolidaysApiService.ts`
- `src/features/gestor/operational-settings/OperationalHolidaysTab.tsx`
- `docs/ai/prompts/feriados-dias-uteis.md`
- `docs/ai/returns/feriados-dias-uteis-retorno.md`

Alterados:
- `server/src/modules/conveyor-operational-plan/buildConveyorOperationalPlanGeneratedItems.ts`
- `server/src/modules/conveyor-operational-plan/conveyor-operational-plan.service.ts`
- `server/src/modules/operational-settings/operational-settings.controller.ts` (reexporta os controllers)
- `server/src/modules/operational-settings/operational-settings.routes.ts`
- `server/src/tests/buildConveyorOperationalPlanGeneratedItems.test.ts` (+2 casos)
- `server/src/tests/conveyor-operational-plan.service.test.ts` (stub de feriados vazios)
- `src/features/gestor/operational-settings/OperationalSettingsPage.tsx` (aba Feriados)

## Migrations

`0056_operational_holidays.sql`, nova. Não executada em ambiente compartilhado.

## Validação

- **Banco PostgreSQL 16 local descartável, vazio**
  - `npm run migrate` aplicou 0001→0056 sem erro.
  - `npm run migrate:file -- migrations/0056_operational_holidays.sql` executado 2× depois de um ajuste manual: 36 linhas, ajuste preservado.
  - Observação: rodar `npm run migrate` uma segunda vez no mesmo banco falha em `0002` (`app_roles already exists`). É comportamento preexistente, não relacionado.
- **`eslint` nos arquivos alterados:** OK (exit 0).
- **Builds:** frontend (`tsc -b && vite build`) OK; backend OK.
- **Frontend completo (`npm test`):** 237 arquivos, 1.567 testes, todos passaram.
- **Backend completo (sem DB):** 922 passaram, 6 falharam, 514 pulados.
  - As 6 falhas são as mesmas que já existem na `main` (`conveyors-source-key-materialize`, `env`, `production-overview`, `production-pending`).
  - Testes novos ou alterados: `businessDays` 2, gerador +2, schemas 3, plan service 37/37.
- **Com DB local:** `operational-holidays-http.integration.test.ts` 3/3 (carga inicial, CRUD, 409, 422, 403 para COLABORADOR).
- **`operational-planning-range.integration.test.ts`** falha também **sem** as alterações ("Informe a data de início previsto da esteira"). Preexistente: a fixture não informa a data de início exigida desde a 0055.
- **Tela:** verificada no navegador headless local (aba Feriados com a carga de 2026).

## Decisões técnicas

- O ano dos pontos facultativos é carregado como inativo: quem decide se a fábrica para é a gestão.
- O feriado de 9/12 vem de lei municipal recente (out/2026). Confirmar com a Bravo.
- A regra de dia útil fica no backend (fonte de verdade). O frontend só formata e avisa sobre feriado em fim de semana.

## Pendências e riscos

- **Carga de anos futuros:** 2028 em diante precisa ser cadastrado pela tela. Não há cálculo automático de feriados móveis.
- **Planejamento semanal e agenda** continuam mostrando seg–sex sem destacar feriados. Fica para avaliar junto da visão do dono.
- **Antes de produção:** revisar a lista com a Bravo (pontos facultativos e confirmação do 9/12).

## Estado final

- `git status`: limpo após o commit.
- Commit/push: branch `feature/feriados-dias-uteis` enviada para `origin`. Sem PR.
- Uso/tokens disponíveis: INDISPONÍVEL — a sessão não fornece métrica confiável.
