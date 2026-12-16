# SGP+ — Especificações vivas da demonstração integrada

Última revisão: 16/12/2026  
Branch exclusiva: `demo/gestao-integrada`  
Referência inicial do sistema: `main`, commit `92819ba8b96517373c4cea9a8f01baf20a8858b3`  
Estado: demonstração funcional de referência com dados integralmente sintéticos; não é uma implementação do SGP+.

## 1. Objetivo

Demonstrar, em um HTML autossuficiente e interativo, as visões de gestão operacional e de produtividade, integrando planejamento, apontamento, evolução, eficiência e alertas preventivos. A demonstração deve permitir discutir com gestores a utilidade dos indicadores e identificar potenciais desvios antes de esgotar os tempos previstos.

A demonstração deve ser fiel às regras e aos dados que a infraestrutura atual do SGP+ permite representar. Não prometer indicadores históricos ou funcionalidades cuja implementação não tenha sido avaliada.

## 2. Contrato de trabalho com Claude Code

- Trabalhar exclusivamente na branch `demo/gestao-integrada`. Antes de qualquer escrita, confirmar a branch atual, o remoto e o estado do working tree. Se não for a branch autorizada, interromper.
- Ler o código do SGP+ no GitHub (ou via Git, somente leitura), inclusive outras refs quando necessário para verificar regras. Não alterar arquivos do sistema, outras branches, tags, configurações do repositório, workflows, migrations, ambientes, bancos ou VPS. Não abrir PR, fazer merge, rebase com outras branches, force-push ou acionar deploy. Não criar novas branches.
- Os únicos arquivos que podem ser criados/editados/versionados para a demo são:
  - `demo/SGP_Demo.html`: artefato funcional único, HTML/CSS/JS/dados embutidos, sem servidor, serviços externos ou credenciais.
  - `demo/ESPECIFICACOES.md`: este documento, fonte viva de regras aprovadas, propostas, decisões pendentes, evidências de viabilidade, testes e evolução. Não criar documentos de checkpoint, relatórios, CLAUDE.md, changelogs, arquivos de dados ou scripts de teste adicionais no repositório para a demo.
- Arquivos temporários e testes executáveis podem ser gerados fora do working tree; não versioná-los. Antes de commit/push, verificar que o diff contém apenas os dois caminhos autorizados e nenhum segredo ou dado privado.
- O repositório é público, inclusive suas branches. Não inserir dados reais de clientes/colaboradores, registros de produção, nomes, OS, apontamentos, notas, metadados identificáveis, dumps, credenciais ou dados pessoais. Usar exemplos sintéticos no HTML público. Dados reais para validação devem ficar em cópia local privada, sem commit; seguir o procedimento abaixo. Não considerar simples troca de nomes uma anonimização suficiente quando datas, horas, quantidades e eventos reais permitem reidentificação.
- Não publicar o HTML como site, GitHub Pages ou deploy. O resultado é um arquivo HTML executável offline.
- Não implementar alteração no produto real. O código do SGP+ é fonte de consulta para verificar regras e complexidade; não é alvo das alterações.

### Ciclo de cada solicitação

1. Ler este documento e o HTML mais recente; sincronizar somente a branch autorizada.
2. Investigar o comportamento real no SGP+; registrar commit/ref e caminhos/funções/linhas relevantes. Distinguir regra existente, lacuna e proposta de regra nova.
3. Apresentar proposta com impactos nas telas, coerência dos indicadores, dependências, limitações dos dados e complexidade futura no produto (baixa, média ou alta, com justificativa).
4. Registrar propostas como PENDENTES aqui e aguardar aprovação do responsável. Não transformar sugestão em regra aprovada nem alterar o HTML por conta própria.
5. Após autorização, editar o mesmo HTML, sem arquivos por versão. Atualizar neste documento a regra aprovada, resultado, validações e pendências. Testar cálculos, navegação e simulação integrada.
6. Fazer commit e push somente para `demo/gestao-integrada`, respeitando alterações existentes. Relatar SHA, arquivos modificados, testes executados, limitações e link do HTML. Não criar outro documento de retorno: esta especificação é o registro permanente.

### Dados públicos e validação privada com o dump

