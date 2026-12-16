# SGP+ — Especificações vivas da demonstração integrada

Última revisão: 15/12/2026  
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
| PENDENTE | Claude Code: revisão do HTML e auditoria de aderência ao código da referência; propor ajustes e estimar complexidade de implementação. Aguardar aprovação antes de implementar propostas. |

### Validação da entrega inicial

- Cálculo de escopo público: 16 esteiras sem período, 11 no recorte de 01/06 a 15/06/2026 (inclui uma com atraso anterior e três abertas com datas inconsistentes). Tempo previsto total em minutos: 8.090 sem período, 5.565 no recorte. Horas apontadas em minutos: 4.710 sem período, 2.688 no recorte.
- Testes automatizados em Node/VM com DOM simulado: renderização das sete telas e abas do simulador, seleção múltipla, mudança de período, três formatos dos gráficos, propagação de escopo aos detalhes, revisão da atividade de 120/80 min com 40% (eficiência 60%, desvio +32 min, projeção 200 min), tolerância e restauração. Todos passaram.
- Sintaxe JavaScript e integridade do JSON embutido verificadas. Nenhuma dependência externa de script/estilo.
- Pendente: validação visual em navegador real (desktop/mobile) no ambiente local do responsável; nenhuma alegação de validação visual foi feita.
- Próxima tarefa do Claude Code: revisar a aderência das regras aos arquivos do SGP+ e registrar propostas com impacto, riscos e complexidade nesta especificação. Não implementar proposta nova antes da aprovação.

Em cada ciclo, atualizar este registro e as seções pertinentes com decisão, motivação, fonte no código, dependências, testes e SHA quando disponível. Não criar versões separadas deste documento nem do HTML.
