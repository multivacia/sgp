# kiosk-v2-blocos-carro — Kiosk 2.0: apontamento por carro e partes do carro

**Origem:** reunião com a gestora da Bravo em 18/12/2026. Os líderes (tapeceiros experientes,
pouco familiarizados com computador) não encontram a atividade na lista de apontamento.
Na base HML, um colaborador chega a 628 atividades abertas alocadas em 21 esteiras
(77% das alocações são por time). A lista paginada de 50 itens torna a busca inviável sem digitação.

Mockup aprovado pelo usuário: canvas "SGP+ — Apontamento por blocos do carro".

## Escopo

Criar um **Kiosk 2.0** em rota nova (`/app/kiosk-v2`), sem alterar o Kiosk atual (`/app/kiosk`).

Fluxo, sem digitação:

1. **Colaborador + PIN**: reaproveita a grade de colaboradores, o PIN e a troca de PIN do Kiosk atual.
2. **Carro**: esteiras em `A_INICIAR`/`EM_ANDAMENTO` com atividade apontável do colaborador. Ordem:
   último apontamento do colaborador na esteira (mais recente primeiro), depois mais atividades.
3. **Partes do carro** (Tarefas / nós `OPTION`): grade com ícone, posição real do bloco,
   "N serviços seus" e "N de M prontos". Partes sem serviço do colaborador aparecem apagadas;
   botão para esconder/exibir todas.
4. **Serviços** (atividades / `STEP`) da parte, agrupados por setor (`AREA`), só os do colaborador e em aberto.
5. **Apontar**: data de realização, tempo por botões (15, 30, 45, 60, 90, 120 min ou outro valor),
   evolução em 4 botões (25, 50, 75, 100%), justificativa quando exigida (fora de sequência ou acima do previsto),
   **Salvar apontamento** e **Salvar e concluir atividade**.

## Decisões do usuário (18/12/2026)

- Exibir **veículo + OS** no Kiosk 2.0. Cliente e placa continuam fora do Kiosk.
- **100% sugere concluir**: ao escolher 100%, a tela destaca "Salvar e concluir atividade". Não conclui
  automaticamente (regra definitiva do checkpoint: 100% não conclui; pode-se concluir abaixo de 100%).
- Conclusão abaixo de 80% pede confirmação (mesma regra do Kiosk atual).
- **Som de sucesso sempre ligado** após salvar (duas notas) e após concluir (três notas).
- **Posição real do bloco**: o número exibido é a posição da Tarefa na esteira (1..N), não o número digitado no nome.
- Ícone da parte: casamento por palavra-chave no nome da Tarefa (sem acento/maiúscula); sem casamento → ícone genérico.

## Regras preservadas

- Conjunto de atividades "suas" = mesmo conjunto de `GET /production/me/time-entry-candidates`
  sem `includeUnassigned` (alocação direta/por time + plano publicado vigente).
- Gravação usa `POST /production/time-entries` sem mudança: backend continua fonte de verdade para
  sequência, excesso de tempo, justificativa e conclusão.
- Sem migration.

## Fora de escopo

- Alterar o drawer "Apontar horas" do modo padrão.
- Alterar o Kiosk atual.
- "Outra atividade" e "Extra esteira" no Kiosk 2.0 (continuam no Kiosk atual).