- O HTML versionado é sempre a versão **pública sintética**. Os dados foram construídos do zero para representar situações, não obtidos por troca de nomes ou alteração superficial de registros reais.
- O dump saneado extraído do PostgreSQL 18 permanece exclusivamente na máquina autorizada do responsável, **fora do diretório Git**. O responsável indica o caminho local quando quiser testar exemplos reais. Não baixar nada da produção nem restaurar em bancos existentes. Nunca fazer commit/push do dump, SQL extraído, CSV, JSON real, relatórios contendo registros reais ou HTML privado.
- Claude Code local pode inspecionar o formato custom com `pg_restore --list` e, com autorização, extrair o esquema ou somente as tabelas/colunas indispensáveis para conferir regras. Preferir scripts locais que façam o processamento sem imprimir conteúdo bruto para a IA; usar metadados, resultados agregados e cenários mínimos autorizados. Não acessar credenciais, tabelas de autenticação, hashes de senha, contatos, notas livres ou dados de outras áreas. Não enviar registros reais ao modelo sem autorização específica e avaliação de tratamento de dados. Executar localmente não significa inferência de IA offline.
- As fontes relevantes para verificar no código são esteiras, nós STEP e suas hierarquias, apontamentos válidos, alocações diretas, colaboradores estritamente necessários, apontamentos extraesteira e eventos operacionais pertinentes. Conferir nomes e tipos de colunas com o código/migrations e catálogo antes de extrair. Excluir arquivados/deletados conforme regras atuais; não inferir percentuais ou datas faltantes.
- Quando o responsável autorizar gerar uma apresentação privada, criar **fora do repositório** uma cópia do HTML versionado e substituir apenas o JSON embutido no elemento `<script id="dataset" type="application/json">`, usando um script temporário local fora do Git. Associar os casos ilustrativos às atividades realmente verificadas quando houver exemplos compatíveis, sem forçar dados. Identificar o conjunto com `dataMode: "local"` e a data efetiva de extração em `snapshot`; cabeçalho, rodapé e datas da demo devem acompanhar o conjunto de dados. O HTML privado pode ser entregue diretamente ao responsável, nunca pelo GitHub público.
- Contrato do conjunto embutido: `snapshot` (YYYY-MM-DD), `dataMode` (synthetic/local), `conveyors` (id, name, status, start, end, completed), `activities` (id, cid, name, area, task, status, unit, qty, p, completed, direct), `people` (id, name, active), `entries` (id, aid, cid, person, date, time, minutes, pct, origin, qty), `extra` (id, person, date, minutes, description) e `cases` (n, aid, title, note, events). Manter integridade de referências e ordem cronológica dos apontamentos, e escapar JSON antes de embutir em HTML. `pct: null` significa evolução não informada. Os IDs internos podem ser remapeados; a identificação operacional da cópia privada deve respeitar os dados permitidos.
- Em cada ciclo, trabalhar e testar primeiro com dados sintéticos e fazer a revisão privada separadamente, quando solicitada. O retorno versionado é sempre o mesmo par de arquivos autorizados. A versão privada nunca substitui o HTML público no working tree.
- Antes de enviar ao GitHub, verificar o diff, o conteúdo embutido, o modo synthetic, a ausência de segredos e registros reais, os caminhos em stage e a branch. O commit deve incluir somente `demo/SGP_Demo.html` e/ou `demo/ESPECIFICACOES.md`. Não usar `git add .` nem `git push --all`.

## 3. Visões solicitadas

| Visão | Objetivo |
|---|---|
| Dashboard | Situação atual das esteiras, tempos, eficiência, alertas preventivos e horas por colaborador. |
| Produtividade por colaborador | Horas de esteira e extraesteira, atividades e contribuição individual, distinguindo atividades compartilhadas. |
| Consulta do colaborador | Consulta de atividades, apontamentos no período e alocações diretas atuais. |
| Evolução das esteiras | Detalhar hierarquia de atividades, prazos, previsto, apontado, evolução, eficiência e desvios. |
| Pendências operacionais | Apresentar problemas de prazos e qualidade dos dados, bem como alertas acionáveis. |
| Gestão de apontamentos | Consultar e simular correções, com transparência da origem e motivo. |
| Simulador de eficiência | Explorar cenários de eficiência e evolução, inclusive atividades em aberto, e propagar alterações aos painéis. |

O visual deve preservar os termos já familiares ao usuário do SGP+: usar **Evolução** e a barra de percentual, não “Evolução física”. Exibir valores em horas/minutos, percentuais, estado sem informação e alertas de forma compreensível.

## 4. Regras aprovadas para a demo

### 4.1. Período e seleção

- Filtros iniciais/finais do Dashboard e seleção de uma ou mais esteiras. Sem seleção explícita, considerar todas conforme os demais filtros.
- O escopo considera interseção inclusiva do prazo previsto com o período selecionado: `planned_start_date <= fim` e `planned_end_date >= início`. Conservar esteiras ainda abertas com prazo de conclusão vencido antes do início do período, para prevenção.
- Esteiras com datas ausentes, incompletas ou invertidas devem ser sinalizadas, sem inventar datas. Exceção operacional aplicada na demo: manter abertas inconsistentes no escopo, com indicação explícita; encerradas inconsistentes ficam fora do recorte datado e acessíveis na lista de inconsistências. Quando não houver filtro de data, apresentar todas conforme seleção e situação.
- Horas previstas: soma total dos tempos das atividades das esteiras selecionadas, sem rateio diário artificial. Horas apontadas no período: filtrar pela data de realização (não pela criação do registro). Para eficiência e alertas, usar o acumulado integral das atividades do escopo e os percentuais atuais. Não misturar com horas recortadas.
- Situação atual é fotografia, não reconstrução histórica. Canceladas podem compor o gráfico de situação, mas não os indicadores produtivos.
- Drill-down deve transportar o conjunto de IDs e, quando aplicável, o período e colaborador do Dashboard.
- Gráficos de situação e de horas por colaborador permitem seleção independente entre rosca, pizza e barras; formato não muda valores, classificação nem escopo.

### 4.2. Eficiência por atividade

