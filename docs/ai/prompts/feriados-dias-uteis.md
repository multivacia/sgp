# feriados-dias-uteis — Tabela de feriados e dias úteis da fábrica

**Origem:** conversa de 19/12/2026 sobre a visão do dono (projeção de entrega "nesse ritmo, entregamos até o dia previsto?").
A projeção precisa contar dias úteis de Indaiatuba/SP, sede da Bravo.

## Decisões do usuário

- Dia útil = **segunda a sexta (5×2)**, exceto os feriados ativos. A escala 5×2 pode exigir ajustes no futuro, mas não agora.
- Horas por dia de cada colaborador: o cadastro de capacidade que já existe (padrão + exceção por colaborador), mantido pela gestão.
- Criar **tabela de feriados** e **tela de manutenção**.
- A geração do **Plano Operacional da Esteira** passa a pular feriados. O que já existe em produção é legado: planos já gerados não mudam.
- Branch separada a partir da `main`. Primeiro os feriados; a visão do dono vem depois, em outra atividade.
- Sem dado financeiro no sistema.

## Escopo

- Migration `0056_operational_holidays.sql`: tabela, índice e carga inicial 2026/2027 de Indaiatuba.
  - Nacionais, estadual (9/7) e municipais (2/2 Candelária; 9/12 aniversário, lei municipal de out/2026).
  - Pontos facultativos (Carnaval, Corpus Christi, vésperas de Natal e Ano-Novo) entram inativos.
  - Idempotente, sem sobrescrever ajustes feitos na tela.
- API `/api/v1/admin/operational-settings/holidays`: listar (ano/status), criar, editar, ativar/desativar.
  - Permissão `operational_settings.manage` (ADMIN, GESTOR).
- Aba "Feriados" em Configurações operacionais.
- `server/src/shared/businessDays.ts`: regra única de dia útil.
- Gerador do plano da esteira (prévia e geração) usando os feriados ativos.

## Fora de escopo

- Visão do dono / projeção de entrega.
- Planejamento semanal e agenda (seguem com a semana seg–sex).
- Regra de eventos de atraso (hotfix separado).
