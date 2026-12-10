import { describe, expect, it } from 'vitest'
import { includeActivePendingPeople, summarizeSelectedPendingPeople } from './summarizeSelectedPendingPeople'
import type { PendingReport } from '../../services/production-pending/productionPendingApiService'

const people: PendingReport['people'] = [
  { key: 'a', name: 'Edna', count: 2, minutes: 60, unassignedMinutes: 0, byOs: { os1: 45, os2: 15 } },
  { key: 'b', name: 'João', count: 1, minutes: 30, unassignedMinutes: 0, byOs: { os1: 30 } },
  { key: 'UNASSIGNED', name: 'Sem colaborador definido', count: 3, minutes: 90, unassignedMinutes: 90, byOs: { os2: 90 } },
]
describe('Filtro de colaboradores em Pendências de Produção', () => {
  it('seleção padrão exibe todos e os totais gerais da aba', () => {
    expect(summarizeSelectedPendingPeople(people, null)).toEqual({ people, count: 6, minutes: 180, byOs: { os1: 75, os2: 105 } })
  })
  it('seleciona um colaborador e recalcula os totais', () => {
    expect(summarizeSelectedPendingPeople(people, ['a'])).toEqual({ people: [people[0]], count: 2, minutes: 60, byOs: { os1: 45, os2: 15 } })
  })
  it('seleciona múltiplos colaboradores sem duplicar horas', () => {
    expect(summarizeSelectedPendingPeople(people, ['a', 'b', 'a'])).toEqual({ people: people.slice(0, 2), count: 3, minutes: 90, byOs: { os1: 75, os2: 15 } })
  })
  it('permite selecionar o grupo sem colaborador', () => {
    expect(summarizeSelectedPendingPeople(people, ['UNASSIGNED'])).toEqual({ people: [people[2]], count: 3, minutes: 90, byOs: { os2: 90 } })
  })
})

it('desmarcar todos zera o total sem voltar à visão geral', () => {
  expect(summarizeSelectedPendingPeople(people, [])).toEqual({ people: [], count: 0, minutes: 0, byOs: {} })
})
it('inclui colaboradores ativos sem pendências sem alterar os totais ou duplicar quem já aparece', () => {
  const full = includeActivePendingPeople(people, [{ id: 'a', name: 'Edna' }, { id: 'c', name: 'Catarina' }])
  expect(full.map(p => p.key)).toEqual(['c', 'a', 'b', 'UNASSIGNED'])
  expect(summarizeSelectedPendingPeople(full, ['c'])).toMatchObject({ count: 0, minutes: 0 })
  expect(summarizeSelectedPendingPeople(full, null)).toMatchObject({ count: 6, minutes: 180 })
})