- P = tempo previsto unitário × quantidade prevista; A = minutos válidos acumulados; E = último percentual de evolução válido informado, de 0 a 100.
- Tempo previsto equivalente ao avanço = P × E / 100.
- Eficiência = (tempo previsto equivalente / A) × 100; calculável somente com P > 0, A > 0 e E conhecido. Não substituir percentual nulo por 0 nem por 100. Exibir “não informada” quando pertinente.
- Desvio frente ao avanço = A − tempo previsto equivalente; positivo significa esforço superior ao previsto para o avanço informado.
- Consumo do tempo = A / P × 100 (P > 0). Consumo e eficiência são indicadores diferentes.
- Agregação de eficiência: razão das somas do equivalente e do apontado das atividades calculáveis, não média aritmética de percentuais. Informar cobertura e quantidade de atividades calculáveis. Evolução agregada deve ser ponderada pelo previsto das atividades com percentual conhecido.
- Atividades abertas com horas devem compor a análise; conclusão não é condição para medir eficiência. Quantidade executada não deve ser confundida com percentual da atividade.

### 4.3. Gestão preventiva

- Tolerância inicial da demo: 10% de tempo equivalente ao avanço, ajustável por esteira e atividade. Herança proposta no sistema: padrão → matriz (cópia ao criar esteira) → esteira → atividade; prevalece a definição mais específica.
- A tolerância altera apenas classificação, não eficiência, percentual, previsto ou apontado. Limite do orçamento integral continua valendo.
- Atividades em aberto e esteiras não finalizadas/não canceladas são população dos alertas preventivos.
- Categorias sem dupla contagem principal: sem apontamento; sem previsão positiva; tempo excedido (A > P); limite atingido (A = P e evolução não confirmada em 100%); risco não avaliado (há horas, avanço desconhecido, orçamento ainda não esgotado); tempo sem avanço (E = 0 confirmado); risco de desvio (A > equivalente × (1 + tolerância/100)); dentro da tolerância (equivalente < A ≤ limite tolerado); dentro do previsto.
- Qualidade de dados de evolução é indicador independente: atividades abertas com horas e sem evolução informada, inclusive as já no limite ou excedidas. Espera-se redução desse indicador quando os apontamentos passarem a conter evolução.
- Projeção estimada de tempo final = A × 100 / E, quando A > 0, P > 0 e E > 0, supondo manutenção do ritmo médio. Não inferir projeção com evolução desconhecida ou zero. Desvio projetado = projeção − P; apresentar hipótese de proporcionalidade.

### 4.4. Produtividade e simulações

- Horas individuais são atribuídas ao autor do apontamento; eficiência de atividade compartilhada é coletiva. Não ratear avanço entre colaboradores sem dados. Eficiência individual demonstrada apenas para atividades com apontamentos exclusivos daquele colaborador.
- Horas extraesteira não pertencem a uma OS e não compõem eficiência de esteira. Filtro por OS exclui extraesteira.
- A edição simulada do apontamento/evolução (inclusive atividades abertas) deve refletir imediatamente em todos os quadros dependentes: atividade, esteira, Dashboard, produtividade, consulta, pendências e gestão de apontamentos.
- Permitir ajuste do tempo realizado, percentual via barra e tolerância; distinguir ausente de 0; registrar histórico simulado e permitir restaurar atividade/dados originais. Preservar regras existentes de conclusão e reabertura; não alterar status automaticamente por inferência.
- Evolução regularizada administrativamente deve ter origem identificada e não ser apresentada como medição histórica.

## 5. Verificação inicial no código do SGP+

Referência: commit inicial da main indicado no cabeçalho, leitura de backend. O Claude Code deve conferir e aprofundar estas evidências, inclusive frontend, migrations, DTOs e testes.

| Tema | Evidência inicial | Diferença/proposta |
|---|---|---|
| Dashboard Operacional | `server/src/modules/dashboard/dashboard.service.ts:49-89`; `dashboard.repository.ts:5-20,49-68,97-115` | A lista de esteiras e somas previstas atuais são globais; período recorta horas realizadas. Novo escopo por interseção é proposta aprovada para demo. |
| Dashboard Gerencial | `dashboard.service.ts:189-212` | Período filtra finalizadas por conclusão, não todos os totais. Não prometer reconstrução histórica. |
| Validação do intervalo | `server/src/modules/dashboard/dashboard.period.ts:56-75` | Data civil inicial e final inclusivas (São Paulo); consulta até 00:00 do dia seguinte, exclusive. |
| Evolução das Esteiras | `server/src/modules/conveyor-progress/conveyor-progress.repository.ts:80-99` | Filtros atuais `planned_start_date >= início` e `planned_end_date <= fim` exigem contenção integral; não são a nova regra de interseção. `created_at` apenas ordena. |
| Visão operacional | `server/src/modules/conveyor-progress/production-overview.service.ts:26-44` | Separa escopo de prazo previsto, apontamentos por período e pendências acumuladas. |

