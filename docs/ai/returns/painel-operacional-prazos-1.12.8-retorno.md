# TASK_ID: painel-operacional-prazos-1.12.8
Data: 14/12/2026. Branch: feature/painel-operacional-prazos-1.12.8.
Base develop: 8cab725be81f38e8eb1f8bfc78ca4a5e38edb318. Base da revisão estrutural: 4e9d2d9ba585b59279136ca57bdabdd9a5c46646.
Status: implementação candidata, sem promoção; validação de CI, testes com PostgreSQL descartável e reconciliação do dump ainda pendentes.
- Versão 1.12.8 mantida. Migration 0055 aditiva, DATE anuláveis, sem índices nesta etapa; texto original preservado.
- GET /conveyors lista/detalhe devolve plannedStartDate e plannedEndDate (YYYY-MM-DD); sem conversão de fuso. A gravação continua compatível com o contrato prazoEstimado e o trigger sincroniza as colunas na transação. Escrita exclusivamente nativa e remoção do legado são etapas futuras; não autorizadas agora.
- Painel filtra datas estruturadas, início >= limite inicial e fim <= limite final; cards globais não são filtrados. Paginação permanece no cliente. Detalhe e classificação existente de atraso de fim no Painel/Dashboard/drilldown usam a data nativa e dia civil de São Paulo. Não altera ciclo de vida, prazo de início como indicador de atraso, eventos históricos, regras de atraso dos demais módulos ou permissões.
- Testes adicionados: filtros, exibição, drilldown e migration em schema descartável; execução ainda não confirmada. Não há checkout local completo nesta sessão. Sem benchmark ou acesso ao banco/VPS.
- Antes de integrar: executar migration na cópia descartável do dump mascarado, validar contagens, registros sem prazo, textos não convertidos, intervalos invertidos e alteração/remoção de prazos; confirmar todos os consumidores de estimated_deadline em auditoria D01. Só então decidir promoção. Deploy e execução de migration em banco compartilhado exigem autorização.
- Verificação sugerida: SELECT id, estimated_deadline, planned_start_date, planned_end_date FROM conveyors WHERE (NULLIF(trim(estimated_deadline),'') IS NOT NULL AND planned_start_date IS NULL AND planned_end_date IS NULL) OR planned_start_date > planned_end_date;
- Verificação de equivalência: SELECT count(*) FROM conveyors c CROSS JOIN LATERAL sgp_conveyor_planned_dates(c.estimated_deadline) p WHERE c.planned_start_date IS DISTINCT FROM p.start_date OR c.planned_end_date IS DISTINCT FROM p.end_date; esperado 0.
- Nenhuma alteração em main/homol/develop/VPS. Sem força de atualização. SHA final verificável na branch/PR. Uso/tokens disponíveis: INDISPONÍVEL.

## Complemento — limpeza visual e avaliação de filtros (14/12/2026)
- Removidas as três frases explicativas sobre buckets/totais, a linha auxiliar de situação e o botão desabilitado Mais filtros (em breve), no Painel Operacional de Esteiras. Preservados os avisos de intervalo inválido, chips e demais controles.
- Avaliação: a lista filtrada já está disponível em `filtered` antes da paginação. A troca de `computeBacklogKpis(allRows)` por `computeBacklogKpis(filtered)`, com dependência correspondente, torna os cards sensíveis aos filtros ativos sem novas consultas ao backend. Complexidade baixa; validar clique em card, restauração de situação Todas, ausência de resultados, canceladas (não há card próprio), paginação e combinação de filtros.
- Alteração da semântica dos cards não implementada nesta revisão: solicitada avaliação de complexidade. Período padrão e inclusão de esteiras anteriores abertas permanecem pendentes de implementação. Não alterar migration, API, banco, develop/homol/main/VPS.
- Testes/build da limpeza visual não executados localmente nesta sessão; dependem do CI e validação local.

## Complemento — filtros e período padrão
- Cards derivados de filtered antes da paginação, inclusive situação, busca, prioridade, responsável, datas e filtros ARGOS quando habilitados. Segundo clique no card limpa situação; a aba é preservada. Card Canceladas visível quando houver resultado ou situação selecionada, garantindo conciliação.
- Período automático: primeiro/último dia do mês civil SP. Operacional inclui abertas de meses anteriores e sem prazo (não ocultar pendências), exclui início futuro; inclui finalizadas no mês e canceladas já selecionadas pela aba do servidor. Histórico usa interseção do prazo com mês ou conclusão no mês. Período manual usa limites estritos; vazio = sem restrição, preservado por plannedPeriod=custom. Links de Dashboard com situação/janela explícita preservam universo legado. Botão Mês atual restaura padrão; Consultar retorna com query original.
- Alterações exclusivamente frontend; sem migration adicional, sem novas requisições por filtros locais, sem promoção. Testes adicionados; build/CI e validação funcional ainda pendentes.

