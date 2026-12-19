import { describe, expect, it } from 'vitest'
import type { TimeEntryCandidateItemApi } from '../modules/my-activities/my-activities.dto.js'
import {
  buildKioskV2Blocks,
  buildKioskV2ConveyorList,
  stripTaskNumberPrefix,
} from '../modules/production/production-kiosk-v2.service.js'
import type { KioskV2StructureNodeRow } from '../modules/production/production-kiosk-v2.repository.js'

function cand(partial: Partial<TimeEntryCandidateItemApi>): TimeEntryCandidateItemApi {
  return {
    conveyorId: 'c1',
    conveyorCode: null,
    conveyorName: 'OS 7712',
    clientName: 'CLIENTE',
    vehicleLabel: 'GOL GTS',
    plate: 'AAA0000',
    stepNodeId: 's1',
    stepName: 'Atividade',
    activityTitle: 'Atividade',
    areaName: 'MONTAGEM',
    sectorTitle: 'MONTAGEM',
    roleInStep: 'primary',
    assignmentType: 'TEAM',
    plannedMinutes: 30,
    realizedMinutes: 0,
    pendingMinutes: 30,
    isAssignedToMe: true,
    requiresJustification: false,
    isOutOfSequence: false,
    hasPreviousPendingStep: false,
    requiresOutOfSequenceJustification: false,
    canPointTime: true,
    previousOpenCount: 0,
    previousOpenActivities: [],
    allPreviousOpenActivities: [],
    awaitingPreviousActivities: [],
    canCompleteStep: true,
    ...partial,
  }
}

function node(partial: Partial<KioskV2StructureNodeRow> & Pick<KioskV2StructureNodeRow, 'id' | 'node_type'>): KioskV2StructureNodeRow {
  return {
    parent_id: null,
    name: partial.id,
    order_index: 0,
    planned_minutes: null,
    operational_status: null,
    ...partial,
  }
}

describe('stripTaskNumberPrefix', () => {
  it('remove o número digitado no início do nome da tarefa', () => {
    expect(stripTaskNumberPrefix('4 - TETO')).toBe('TETO')
    expect(stripTaskNumberPrefix('6 -  CARPETE / ASSOALHO')).toBe('CARPETE / ASSOALHO')
    expect(stripTaskNumberPrefix('VOLANTE')).toBe('VOLANTE')
  })

  it('mantém o nome quando só existe número', () => {
    expect(stripTaskNumberPrefix('12')).toBe('12')
  })
})

describe('buildKioskV2ConveyorList', () => {
  it('agrupa por esteira, ignora fora da alocação e não expõe cliente nem placa', () => {
    const list = buildKioskV2ConveyorList(
      [
        cand({ stepNodeId: 'a' }),
        cand({ stepNodeId: 'b' }),
        cand({ stepNodeId: 'x', isAssignedToMe: false }),
      ],
      new Map(),
    )
    expect(list).toHaveLength(1)
    expect(list[0]).toEqual({
      conveyorId: 'c1',
      conveyorCode: null,
      conveyorName: 'OS 7712',
      vehicleLabel: 'GOL GTS',
      myOpenActivities: 2,
      myLastEntryAt: null,
    })
    expect(JSON.stringify(list)).not.toContain('CLIENTE')
    expect(JSON.stringify(list)).not.toContain('AAA0000')
  })

  it('ordena por último apontamento desc e depois por quantidade de atividades', () => {
    const list = buildKioskV2ConveyorList(
      [
        cand({ conveyorId: 'sem-apontamento-muitas', conveyorName: 'A', stepNodeId: '1' }),
        cand({ conveyorId: 'sem-apontamento-muitas', conveyorName: 'A', stepNodeId: '2' }),
        cand({ conveyorId: 'sem-apontamento-poucas', conveyorName: 'B', stepNodeId: '3' }),
        cand({ conveyorId: 'antigo', conveyorName: 'C', stepNodeId: '4' }),
        cand({ conveyorId: 'recente', conveyorName: 'D', stepNodeId: '5' }),
      ],
      new Map([
        ['antigo', '2026-11-01T10:00:00-03:00'],
        ['recente', '2026-12-04T10:00:00-03:00'],
      ]),
    )
    expect(list.map((c) => c.conveyorId)).toEqual([
      'recente',
      'antigo',
      'sem-apontamento-muitas',
      'sem-apontamento-poucas',
    ])
  })

  it('normaliza veículo vazio para null', () => {
    const [item] = buildKioskV2ConveyorList([cand({ vehicleLabel: '   ' })], new Map())
    expect(item.vehicleLabel).toBeNull()
  })
})

describe('buildKioskV2Blocks', () => {
  const structure: KioskV2StructureNodeRow[] = [
    node({ id: 'opt-b', node_type: 'OPTION', name: '16 - MONTAGEM VEÍCULO', order_index: 2 }),
    node({ id: 'opt-a', node_type: 'OPTION', name: '16 - VOLANTE', order_index: 1 }),
    node({ id: 'opt-vazia', node_type: 'OPTION', name: 'SEM ATIVIDADES', order_index: 3 }),
    node({ id: 'area-a', node_type: 'AREA', parent_id: 'opt-a', name: 'CORTE', order_index: 1 }),
    node({ id: 'area-b', node_type: 'AREA', parent_id: 'opt-b', name: 'MONTAGEM', order_index: 1 }),
    node({ id: 's-a1', node_type: 'STEP', parent_id: 'area-a', name: 'Corte couro', order_index: 1, planned_minutes: 40 }),
    node({ id: 's-a2', node_type: 'STEP', parent_id: 'area-a', name: 'Perfilar couro', order_index: 2, operational_status: 'COMPLETED' }),
    node({ id: 's-b1', node_type: 'STEP', parent_id: 'area-b', name: 'Montagem do volante', order_index: 1 }),
  ]

  it('usa a posição real da tarefa, mesmo com número repetido no nome', () => {
    const blocks = buildKioskV2Blocks({
      structure,
      candidates: [],
      stepRealizedMinutes: new Map(),
      excessCheckPlannedMinutes: new Map(),
    })
    expect(blocks.map((b) => [b.position, b.title])).toEqual([
      [1, 'VOLANTE'],
      [2, 'MONTAGEM VEÍCULO'],
    ])
  })

  it('marca atividades do colaborador, concluídas e dados da regra de excesso', () => {
    const blocks = buildKioskV2Blocks({
      structure,
      candidates: [
        cand({ stepNodeId: 's-a1', realizedMinutes: 15, lastSessionCompletionPct: 50 }),
        cand({ stepNodeId: 's-a2' }),
        cand({ stepNodeId: 's-b1', isAssignedToMe: false }),
      ],
      stepRealizedMinutes: new Map([['s-a1', 35]]),
      excessCheckPlannedMinutes: new Map([['s-a1', 40]]),
    })
    const [volante, montagem] = blocks
    expect(volante.totalActivities).toBe(2)
    expect(volante.doneActivities).toBe(1)
    expect(volante.myOpenActivities).toBe(1)
    const [corte, perfilar] = volante.activities
    expect(corte).toMatchObject({
      stepNodeId: 's-a1',
      sectorTitle: 'CORTE',
      isMine: true,
      myRealizedMinutes: 15,
      stepRealizedMinutes: 35,
      excessCheckPlannedMinutes: 40,
      lastSessionCompletionPct: 50,
    })
    expect(perfilar).toMatchObject({ isDone: true, isMine: false })
    expect(montagem.myOpenActivities).toBe(0)
    expect(montagem.activities[0]).toMatchObject({ isMine: false, canPointTime: false })
  })
})
