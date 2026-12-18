# Meus apontamentos (Kiosk) — contrato proposto da consulta

**Objetivo:** fixar o formato de resposta que a tela "Meus apontamentos" do Kiosk consome, para que a
implementação no SGP+ reaproveite a demo (`index.html`) sem mudança visual.
**Quando usar:** ao escrever a spec/implementação da tela. **Quando não usar:** não é API existente;
é proposta em validação (protótipo aprovado pela Bravo é pré-requisito).
**Referência executável:** `mock-api.js` (`buscarMeusApontamentos`) implementa exatamente estas regras.

## Requisição

`GET /api/v1/production/me/time-entries?from=YYYY-MM-DD&to=YYYY-MM-DD&conveyor=<all|OS|none>`

- Sessão do Modo Fábrica (PIN), colaborador da sessão — nunca outro colaborador.
- `from`/`to`: datas civis de São Paulo, inclusivas. `from > to` → 422.
- `conveyor`: `all` (padrão), código/ID da esteira, ou `none` (somente Extra esteira).

## Resposta

```json
{
  "data": {
    "today": "2026-12-17",
    "period": { "from": "2026-12-11", "to": "2026-12-17" },
    "collaborator": { "id": "…", "name": "João", "initials": "JO" },
    "summary": {
      "plannedMinutes": 660, "plannedActivitiesCount": 13,
      "realizedMinutes": 875, "realizedEntriesCount": 17,
      "extraMinutes": 230, "extraEntriesCount": 5
    },
    "conveyorOptions": ["OS 7712", "OS 7721"],
    "activities": [{
      "key": "OS 7764|setup da máquina de costura eletrônica",
      "kind": "QUEUE",
      "conveyorCode": "OS 7764",
      "title": "setup da máquina de costura eletrônica",
      "plannedMinutes": 70,
      "minutesInPeriod": 60, "minutesTotal": 60,
      "entriesInPeriod": 2, "entriesBefore": 0,
      "lastCompletionPct": 100, "completed": true, "overPlanned": false,
      "lastWorkDate": "2026-12-17",
      "entries": [{
        "id": "…", "workDate": "2026-12-17", "minutes": 30, "completionPct": 100,
        "markAsDone": true, "inPeriod": true,
        "justification": { "reason": "EXCESS_TIME|OUT_OF_SEQUENCE|UNASSIGNED", "label": "…", "complement": null },
        "notes": null
      }]
    }]
  }
}
```

## Regras (backend é a fonte da verdade)

1. Atividades listadas = as que têm apontamento do colaborador em `[from, to]`, agrupadas por STEP
   (`QUEUE`/`UNASSIGNED`) ou por descrição de Extra esteira (`EXTRA`, `conveyorCode: null`).
2. `entries` traz **todos** os apontamentos da atividade até `to`, inclusive anteriores a `from`
   (`inPeriod: false`). Ordem: mais recente primeiro; no mesmo dia, o último registrado primeiro.
3. `minutesInPeriod` soma só o período; `minutesTotal` soma tudo até `to` e é o que se compara ao
   previsto (`overPlanned = minutesTotal > plannedMinutes`).
4. `plannedMinutes` = previsto total da atividade (`conveyor_nodes.planned_minutes`), não rateado.
5. `summary.realizedMinutes` exclui Extra esteira; `summary.extraMinutes` soma só Extra esteira;
   `summary.plannedMinutes` soma o previsto das atividades listadas que têm previsto.
6. `lastCompletionPct` = `completionPct` do apontamento mais recente; `completed` = algum `markAsDone`.
7. Ordenação das atividades: data do último apontamento no período, decrescente.

## Fontes de dados atuais

- `conveyor_time_entries`: `minutes`, `entry_at`, `session_completion_pct`, `mark_as_done`,
  `standard_justification_label_snapshot`, `standard_justification_complement`,
  `out_of_sequence_justification`, `exception_justification`, `entry_origin`, `is_out_of_sequence`, `notes`.
- `operational_extra_time_entries` + `operational_extra_time_entry_descriptions`: Extra esteira.
- Hoje nenhuma API devolve `session_completion_pct` por apontamento (só o último por atividade).

## Dependências para ficar correto em produção

- Evolução (%) obrigatória no Kiosk, inclusive em "Outra atividade" (hoje sem barra).
- "Outra atividade" do Kiosk gravando justificativa padronizada (`standard_justification_id`) e
  `entry_origin = UNASSIGNED_EXCEPTION`, como o fluxo web — sem isso `reason`/`label` ficam incompletos.
