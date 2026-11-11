# Retorno — analise-evolucao-esteiras-tati

- **TASK_ID:** `analise-evolucao-esteiras-tati`
- **Data/hora:** 2026-11-11 ~13:30 (America/Sao_Paulo)
- **Objetivo:** verificar no código os apontamentos da Tati (Bravo) sobre o relatório Evolução das Esteiras: critério do período, leitura da eficiência, visão de retrabalho/horas a mais e exportação em Excel.
- **Status final:** análise concluída, somente leitura. Nenhum código alterado.
- **Branch:** `main` (clone raso, somente leitura)
- **SHA inicial / final:** `6407bb7` / `6407bb7`

## Resumo dos achados

1. **Período filtra apontamentos, não esteiras.**
   `listConveyorsForProgress` (`conveyor-progress.repository.ts`) não recebe o período; só `search` e `operationalStatus`. O período (`timeEntryFrom`/`timeEntryTo`) entra apenas em `listTimeEntriesForConveyors`, sobre `te.entry_at`. Resultado: a tela lista **todas** as esteiras não excluídas e soma como Realizado só os apontamentos do período. Não é "incluídas em outubro" nem "trabalhadas em outubro".

2. **Com período aplicado, as métricas ficam distorcidas.**
   Previsto é sempre o total da atividade; Realizado é só o do período. Atividade trabalhada em dois meses aparece com evolução baixa e eficiência "Mais rápido que previsto". Atividade concluída com apontamentos fora do período aparece como "Concluída sem apontamento". Esteira sem apontamento no período aparece com 0h.

3. **Eficiência e Evolução têm sentidos opostos.**
   - Evolução = `realizado / previsto` (`computeConveyorProgressMetrics`). Acima de 100% = estourou o previsto.
   - Eficiência = `previsto / realizado` (`calculateTimeEfficiencyValues`). Acima de 100% = mais rápido que o previsto.
   - Classificação pelo desvio `(realizado − previsto) / previsto`: até 10% Leve desvio, até 30% Atenção, acima de 30% Crítico. Crítico equivale a eficiência abaixo de ~76,9%.
   - Atividades em andamento entram no cálculo como parciais (`isPartial`).

4. **Não existe visão de retrabalho / horas a mais por atividade.**
   - "Somente excedidas" (`onlyExceeded`) filtra no nível da **esteira** (`item.exceededMinutes > 0`). Esteira dentro do previsto no total, com uma atividade estourada, não aparece.
   - Retrabalho só existe como categoria `REWORK` do catálogo de justificativas (`0048_operational_time_entry_justifications.sql`), usado em exceção de alocação / fora de sequência. A consulta da Evolução nem lê `standard_justification_category_snapshot`.
   - Não há contagem de colaboradores distintos por atividade.

5. **Excel não existe para este relatório.**
   Só PDF via `window.print()`. Já há padrão de exportação `.xlsx` no servidor em `operational-journey`, `operational-planning` e `operation-matrix`.

## Arquivos criados / alterados / removidos

- Criado: `docs/ai/returns/analise-evolucao-esteiras-tati-retorno.md` (este arquivo, local).

## Migrations envolvidas

Nenhuma.

## Decisões

Nenhuma tomada. Pendentes de decisão humana (regra de negócio):
- critério de quais esteiras entram no período;
- como tratar Previsto quando há período;
- definição operacional de "retrabalho" para a Bravo.

## Validação executada

- Leitura direta de: `conveyor-progress.repository.ts`, `conveyor-progress.service.ts`, `conveyor-progress.schemas.ts`, `shared/conveyorProgressMetrics.ts`, `ConveyorProgressPage.tsx`, `ConveyorProgressFilters.tsx`, `conveyorProgressDisplay.ts`, migration `0048`.
- Build, lint e testes: **não executados** (análise sem alteração de código).
- Dados de produção: **não consultados**. Os achados são do código, não dos números de outubro da Bravo.

## Pendências e riscos

- Achado 2 afeta qualquer fechamento mensal feito hoje com período preenchido.
- Clone anônimo e raso: sem push, sem PR, sem histórico.

## Próximo passo recomendado

Alinhar com a Tati as três decisões acima e abrir demanda (fluxo de spec) para: filtro "somente esteiras com apontamento no período", visão de atividades excedidas e exportação `.xlsx`.

## Estado final

- `git status`: um arquivo não rastreado (este retorno).
- Commit / push / PR: não realizados; arquivo **não publicado**.
- Uso/tokens disponíveis: INDISPONÍVEL — a sessão não fornece métrica confiável.
