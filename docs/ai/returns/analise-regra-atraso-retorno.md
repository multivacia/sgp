# Retorno — analise-regra-atraso

- **TASK_ID:** `analise-regra-atraso`
- **Data/hora:** 2026-12-19 (São Paulo)
- **Objetivo:** levantar como o SGP+ calcula "atrasada" hoje, para a futura consulta de andamento do carro no tablet. "Parada" não existe e continua fora de escopo (decisão do usuário).
- **Status final:** análise concluída, sem alteração de código.
- **Branch:** `feature/kiosk-v2-blocos-carro` (só leitura). Código analisado igual à `main` `92819ba` nos arquivos citados.
- **SHA inicial / final:** `15bfc592535417b2bd0e29a4729640a91caabfbe` (sem commit novo).

## Achados

1. **Esteira em atraso (Painel Operacional, Dashboard, Minhas atividades, workload)**: `server/src/shared/operationalBucket.ts`, espelhada no frontend em `src/lib/backlog/operationalBuckets.ts`.
   - Está em atraso quando o status não é finalizada/cancelada e `planned_end_date < hoje` (data operacional).
   - `planned_end_date` é extraída de `estimated_deadline` pela migration 0055: usa o "Fim previsto: …" ou, no formato legado, a data simples.
   - Sem fim previsto, a esteira nunca fica em atraso.
   - Não considera trabalho pendente nem o % concluído.
2. **Eventos de atraso (ARGOS / ciclo de vida)**: `conveyors/operational-events/conveyor-delay-state.ts`.
   - Está atrasada quando `now > estimated_deadline` **e** há minutos pendentes.
   - Faz `new Date()` direto do texto bruto. Com o formato atual ("Início previsto: … · Fim previsto: …"), a data é inválida e o resultado é `INVALID_DEADLINE`, ou seja, nunca atrasada.
   - **Diverge da regra 1.**
3. **Item da fila em atraso (Minha fila / Kiosk atual)**: `my-work-queue.service.ts`.
   - Item do plano semanal publicado com `planned_date < hoje` e atividade não concluída.
   - É por atividade planejada, não por carro.
4. Não existe regra de atraso por **parte do carro** (Tarefa) nem por atividade fora do plano semanal.

## Números na base HML saneada (referência 18/12/2026)

- Esteiras `EM_ANDAMENTO`: 23. Com fim previsto: 15. Fim previsto já passado: 9. Sem fim previsto (nunca ficam em atraso): 8.
- Esteiras `A_INICIAR`: 3. Com fim previsto: 2, ambas com o fim já passado.

## Comandos

- `grep` direcionado por atrasad/atraso/overdue; leitura de `operationalBucket.ts`, `conveyor-delay-state.ts`, `conveyor-delay-events.service.ts`, `my-work-queue.service.ts` e da migration 0055.
- Consulta SQL na cópia local descartável do dump HML.

## Pendências

- Decidir a regra de atraso da consulta de andamento do carro (recomendado: reutilizar a regra 1).
- Avaliar a correção da regra 2, que hoje não detecta atraso no formato atual de prazo. Precisa de atividade própria.

## Estado final

- `git status`: só este arquivo novo, sem commit.
- Commit/push: não realizado (sem autorização para esta análise).
- Uso/tokens disponíveis: INDISPONÍVEL — a sessão não fornece métrica confiável.

## Atualização — conferência das datas corrigidas

- A correção de datas (migration 0055, `planned_start_date`/`planned_end_date`, branch `feature/painel-operacional-prazos-1.12.8`) **está na `main` `92819ba`**. A regra 1 acima já usa essa correção.
- A diferença entre `feature/painel-operacional-prazos-1.12.8` (`01ec20a`) e a `main` é só documentação (`SESSION_CHECKPOINT.md` e retorno).
- `conveyor-delay-state.ts` (regra 2) é igual em `main`, `develop` (`135bdfd`) e `feature/painel-operacional-prazos-1.12.8`. Continua lendo o texto bruto de `estimated_deadline`, e a divergência permanece.
- As 8 esteiras em andamento sem fim previsto na HML têm só "Início previsto" no prazo. É dado ausente, não falha de conversão.