Complexidade inicial a avaliar (não compromisso de implantação):
- Baixa: alternar formato dos gráficos e apresentar dados já retornados, quando o contrato de dados for suficiente.
- Média: filtro único coerente, escopo compartilhado, drill-down, agregações de produtividade/eficiência e alertas calculados no backend.
- A confirmar: parametrização persistente herdada da matriz e edição/auditoria de evolução, pois podem requerer novos campos, regras, API, migrations e testes.
- Alta/pendente: qualquer reconstrução histórica de status, previsão ou evolução se não houver eventos completos e snapshots adequados. Não vender antes da auditoria.

## 6. Critérios mínimos de aceite

- O HTML abre diretamente, sem rede, backend ou instalação; funciona nos tamanhos desktop e mobile e preserva navegação integrada.
- Períodos distintos alteram quantidade de esteiras, previsto e horas do período; testar fronteiras inclusivas, atraso anterior, datas inválidas, encerradas e múltipla seleção. Drill-down confere com o escopo.
- Gráficos nos três formatos preservam totais e acesso aos detalhes. Recorte vazio é tratado sem divisão por zero.
- Exemplo sintético: P=120 min, A=80 min, E=40% → equivalente=48 min, eficiência=60%, desvio=+32 min, projeção=200 min; risco de desvio com tolerância de 10%.
- Cobrir evolução nula, 0%, 100%, ausência de previsão, tempo zero, limites de tolerância, atividade compartilhada, atividade concluída/aberta e esteira cancelada.
- Ao editar uma atividade, comparar painel, esteira, colaborador e alertas antes/depois; restaurar originais e conferir retorno aos totais. Mudar tolerância não muda eficiência.
- Conferir acesso sem credenciais, dados sintéticos e ausência de conteúdo de produção. Verificar diff restrito aos dois arquivos e branch remota autorizada.
- Registrar testes realmente executados (não confundir testes de lógica com conferência em navegador) e lacunas pendentes aqui.

## 7. Registro de evolução e próximos passos

| Estado | Item |
|---|---|
| APROVADO | Objetivos, escopo de telas, regras das seções 3–4 e fluxo de trabalho. |
| CONCLUÍDO | HTML público autossuficiente, 16 esteiras, 81 atividades, 55 apontamentos de esteira, 8 colaboradores e 10 cenários integralmente fictícios. Base de referência sintética de 15/06/2026. |
| CONCLUÍDO | Claude Code (16/12/2026): auditoria de aderência do HTML ao código da referência. Resultado e propostas na seção 8. |
| PENDENTE | Aprovação das propostas P01–P14 e das decisões DD-01 a DD-05 (seção 8). Nenhuma proposta foi implementada no HTML. |

### Validação da entrega inicial

- Cálculo de escopo público: 16 esteiras sem período, 11 no recorte de 01/06 a 15/06/2026 (inclui uma com atraso anterior e três abertas com datas inconsistentes). Tempo previsto total em minutos: 8.090 sem período, 5.565 no recorte. Horas apontadas em minutos: 4.710 sem período, 2.688 no recorte.
- Testes automatizados em Node/VM com DOM simulado: renderização das sete telas e abas do simulador, seleção múltipla, mudança de período, três formatos dos gráficos, propagação de escopo aos detalhes, revisão da atividade de 120/80 min com 40% (eficiência 60%, desvio +32 min, projeção 200 min), tolerância e restauração. Todos passaram.
- Sintaxe JavaScript e integridade do JSON embutido verificadas. Nenhuma dependência externa de script/estilo.
- Pendente: validação visual em navegador real (desktop/mobile) no ambiente local do responsável; nenhuma alegação de validação visual foi feita.
- Próxima tarefa do Claude Code: revisar a aderência das regras aos arquivos do SGP+ e registrar propostas com impacto, riscos e complexidade nesta especificação. Não implementar proposta nova antes da aprovação.

Em cada ciclo, atualizar este registro e as seções pertinentes com decisão, motivação, fonte no código, dependências, testes e SHA quando disponível. Não criar versões separadas deste documento nem do HTML.

## 8. Auditoria de aderência da demo ao SGP+ — ciclo 16/12/2026

Referência auditada: `HEAD` da branch `demo/gestao-integrada` (`54d8b8d0`), cujo código do sistema é idêntico a `main` `92819ba8` (versão `1.12.8` em `app-version.json`; migrations até `0055`). Leitura estática de backend, frontend e migrations. Nenhum dado do dump foi utilizado. Todas as propostas abaixo estão **PENDENTES** de aprovação; nada foi implementado no HTML.

Legenda de complexidade futura no produto: **Baixa** (ajuste de tela/rótulo com dados já retornados), **Média** (novo cálculo/DTO no backend, sem migration, com testes), **Alta** (migration, nova regra persistente, auditoria, RBAC ou alteração de fluxo operacional).

### 8.1. Pontos aderentes (sem ajuste)

