# Retorno — kiosk-v2-blocos-carro

- **TASK_ID:** `kiosk-v2-blocos-carro`
- **Data/hora:** 2026-12-18 21:04 (São Paulo)
- **Objetivo:** criar o Kiosk 2.0 (`/app/kiosk-v2`), com apontamento por carro → parte do carro → serviço, sem alterar o Kiosk atual. Spec: `docs/ai/prompts/kiosk-v2-blocos-carro.md`.
- **Status final:** implementado e validado localmente; aguardando revisão humana. Sem PR, merge ou deploy.
- **Branch:** `feature/kiosk-v2-blocos-carro`, criada a partir de `main`. Nenhuma outra branch foi alterada.
- **SHA inicial:** `92819ba8b96517373c4cea9a8f01baf20a8858b3` (main, merge do PR #47)
- **SHA final:** o commit desta entrega (ver `git log -1` na branch).

## Resumo

Backend (módulo `production`, sem migration):
- `GET /api/v1/production/me/kiosk-v2/conveyors`: carros (esteiras `A_INICIAR`/`EM_ANDAMENTO`) com atividade apontável do colaborador, contagem e último apontamento dele. Ordem: último apontamento desc, depois quantidade.
- `GET /api/v1/production/me/kiosk-v2/conveyors/:conveyorId`: partes (Tarefas) na posição real 1..N, setores e atividades, com `isMine`, `isDone` e flags de sequência e justificativa.
- O conjunto "meus serviços" reutiliza `serviceListTimeEntryCandidates` (sem `includeUnassigned`), varrendo todas as páginas internamente (página de 500, teto de 40 páginas).
- Para a regra de excesso, o detalhe devolve `stepRealizedMinutes` (total do STEP) e `excessCheckPlannedMinutes` (previsto do plano publicado do colaborador): é a mesma base de `production-time-entries.service`.
- Retorna veículo e OS. **Cliente e placa não são expostos.**
- A gravação continua em `POST /production/time-entries`, sem alteração.

Frontend:
- Rota nova `/app/kiosk-v2/*` → `KioskV2Page`, que reaproveita a grade de colaboradores, o PIN e a troca de PIN do Kiosk atual.
- `KioskV2Flow`: telas carro → partes → serviços.
  - Partes sem serviço do colaborador aparecem apagadas, com botão "Esconder partes sem serviço meu" / "Mostrar todas as partes".
  - Cada parte mostra "N de M prontos" com barra de progresso.
- `KioskV2TimeEntryForm`, tela de apontamento:
  - Campos: data de realização (`WorkDateField`), tempo por botões (15, 30, 45, 60, 90, 120 ou outro) e evolução em 4 botões (25, 50, 75, 100).
  - Justificativa (`JustificationSelect`) quando fora de sequência ou acima do previsto.
  - Botões "Salvar apontamento" e "Salvar e concluir atividade".
  - 100% destaca o botão de concluir, mas não conclui sozinho.
  - Concluir abaixo de 80% pede confirmação.
  - Após salvar, toca o som de sucesso: duas notas ao salvar, três ao concluir.
- Ícones SVG das peças em `src/assets/kiosk-v2/parts/` (22 arquivos), escolhidos por palavra-chave no nome da Tarefa (`kioskV2PartIcon.ts`). Sem casamento, usa o ícone genérico.

## Decisões (usuário, 18/12/2026)

- Exibir veículo + OS no Kiosk 2.0. Cliente e placa continuam fora. Isso diverge do comentário de isolamento em `production.types.ts`; a divergência foi aprovada pelo usuário.
- 100% sugere concluir. Mantida a regra definitiva: 100% não conclui automaticamente e é permitido concluir abaixo de 100%.
- Som sempre ligado.
- O número exibido é a posição real da Tarefa, não o número digitado no nome (que tem repetição na base, por exemplo dois "16" na OS 7764).
- Kiosk atual preservado. Kiosk 2.0 em rota separada.

## Arquivos

Criados:
- `docs/ai/prompts/kiosk-v2-blocos-carro.md`
- `docs/ai/returns/kiosk-v2-blocos-carro-retorno.md`
- `server/src/modules/production/production-kiosk-v2.controller.ts`
- `server/src/modules/production/production-kiosk-v2.dto.ts`
- `server/src/modules/production/production-kiosk-v2.repository.ts`
- `server/src/modules/production/production-kiosk-v2.service.ts`
- `server/src/tests/production-kiosk-v2.service.test.ts`
- `src/assets/kiosk-v2/parts/*.svg` (22)
- `src/domain/production/kioskV2.types.ts`
- `src/domain/production/kioskV2Logic.ts`
- `src/domain/production/kioskV2PartIcon.ts`
- `src/domain/production/kioskV2.test.ts`
- `src/features/kiosk-v2/KioskV2Page.tsx`
- `src/features/kiosk-v2/KioskV2Flow.tsx`
- `src/features/kiosk-v2/KioskV2TimeEntryForm.tsx`
- `src/features/kiosk-v2/KioskV2.test.tsx`
- `src/lib/production/playSuccessSound.ts`
- `src/routes/KioskV2Routes.tsx`

Alterados:
- `server/src/modules/production/production.routes.ts` (2 rotas GET novas)
- `src/routes/AppRoutes.tsx` (rota `/app/kiosk-v2/*`)
- `src/services/production/productionApiService.ts` (2 funções novas)

Removidos: nenhum.

## Migrations

Nenhuma.

## Validação executada

- `npm --prefix server run build`: OK (exit 0).
- `npx vitest run src/tests/production-kiosk-v2.service.test.ts` (server): 7/7 OK.
- `npm run verify:server`: OK (exit 0). Build OK; operational-planning 172 passaram e 19 foram pulados (DB); work-queue 13/13; sequence 15/15.
- Suíte backend completa (`server`, `npx vitest run`): 922 passaram, 6 falharam, 511 pulados (DB).
  - As 6 falhas **já existem na `main` sem as alterações**: conferido com `git stash` e rodando os 4 arquivos na `main` limpa, com as mesmas 6 falhas.
  - Arquivos: `conveyors-source-key-materialize.test.ts` (2), `env.test.ts` (1), `production-overview.test.ts` (1), `production-pending.test.ts` (2).
- `npm run build` (frontend: `tsc -b && vite build`): OK (exit 0). Só o aviso existente de chunk > 500 kB.
- `npm test` (frontend completo, após o último ajuste): 238 arquivos, 1.609 testes. Todos passaram (exit 0), incluindo os 44 testes novos do Kiosk 2.0.
- `eslint` nos arquivos criados e alterados: OK (exit 0).
- Teste ponta a ponta local, com a base HML saneada (dump de 18/12) restaurada num PostgreSQL 16 descartável nesta sessão:
  - Os serviços devolveram 21 carros e 628 atividades do colaborador João, os mesmos números da análise do dump. Tempo: lista ~220 ms, detalhe ~170 ms.
  - Navegação real no navegador (Chromium headless) em 1180×820 e 390×844: login por PIN de teste local, carros, partes, serviços, apontamento.
  - "Salvar e concluir" gravou `minutes=30`, `session_completion_pct=100`, `mark_as_done=true`. A lista foi recarregada e a esteira subiu para o topo.
  - A atividade fora de sequência exigiu justificativa, como esperado.
  - O PIN de teste foi gravado só na base descartável local.

## Pendências, riscos e ressalvas

- **Desempenho:** cada chamada varre todas as atividades do colaborador e roda a análise de sequência por esteira. Na HML, fica em ~200 ms para 628 atividades em 21 esteiras. Se crescer muito, vale filtrar por esteira direto no SQL de candidatos.
- **"Outra atividade" e "Extra esteira"** não estão no Kiosk 2.0 (fora de escopo). Continuam no Kiosk atual.
- **Concluir sem apontar tempo** não está disponível no Kiosk 2.0: tempo e evolução são exigidos, como no mockup aprovado. O Kiosk atual permite. Decidir se o 2.0 também deve permitir.
- **Testes de integração com banco** (supertest + DB) não foram criados para as rotas novas. A validação com banco foi feita localmente com o dump, fora da suíte.
- **Versão:** `app-version.json` não foi alterado (1.12.8).
- **CI:** o checkpoint de 14/12 registra falhas conhecidas no CI do frontend. Na `main` atual, a suíte frontend completa passou localmente.
- **Qualidade de dados exposta pela tela nova:** "INPEÇÃO DE QUALIDADE" (erro de digitação) e números de Tarefa repetidos no nome. A tela usa a posição real, então o número repetido não aparece.
- **Alocação por time:** infla o conjunto do colaborador (77% das alocações na HML). O Rogerio está inativo e mantém 316 atividades via time.

## Próximo passo recomendado

1. Revisar a branch e, se aprovado, abrir PR para `develop`.
2. Testar em HML num tablet da fábrica (`/app/kiosk-v2`) com 1 ou 2 líderes.

## Estado final

- `git status`: limpo após o commit (ver resposta final).
- Commit/push: commit único na branch `feature/kiosk-v2-blocos-carro`, enviado para `origin`. Sem PR.
- Uso/tokens disponíveis: INDISPONÍVEL — a sessão não fornece métrica confiável.
