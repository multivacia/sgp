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