| Tema | Demo | SGP+ | Referência |
|---|---|---|---|
| Previsto da atividade | `unit × qty` | `planned_minutes × planned_quantity` (quantidade inválida → 1) | `server/src/shared/activityOperationalQuantity.ts` (`resolveActivityPlannedTotalMinutes`, `sqlConveyorStepPlannedTotalMinutes`) |
| Apontamento válido | registros ativos | `conveyor_time_entries.deleted_at IS NULL` | `conveyor-progress.repository.ts:189-241` |
| Horas no período pela data de realização | `entry.date` | `entry_at` em `[início, dia seguinte)` no fuso de SP | `dashboard.repository.ts:101-120`; `dashboard.period.ts:56-75` |
| Percentual 0–100 inteiro, nulo ≠ 0 | `pct: null` | `session_completion_pct SMALLINT NULL`, Zod `int().min(0).max(100).nullable()` | migration `0046`; `conveyorAssignments.schemas.ts:78` |
| 100% não conclui; conclusão abaixo de 100% permitida | sim | tempo ou percentual isolados nunca concluem o STEP | `production-time-entries.service.ts:106` |
| Extraesteira fora de OS e da eficiência | sim | tabela própria `operational_extra_time_entries`, catálogo de descrições, origem `WEB`/`PRODUCTION` | migrations `0030`, `0031`, `0052` |
| Eventos de conclusão/reabertura | `CONVEYOR_STEP_COMPLETED`/`REOPENED` | mesmos tipos | `conveyors/operational-events/conveyor-operational-events.types.ts:4-29`; `conveyor-step-operational.service.ts:127,405` |
| Pendências excluem concluídas | sim | exclui `COMPLETED` e `ABORTED` e saldo zero | `production-pending.service.ts:34,88` |
| Datas previstas civis | `start`/`end` | `planned_start_date`/`planned_end_date` DATE anuláveis | migration `0055` |

### 8.2. Propostas

#### P01 — Ciclo de vida completo de atividades e esteiras na demo
1. **SGP+ atual:** STEP aceita `PENDING`, `IN_PROGRESS`, `BLOCKED`, `COMPLETED`, `REOPENED`, `ABORTED` (dispensada). `ABORTED` tem previsto efetivo 0 nos agregados, fica fora da eficiência e das pendências. Esteiras têm também `EM_ELABORACAO` e `AGUARDANDO_PLANEJAMENTO`.
2. **Demo:** atividades só `PENDING`/`COMPLETED` (`REOPENED` aparece apenas no filtro, sem dados); `pending(a)` trata tudo que não é `COMPLETED` como aberto, logo uma dispensada seria contada como carga e alerta. Esteiras sem os dois status iniciais.
3. **Ajuste recomendado:** incluir no conjunto sintético atividades `IN_PROGRESS`, `BLOCKED`, `REOPENED` e `ABORTED` (rótulo “Dispensada”), e esteiras `EM_ELABORACAO`/`AGUARDANDO_PLANEJAMENTO`. Excluir `ABORTED` do previsto, da eficiência, dos alertas e das pendências, mantendo as horas apontadas visíveis. Atualizar `statusNames`, cores e filtros.
4. **Complexidade no produto:** não se aplica (regra já existe). Na demo: baixa.
5. **Riscos/limitações:** amplia contagens dos testes de referência (16 esteiras/81 atividades) — recalcular os valores da seção 7.
6. **Referências:** `server/migrations/0050_conveyor_nodes_step_aborted.sql:10-21`; `conveyor-progress.service.ts:34-58,140-170`; `production-pending.service.ts:34,88`; `server/src/shared/operationalBucket.ts:65-86`.

#### P02 — Eficiência: fórmula pela evolução (demo) × fórmula de tempo (SGP+)
1. **SGP+ atual:** eficiência = `P / A × 100` (previsto total ÷ realizado), inclusive para atividade aberta (`isPartial`), usando o previsto integral mesmo sem conclusão (EV-F04). Classificação fixa: `MAIS_RAPIDO`, `DENTRO_DO_PREVISTO`, `LEVE_DESVIO` (≤10%), `ATENCAO` (≤30%), `CRITICO` (>30%). Consolidação = razão das somas (já ponderada). O percentual de evolução não é lido.
2. **Demo:** eficiência = `(P × E / 100) / A × 100`, somente com `E` conhecido; consolidação ponderada com cobertura.
3. **Ajuste recomendado (demo):** manter a fórmula aprovada e exibir, no detalhe da atividade e da esteira, a linha comparativa “Eficiência atual do SGP+ (tempo total)” = `P/A`, com a classificação atual de 10%/30%, para evidenciar aos gestores a diferença e o motivo da mudança. Indicar que a faixa fixa de 10% do sistema e a tolerância configurável da demo (P10) são conceitos distintos.
4. **Complexidade no produto:** **Média-alta** — novo campo no DTO de progresso, leitura do último percentual válido (P08), duas eficiências coexistindo durante a transição, ajustes em tela, PDF e Excel (`production-overview.export.ts`) e testes de `conveyorProgressMetrics`.
5. **Riscos/limitações:** no dump de 10/12 nenhum apontamento possuía percentual; até o saneamento (SESSION_CHECKPOINT §5) a eficiência pela evolução fica quase sem cobertura em dados reais. A hipótese de proporcionalidade ainda depende de validação funcional.
6. **Referências:** `server/src/shared/conveyorProgressMetrics.ts:70-90,116-163,165-228`; `conveyor-progress.service.ts:47-58`.

