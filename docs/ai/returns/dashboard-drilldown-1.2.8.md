# Dashboard experimental — 1.2.8

- Base: develop 2aeb9b80ef1f18b18dc04e825c457a2a7ebbf774; branch feature/dashboard-drilldown-1.2.8.
- Dashboard existente preservado. Novo item Dashboard (Novo), /app/dashboard-novo.
- Duas abas: navegação gráfica e visão hierárquica. Ambas usam o mesmo modelo de detalhamento.
- Operacional e gerencial mantêm as regras de contagem e período do Dashboard atual. Atrasadas integram ativas na visão gerencial.
- Apontamentos e estrutura exigem a permissão já usada em Evolução das Esteiras, conveyors.create, além da permissão do Dashboard correspondente.
- Saldo positivo de atividades abertas, sem compensação; concluídas/dispensadas sem saldo. Previsto dispensado não entra na carga. Realizado acumulado e coluna de período operacional.
- Paginação de 30 esteiras; expandir tudo atua na página. Nenhuma migration, novo serviço ou deploy.
- Testes: dashboard-drilldown.test.ts, dashboardDrillDownModel.test.ts e app-nav-config.test.ts.
- Validar em ambiente local isolado e CI; promoção somente após aceite explícito.

## Refinamento operacional — 10/12/2026

- Novo resumo exclusivo do Dashboard experimental: A iniciar e Em andamento separados, a mesma função de classificação utilizada no detalhamento. Atraso mantém precedência exclusiva até decisão sobre indicador transversal. A abrangência atual permanece inalterada.
- Rosca inicial por quantidade de esteiras, clique na fatia e legenda usando a mesma seleção. Gerencial mantém barras por ter categorias sobrepostas. Os níveis inferiores permanecem com o comportamento existente até aprovação das métricas e novos gráficos de gestão da fábrica.
- Nenhuma alteração no ciclo de vida, painel original, banco, permissões ou deploy.
