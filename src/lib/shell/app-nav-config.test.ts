import { describe, expect, it } from 'vitest'
import { COLABORADOR_NAV_ITEMS, GESTAO_NAV_ITEMS, filterShellNavItems } from './app-nav-config'

const canAll = () => true
const canAnyAll = () => true

function colaboradorMenuLabels(supportTicketsEnabled: boolean): string[] {
  return filterShellNavItems(COLABORADOR_NAV_ITEMS, canAll, canAnyAll)
    .filter((item) => !(item.requiresSupportTickets && !supportTicketsEnabled))
    .map((item) => item.label)
}

describe('COLABORADOR_NAV_ITEMS', () => {
  it('exibe Minha fila e Minha jornada', () => {
    const labels = colaboradorMenuLabels(false)
    expect(labels).toContain('Minha fila')
    expect(labels).toContain('Minha jornada')
  })

  it('não exibe Meu Trabalho nem Minhas atividades', () => {
    const labels = colaboradorMenuLabels(false)
    expect(labels).not.toContain('Meu Trabalho')
    expect(labels).not.toContain('Minhas atividades')
  })

  it('exibe Chamados somente quando support tickets está habilitado', () => {
    expect(colaboradorMenuLabels(false)).not.toContain('Chamados')
    expect(colaboradorMenuLabels(true)).toContain('Chamados')
  })

  it('mantém rotas legadas fora do menu', () => {
    const routes = COLABORADOR_NAV_ITEMS.map((item) => item.to)
    expect(routes).not.toContain('/app/meu-trabalho')
    expect(routes).not.toContain('/app/minhas-atividades')
  })
})


describe('Gestão de Apontamentos', () => {
  it('transfere a tag Novo da Agenda da semana para Gestão de Apontamentos', () => {
    expect(GESTAO_NAV_ITEMS.find(item => item.to === '/app/agenda-semanal')?.showNovoBadge).toBeFalsy()
    expect(GESTAO_NAV_ITEMS.find(item => item.to === '/app/gestao/apontamentos')?.showNovoBadge).toBe(true)
  })
  it('exige permissão de edição ou remoção gerencial no menu', () => {
    const route = '/app/gestao/apontamentos'
    for (const permission of ['time_entries.edit_any', 'time_entries.delete_any']) {
      expect(filterShellNavItems(GESTAO_NAV_ITEMS, code => code === permission, codes => codes.includes(permission)).some(item => item.to === route)).toBe(true)
    }
    expect(filterShellNavItems(GESTAO_NAV_ITEMS, () => false, () => false).some(item => item.to === route)).toBe(false)
  })
})


describe('Evolução das Esteiras e Pendências de Produção', () => {
  it('mantém menu unificado, novidade de Gestão de Apontamentos e permissão gerencial', () => {
    const route = '/app/gestao/evolucao-esteiras'
    const legacyRoute = '/app/gestao/pendencias-producao'
    expect(GESTAO_NAV_ITEMS.filter(item => item.to === route)).toHaveLength(1)
    expect(GESTAO_NAV_ITEMS.find(item => item.to === route)).toMatchObject({
      label: 'Evolução das Esteiras',
      permission: 'conveyors.create',
    })
    expect(GESTAO_NAV_ITEMS.some(item => item.to === legacyRoute || item.label === 'Pendências de Produção')).toBe(false)
    expect(GESTAO_NAV_ITEMS.find(item => item.to === '/app/gestao/apontamentos')?.showNovoBadge).toBe(true)
    expect(filterShellNavItems(GESTAO_NAV_ITEMS, code => code === 'conveyors.create', () => false).some(item => item.to === route)).toBe(true)
    expect(filterShellNavItems(GESTAO_NAV_ITEMS, () => false, () => false).some(item => item.to === route)).toBe(false)
    expect(filterShellNavItems(GESTAO_NAV_ITEMS, canAll, canAnyAll).some(item => item.to === legacyRoute)).toBe(false)
  })
})

describe('Dashboard experimental', () => {
  it('mantém o menu anterior e cria uma rota independente com badge e permissões iguais', () => {
    const old = GESTAO_NAV_ITEMS.find(item => item.to === '/app/dashboard')
    const next = GESTAO_NAV_ITEMS.find(item => item.to === '/app/dashboard-novo')
    expect(old?.showNovoBadge).toBeFalsy()
    expect(next).toMatchObject({ label: 'Dashboard', showNovoBadge: true, anyOfPermissions: old?.anyOfPermissions })
    expect(GESTAO_NAV_ITEMS.indexOf(next!)).toBe(GESTAO_NAV_ITEMS.indexOf(old!) + 1)
    expect(filterShellNavItems(GESTAO_NAV_ITEMS, () => false, () => false)).not.toContain(next)
  })
})