#### P03 — “Evolução” do SGP+ é consumo de horas
1. **SGP+ atual:** `progressPercent = round(A / P × 100)`; a tela Evolução das Esteiras mostra “Evolução média” como média aritmética desses percentuais (EV-F01/EV-F02).
2. **Demo:** Evolução = último percentual informado; agregação ponderada pelo previsto com cobertura; consumo exibido separadamente.
3. **Ajuste recomendado:** na demo, adicionar nota curta na tela Evolução das esteiras: “No SGP+ atual a barra Evolução representa consumo do previsto”. No produto, renomear o indicador atual para “Consumo do previsto” e introduzir a Evolução real ponderada, preservando o termo “Evolução” para o percentual informado (seção 3).
4. **Complexidade no produto:** **Média** — rótulos, cálculo ponderado, testes de tela (`conveyorProgressPage.test.ts` espera “Evolução média”), PDF/Excel.
5. **Riscos:** usuários já interpretam a barra atual; mudança de significado exige comunicação. Dependência de P08.
6. **Referências:** `conveyorProgressMetrics.ts:112`; `src/features/conveyor-progress/ConveyorProgressSummary.tsx:33,52`; `src/domain/conveyor-progress/conveyorProgressDisplay.ts:141`.

#### P04 — Escopo por período: interseção (demo) × contenção e totais globais (SGP+)
1. **SGP+ atual:** (a) Evolução das Esteiras/Pendências: contenção `planned_start_date >= início` e `planned_end_date <= fim`, confirmada pela Tati (checkpoint D01: “não reintroduzir overlap”); (b) Dashboard Operacional/Gerencial: lista e previstos são globais, o período só recorta horas realizadas e conclusões; (c) com período de apontamentos, a Evolução calcula eficiência com horas **recortadas** contra previsto **integral**.
2. **Demo:** interseção inclusiva, atrasos anteriores ainda abertos e abertas com datas inconsistentes no escopo; eficiência sempre com acumulado integral.
3. **Ajuste recomendado:** manter a interseção somente no Dashboard da demo (regra 4.1 aprovada) e registrar na tela a diferença para o Painel/Evolução. Para o produto, decidir (DD-01) se a interseção vale para o Dashboard enquanto a contenção permanece nos painéis operacionais. Corrigir no produto a mistura (c): eficiência deve usar acumulado integral; o período só deve recortar a coluna de horas do período.
4. **Complexidade no produto:** **Média** — serviço de escopo compartilhado no backend, novos parâmetros no Dashboard, testes de fronteira; sem migration.
5. **Riscos:** conflito com decisão de negócio já tomada para o Painel; dois critérios de período em telas diferentes podem confundir sem explicação explícita.
6. **Referências:** `conveyor-progress.repository.ts:80-87,195-202`; `conveyor-progress.service.ts:271-303`; `production-overview.service.ts:28-50`; `dashboard.service.ts:49-110,186-212`.

#### P05 — Validação das datas do período
1. **SGP+ atual:** o Dashboard exige as duas datas (“Informe a data inicial/final.”) e rejeita data inicial posterior à final (HTTP 400).
2. **Demo:** completa automaticamente a data ausente (fim = fotografia; início = menor início previsto) e ajusta silenciosamente datas invertidas.
3. **Ajuste recomendado:** reproduzir as mensagens do sistema (exigir as duas datas e não corrigir automaticamente), ou registrar o autocompletar como proposta de UX (DD-02).
4. **Complexidade no produto:** Baixa (se for adotado o autocompletar).
5. **Riscos:** autocompletar silencioso altera o escopo sem o gestor perceber.
6. **Referências:** `server/src/modules/dashboard/dashboard.period.ts:56-75`; demo `updateFilter` (`SGP_Demo.html`, linha 396).

#### P06 — Classificação de atraso
1. **SGP+ atual:** um único estado `em_atraso`: `planned_end_date < hoje` para qualquer esteira não finalizada/não cancelada (inclusive em elaboração e planejamento); sem atraso de início. D01 (atraso de início e de conclusão coexistentes) está aprovado, mas implementação e auditoria de consumidores pendentes.
2. **Demo:** atraso de início só para `A_INICIAR`; atraso de conclusão só para `A_INICIAR`/`EM_ANDAMENTO`; datas ausentes/incompletas/invertidas sinalizadas.
3. **Ajuste recomendado:** decidir (DD-03) se esteiras em planejamento com fim vencido devem aparecer como atraso de conclusão (como no sistema). Recomendação: sim, com rótulo próprio (“Prazo vencido em planejamento”), para não ocultar casos que o sistema já mostra.
4. **Complexidade no produto:** **Média** — D01 completo exige função de classificação compartilhada back/front (`operationalBucket.ts` e `src/lib/backlog/operationalBuckets.ts`), drill-down e testes.
5. **Riscos:** divergência de contagem entre Dashboard atual e demo durante a apresentação.
6. **Referências:** `server/src/shared/operationalBucket.ts:50-63,88-106`; `dashboard-drilldown.service.ts:19-53`.

