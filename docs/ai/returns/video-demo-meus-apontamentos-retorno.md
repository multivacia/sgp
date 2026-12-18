# Retorno — video-demo-meus-apontamentos

- **TASK_ID:** `video-demo-meus-apontamentos`
- **Data/hora:** 2026-12-17 23:15 (America/Sao_Paulo)
- **Objetivo:** gerar um vídeo demo da tela "Meus apontamentos" (ainda não implementada) dentro do fluxo real do Kiosk, com a tela idêntica ao protótipo aprovado e reaproveitável na implementação do SGP+.
- **Status final:** CONCLUÍDO — vídeo entregue; arquivos commitados e publicados na branch (push autorizado pelo Gustavo em 2026-12-17 23:16). Sem PR, sem merge.
- **Branch:** `feature/treinamento-videos-kiosk`
- **SHA inicial:** `926374c9dfe3e4b00bdf633a06d4da10a3afe8fd`
- **SHA final:** o commit desta branch que contém este arquivo (`git log -1 origin/feature/treinamento-videos-kiosk`).

## Resumo do que foi feito

1. Tela demo `docs/treinamento/demo/meus-apontamentos/index.html`, idêntica ao protótipo do Claude Design
   (mesmos estilos inline, fontes do SGP+ Montserrat/Open Sans), organizada em blocos que mapeiam para
   componentes React (`KioskMeusApontamentosPage`, filtros, resumo, cartão de atividade, linha de apontamento).
2. `mock-api.js`: simula a consulta proposta e concentra a regra (período, previsto, totais, apontamentos
   anteriores ao período, ordenação). A tela só desenha a resposta.
3. `contrato-api.md`: contrato proposto `GET /api/v1/production/me/time-entries` + regras + dependências.
4. Comparação visual lado a lado protótipo x demo: idênticos; corrigida a ordem de apontamentos do mesmo dia
   (último registrado primeiro), que alterava o "Pronto" da atividade.
5. Vídeo `SGP_ModoFabrica_MeusApontamentos_Previa.mp4` (1min54): entrada real no Kiosk (nome + PIN do João,
   base `sgp_pos_video2`), botão "Meus apontamentos" **injetado só no navegador da gravação**, demo de resumo,
   filtro de período, filtro de OS, Limpar, abertura de atividades (35% → 100%; 40% → 85%; apontamento
   anterior ao período). Voz Piper + legenda.
6. `montar_sync.py`: nova regra — segura a imagem antes de cada ação com fala presa até a fala anterior
   terminar (corrigia falas longas que deixavam o vídeo avançar).

## Arquivos

Criados:
- `docs/treinamento/demo/meus-apontamentos/index.html`
- `docs/treinamento/demo/meus-apontamentos/mock-api.js`
- `docs/treinamento/demo/meus-apontamentos/contrato-api.md`
- `docs/treinamento/pipeline/roteiro_meus_apontamentos.py`
- `docs/treinamento/pipeline/gravar_meus_apontamentos.py`
- `docs/treinamento/pipeline/sincronia_meus.json`
- `docs/treinamento/legendas/SGP_ModoFabrica_MeusApontamentos_Previa.srt`
- `docs/ai/returns/video-demo-meus-apontamentos-retorno.md`

Alterados:
- `docs/treinamento/README.md` (seção do vídeo demo)
- `docs/treinamento/pipeline/montar_sync.py` (segura antes de ação com fala presa)

Código de produção, testes, migrations, workflows e secrets: não tocados.

## Migrations envolvidas

Nenhuma.

## Decisões

- Demo standalone (HTML + JS) e não rota temporária no SGP+: nenhuma alteração de código-fonte; botão injetado só na gravação.
- Dados: atividades/OS/tempos do HML anonimizado; percentuais fictícios (evolução obrigatória a partir de 21/12/2026).
- `montar_sync.py` alterado: o vídeo 2 já entregue não foi remontado; se for remontado, ganha os mesmos congelamentos antes das ações (comportamento desejado).

## Validação executada

- `python3 -m py_compile` nos scripts do pipeline: OK.
- `node --check mock-api.js`: OK.
- `sincronia_meus.json`: JSON válido.
- Página demo sem erros de JavaScript no Chromium (Playwright `pageerror`: nenhum).
- Comparação visual protótipo x demo (captura lado a lado): idênticos após a correção de ordenação.
- Vídeo: quadros conferidos no fim de cada fala "toque em…" e no meio das falas descritivas — alvos corretos.
- Varredura por caminhos locais em `docs/treinamento/`: nenhum.
- Build, lint e testes do SGP+: não executados — nenhuma alteração de código-fonte.

## Pendências, riscos e ressalvas

- A demo usa data "hoje" fixa (17/12/2026) e dados embutidos; não é tela de produção.
- Implementação real depende de: consulta nova (contrato), evolução obrigatória no Kiosk (inclusive "Outra atividade"), justificativa padronizada e `entry_origin` corretos no "Outra atividade".

## Próximo passo recomendado

Validação da Tati (vídeo + protótipo) → spec pelo fluxo `sgp-context-reader` → `sgp-impact-analyst` → `sgp-feature-spec-writer`, usando `contrato-api.md`.

## Git

- Commit e push na branch `feature/treinamento-videos-kiosk` (autorizados). Sem PR, sem merge, sem force-push.
- `git status` final: limpo após o commit.

Uso/tokens disponíveis: INDISPONÍVEL — a sessão não fornece métrica confiável.
