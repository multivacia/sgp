# Retorno — prompt-avaliacao-treinamento

- **TASK_ID:** `prompt-avaliacao-treinamento`
- **Data/hora:** 2026-12-17 23:25 (America/Sao_Paulo)
- **Objetivo:** gerar prompt para avaliação independente, por outra IA, do material de `docs/treinamento/`, separando o que ela consegue executar do que não consegue.
- **Status final:** CONCLUÍDO — prompt publicado na branch.
- **Branch:** `feature/treinamento-videos-kiosk`
- **SHA inicial:** `708d41a69fab5441c724ae5393c1d09b1d804fec`
- **SHA final:** o commit desta branch que contém este arquivo.

## Resumo

Criado `docs/treinamento/PROMPT_AVALIACAO_IA.md` com o prompt (TASK_ID da avaliação: `avaliar-treinamento-videos-kiosk`):
contexto, leitura obrigatória, frentes de avaliação (reprodutibilidade, scripts/segurança, roteiros x telas reais,
tela demo x SGP+, achados de backlog, próximos passos), restrições e entregável com tabelas "executado" /
"não conseguiu executar" / pendências.

## Arquivos

Criados: `docs/treinamento/PROMPT_AVALIACAO_IA.md`, `docs/ai/returns/prompt-avaliacao-treinamento-retorno.md`.
Alterados/removidos: nenhum. Migrations: nenhuma.

## Decisões

- O `CLAUDE.md` indica `docs/ai/prompts/<TASK_ID>.md` para prompts salvos; por instrução explícita do Gustavo o prompt
  foi salvo na pasta de treinamento (`docs/treinamento/`). Não duplicado em `docs/ai/prompts/`.

## Validação

- Somente documentação; build/lint/testes não aplicáveis e não executados.
- Varredura de caminhos locais e credenciais em `docs/treinamento/`: nenhum.

## Git

- Commit e push na branch `feature/treinamento-videos-kiosk` (autorizado: "sobe na pasta de treinamento do Github"). Sem PR/merge.
- `git status` final: limpo após o commit.

Uso/tokens disponíveis: INDISPONÍVEL — a sessão não fornece métrica confiável.