#### P07 — Origem da evolução
1. **SGP+ atual:** apontamento normal grava `metadata_json.progressOrigin = 'COLLABORATOR'` quando há percentual; Modo Fábrica grava `accessChannel = 'PRODUCTION_AVATAR_PIN'` sem `progressOrigin`; `SYSTEM_BACKFILL` está apenas planejado (saneamento NÃO executado).
2. **Demo:** origens `USER_ACTION`, `SYSTEM_BACKFILL`, `SIMULATION`; o legado aparece como já regularizado.
3. **Ajuste recomendado:** renomear `USER_ACTION` → `COLLABORATOR` no contrato do conjunto; incluir origem “Modo Fábrica” (canal) e “não identificada”; rotular os 100% regularizados como “cenário após saneamento previsto”.
4. **Complexidade no produto:** Baixa para exibir a origem (dado já persistido); Média se a origem precisar entrar em filtros e indicadores.
5. **Riscos:** apresentar o saneamento como fato consumado.
6. **Referências:** `conveyorAssignments.service.ts:410,442,484`; `production-time-entries.service.ts:323`; SESSION_CHECKPOINT §5.

#### P08 — Recuperação do último percentual válido
1. **SGP+ atual:** Minhas atividades recupera o último percentual global por `entry_at DESC, created_at DESC, id DESC`; o Kiosk recupera por colaborador (EV-F04.04); a Evolução das Esteiras não lê o campo.
2. **Demo:** último não nulo por ordem de `id`.
3. **Ajuste recomendado:** ordenar na demo por `date`, `time` e `id`. No produto, incluir `session_completion_pct` em `listTimeEntriesForConveyors` com a mesma ordenação global e uniformizar o Kiosk (decisão já registrada como pendente no checkpoint).
4. **Complexidade no produto:** **Média** — consulta, DTO e testes; Kiosk exige decisão de UX.
5. **Riscos:** nenhum no conjunto sintético atual (ordem por id coincide com a cronológica); passa a importar com dados reais ou apontamentos retroativos.
6. **Referências:** `my-activities.repository.ts:55-63`; `conveyors/conveyorNodeWorkload.repository.ts:111-143`; `conveyor-progress.repository.ts:189-241`.

#### P09 — Correção gerencial de apontamentos
1. **SGP+ atual:** `PATCH` de apontamento de esteira altera **um** campo por vez (minutos **ou** quantidade executada), motivo obrigatório, controle de concorrência por `expectedUpdatedAt`, evento `time_entry_edited_by_manager`, permissão `time_entries.edit_any`. Remoção com `time_entries.delete_any` e escolha `KEEP_COMPLETED`/`REOPEN`. Extraesteira: só minutos. **Não existe correção do percentual de evolução.**
2. **Demo:** altera minutos, quantidade e percentual no mesmo ato; cria apontamentos simulados; sobrescreve o percentual do registro.
3. **Ajuste recomendado (demo):** separar visualmente “correção existente no SGP+” (minutos/quantidade, com motivo) de “proposta” (percentual), com selo de proposta. Para o produto, correção de percentual como novo valor auditado (`progressOrigin = MANAGER_CORRECTION`, valor anterior preservado no metadata e evento), nunca sobrescrita silenciosa.
4. **Complexidade no produto:** **Alta** — nova regra de auditoria, RBAC (reutilizar `time_entries.edit_any` ou nova permissão), impacto na recuperação do último valor e nos indicadores.
5. **Riscos:** reescrita de histórico (regra crítica do PROJECT_CONTEXT); conflito com conclusão/reabertura.
6. **Referências:** `conveyorAssignments.service.ts:1046-1180`; `conveyorAssignments.routes.ts:79-90`; `manager-time-entries.schemas.ts:18-35`; `manager-time-entries.routes.ts:197-201`; migration `0053`.

#### P10 — Tolerância configurável e herança da matriz
1. **SGP+ atual:** não há tolerância persistida. A esteira guarda a origem da estrutura como snapshot (`origin_register` `MANUAL`/`BASE`/`HYBRID`, `base_ref_snapshot`, `base_version_snapshot`), sem FK; `conveyor_bases.source_type` aceita `MATRIX`.
2. **Demo:** tolerância 10% simulada por esteira/atividade; afirma que “não há vínculo de origem com matriz” — isso é limitação do conjunto da demo, não do sistema.
3. **Ajuste recomendado:** corrigir o texto da demo e acrescentar ao contrato um campo opcional `origin` da esteira. Para o produto, tolerância como cópia no momento da criação (snapshot), coerente com o modelo atual de snapshots.
4. **Complexidade no produto:** **Alta** — migrations em matriz/base/esteira/STEP, regra de herança, edição auditada, UI de configuração e testes.
5. **Riscos:** confusão com a faixa fixa de 10% da classificação atual (P02); alteração retroativa de tolerância muda alertas passados.
6. **Referências:** `server/migrations/0004_conveyor_bases_and_nodes.sql:22-29`; `0005_conveyors_and_nodes.sql:20-21`; `conveyors.service.ts:825-829`; `conveyorProgressMetrics.ts:70-77`.