## Complemento — listagem e limpeza de filtros
- Tabela inclui Início previsto e Fim previsto (dd/mm/aaaa, sem horário, travessão quando ausente), reutilizando a mesma resolução das datas dos filtros; mantém o dado de criação original e renomeia Entrada para Data Cadastramento. Ajustada largura mínima com rolagem horizontal já existente.
- Limpar filtros remove busca, situação, prioridade, responsável, prazos e recortes de conclusão, reseta ARGOS e retorna à página 1. Mantém aba selecionada e preferência por página. Datas ficam vazias até Mês atual, e cards recalculam sobre a mesma lista filtrada. Testes adicionados para limpeza e resolução das datas; execução pendente.
- Sem alterações no backend, banco, migration ou demais branches/ambientes.

## Complemento — obrigatoriedade de datas (14/12/2026)
- Nova regra aprovada: início/fim previstos obrigatórios, válidos e início <= fim, na criação manual/documental e edição de dados/estrutura. UI reaproveita datas DATE da consulta e exige regularização dos legados; não inventa datas. Criação por documento exige preenchimento humano. Backend valida prazo antes da normalização/gravação e valida datas existentes na edição sem alteração do prazo; preserva o contrato legado sincronizado pela migration 0055.
- Não aplicar NOT NULL/CHECK no PostgreSQL nesta etapa. Revisitar em janeiro de 2027, após relatório de registros ainda sem datas ou invertidos e autorização explícita. Consultas, apontamentos, transições de status e demais operações de execução seguem sem bloqueio adicional.
- Testes unitários adicionados e fixtures selecionadas adequadas. Não foi possível executar build/suite completa neste ambiente; outros testes de integração com fixtures sem prazo precisam ser conferidos antes da promoção. Sem alteração de banco/VPS ou branches compartilhadas.

## Correção — mensagem de prazo obrigatório na criação
- A criação manual (NovaEsteiraCreateTotemShell) já bloqueava a gravação e incluía a mensagem no resumo de pendências, mas não exibia o aviso de datas no passo Dados básicos. Adicionado SgpInlineBanner neutral no mesmo padrão da alteração, derivado de validateWizardPlannedDates; desaparece quando as datas são válidas. Mantidos bloqueio e validação no backend. Sem alterações no banco. Build/testes de interface pendentes de validação.

## Correção — validação de dados básicos e avisos duplicados
- Criação manual, edição e criação documental usam uma validação ordenada: nome (trim), início obrigatório/válido, fim obrigatório/válido e início <= fim. Um único banner SgpInlineBanner error (vermelho), atualizado a cada mudança, prioriza a mensagem de dados básicos sobre erro de submissão. Não gravar o erro derivado em submitError; não repetir em resumo de pendências; desabilitar gravação inválida e manter guard no submit. A etapa de dados e contador refletem a validação.
- Backend: schema de nome com trim e mensagem PT-BR, serviço rejeita nome vazio antes do prazo e validação de prazo retorna mensagens específicas na mesma ordem. Mantida a validação na alteração de dados/estrutura. Sem alteração global do tratamento de erros (códigos de suporte permanecem disponíveis para erros reais da API).
- Testes unitários adicionados para prioridade e mensagens; build/suite e teste visual não executados nesta sessão. Banco/migrations e ambientes compartilhados intactos. NOT NULL/CHECK continuam para janeiro após regularização.

## Ajuste — interseção dos períodos previstos (14/12/2026)
- Período manual passa a selecionar esteiras com início <= fim do filtro e fim >= início do filtro; inclui igualdade e atravessamento de meses. Um limite isolado compara a data correspondente; datas ausentes não são inventadas, recorte completo requer ambas, intervalo invertido é rejeitado. Limpar filtros mantém todas as linhas da aba. Regra especial do mês automático preservada (anteriores abertas, sem prazo, encerramentos do mês). Cards usam a lista filtrada, antes da paginação.
- Rótulos dos filtros passam a Data inicial do período / Data final do período; chips refletem período consultado. Colunas da tabela permanecem Início previsto/Fim previsto. Sem alteração de API, banco, migrations ou abas. Testes de interseção, limites, legados e KPI atualizados; execução do build/suite não confirmada.

## Reversão — regra de período confirmada pela cliente (14/12/2026)
- A pedido do gestor, após alinhamento com Tati, revertida a interseção do período manual: início previsto >= data inicial do filtro e fim previsto <= data final do filtro, limites inclusivos. Restaurados rótulos, chips e testes anteriores ao commit a14ebb75. Período automático do mês corrente e demais ajustes da versão preservados. Sem alteração de banco/API/ambientes compartilhados. Execução de testes e build pendente.