#### P11 — Produtividade e consulta do colaborador
1. **SGP+ atual:** Jornada do colaborador (horas de esteira e extraesteira por período), Saúde operacional e “Carga por colaborador” no Dashboard (alocações e horas totais, sem período). Alocação distingue principal/apoio e colaborador/equipe. Não há eficiência individual.
2. **Demo:** produtividade com horas por período e “eficiência exclusiva” (atividades com um único autor); alocações diretas sem principal/apoio.
3. **Ajuste recomendado:** marcar “eficiência exclusiva” como indicador novo em validação (DD-04) e exibir principal/apoio nas alocações.
4. **Complexidade no produto:** **Média** — agregação no backend reaproveitando a Jornada; sem migration.
5. **Riscos:** leitura como avaliação de desempenho individual; amostra pequena de atividades exclusivas.
6. **Referências:** `server/src/modules/operational-journey/operational-journey.repository.ts:43-164`; `dashboard.repository.ts:128-170`; `production-pending.service.ts:96-99`.

#### P12 — Canceladas e dispensadas nos totais do Dashboard
1. **SGP+ atual:** previsto dos STEPs soma todos os ativos (`is_active`), inclusive de esteiras canceladas e STEPs `ABORTED`; horas totais incluem canceladas.
2. **Demo:** canceladas fora dos indicadores produtivos.
3. **Ajuste recomendado:** manter a regra da demo e propor ao produto excluir canceladas e dispensadas do previsto produtivo, exibindo-as à parte.
4. **Complexidade no produto:** Baixa-média — filtros SQL e testes do Dashboard.
5. **Riscos:** totais do Dashboard atual mudarão; comunicar.
6. **Referências:** `dashboard.repository.ts:57-77`.

#### P13 — Divergência interna do SGP+ (filtro de atividade inativa)
1. **SGP+ atual:** Pendências e Dashboard filtram `step.is_active = TRUE`; a Evolução das Esteiras não filtra `is_active`. Possível diferença de previsto entre telas.
2. **Demo:** não representa `is_active`.
3. **Ajuste recomendado:** nenhum na demo; verificar com o dump (contagem agregada de STEPs inativos não excluídos) e, se houver, propor correção ao produto.
4. **Complexidade no produto:** Baixa.
5. **Riscos:** somente leitura de código; a existência de casos reais não foi verificada.
6. **Referências:** `conveyor-progress.repository.ts:136-157`; `production-pending.service.ts:84-86`; `dashboard.repository.ts:57-67`.

#### P14 — Alertas preventivos e projeção
1. **SGP+ atual:** inexistentes; só há classificação de desvio sobre o previsto total e `exceededMinutes`.
2. **Demo:** categorias preventivas, qualidade dos dados de evolução e projeção `A × 100 / E`.
3. **Ajuste recomendado:** manter como proposta; destacar o indicador de qualidade dos dados como pré-requisito (sem percentual não há alerta avaliável).
4. **Complexidade no produto:** **Média** (cálculo no backend) após P02/P08; **Alta** com tolerância configurável (P10).
5. **Riscos:** cobertura atual de percentuais praticamente nula nos dados reais; risco de alertas “não avaliados” dominarem o painel.
6. **Referências:** `conveyorProgressMetrics.ts:104-114`; `conveyor-progress.service.ts:301-321`.

### 8.3. Decisões humanas pendentes

| ID | Decisão |
|---|---|
| DD-01 | Interseção no Dashboard e contenção no Painel/Evolução podem coexistir no produto? (P04) |
| DD-02 | Datas do período: exigir ambas (regra atual) ou autocompletar? (P05) |
| DD-03 | Esteiras em elaboração/planejamento com fim vencido contam como atraso de conclusão? (P06) |
| DD-04 | “Eficiência exclusiva” por colaborador deve ser apresentada aos gestores? (P11) |
| DD-05 | Correção gerencial do percentual de evolução entra no escopo futuro? (P09) |

Prioridade sugerida para a próxima edição do HTML, após aprovação: P01, P07, P08 e P05 (baixo esforço, maior fidelidade); depois P02/P03 (comparativo com o sistema atual) e P09/P10 (rotulagem de propostas).

### 8.4. Registro do ciclo

- TASK_ID: `demo-aderencia-sgp`. Data: 16/12/2026. Status: análise concluída; propostas pendentes de aprovação.
- Branch `demo/gestao-integrada`; SHA inicial `54d8b8d0da7a8ec2b9f3fca2f896f43a50255b9f`; working tree inicial limpo e alinhado com `origin/demo/gestao-integrada`.
- Arquivos alterados: somente `demo/ESPECIFICACOES.md`. `demo/SGP_Demo.html` inalterado. Nenhuma migration, workflow, outra branch ou ambiente envolvido. Dump não utilizado.
- Validação: leitura estática do código; `git diff --stat` e `git status` conferidos. Build, lint e testes não executados (não houve alteração de código nem do HTML).
- Retorno: por instrução do responsável e pela seção 2 desta especificação, este registro substitui o arquivo `docs/ai/returns/<TASK_ID>-retorno.md` exigido pelo `CLAUDE.md`; nenhum arquivo novo foi criado.
- Commit/push: autorizados pelo responsável em 16/12/2026; commit exclusivo deste documento na branch `demo/gestao-integrada` (SHA informado na resposta ao responsável e no histórico Git).
- Uso/tokens disponíveis: INDISPONÍVEL — a sessão não fornece métrica confiável.
