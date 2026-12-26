import { describe, expect, it } from 'vitest'
import type { KioskV2Activity, KioskV2Block } from './kioskV2.types'
import {
  filterKioskV2Blocks,
  formatKioskV2BlockCount,
  formatKioskV2CarProgress,
  formatKioskV2Deadline,
  formatKioskV2LastEntry,
  formatKioskV2Minutes,
  formatKioskV2MyCount,
  groupKioskV2ActivitiesBySector,
  kioskV2ActivityStatus,
  kioskV2BlockProgressPct,
  kioskV2JustificationRuleInput,
  kioskV2NeedsLowPctConfirm,
  kioskV2ShouldSuggestComplete,
  resolveKioskV2CarTitle,
} from './kioskV2Logic'
import {
  KIOSK_V2_CAR_ICON_URL,
  resolveKioskV2PartIconKey,
  resolveKioskV2PartIconUrl,
} from './kioskV2PartIcon'

function act(p: Partial<KioskV2Activity>): KioskV2Activity {
  return {
    stepNodeId: 's',
    activityTitle: 'Atividade',
    sectorTitle: 'MONTAGEM',
    plannedMinutes: 30,
    isDone: false,
    isDismissed: false,
    isMine: true,
    myRealizedMinutes: 0,
    stepRealizedMinutes: 0,
    isInProgress: false,
    responsibleLabel: null,
    excessCheckPlannedMinutes: null,
    lastSessionCompletionPct: null,
    canPointTime: true,
    canCompleteStep: true,
    isOutOfSequence: false,
    hasPreviousPendingStep: false,
    requiresOutOfSequenceJustification: false,
    allPreviousOpenActivities: [],
    ...p,
  }
}

function block(p: Partial<KioskV2Block>): KioskV2Block {
  return {
    taskNodeId: 't',
    position: 1,
    title: 'TETO',
    rawTitle: '4 - TETO',
    totalActivities: 0,
    doneActivities: 0,
    dismissedActivities: 0,
    inProgressActivities: 0,
    myOpenActivities: 0,
    activities: [],
    ...p,
  }
}

describe('resolveKioskV2PartIconKey', () => {
  it.each([
    ['1 - RETIRADA DE PEÇAS DO VEÍCULO/BALCÃO', 'retirada'],
    ['LIMPEZA FINAL', 'limpeza'],
    ['ISOLANTE OU FELTRO', 'isolante'],
    ['4 - TETO', 'teto'],
    ['CAPOTA', 'teto'],
    ['REVESTIR PAINEL', 'painel'],
    ['CINTOS', 'cinto'],
    ['CARPETE / ASSOALHO ( NOVO ? / MOLDADO ? / PORSCHE ?)', 'carpete'],
    ['TAPETE', 'carpete'],
    ['CONSOLE CENTRAL + PEÇAS', 'console'],
    ['ACABAMENTOS COIFA DO CAMBIO', 'acabamentos'],
    ['PORTA MALAS', 'porta-malas'],
    ['REVESTIMENTO DE CAIXA DE RODA', 'porta-malas'],
    ['TAMPÃO', 'tampao'],
    ['TAMPA TRASEIRA', 'tampa'],
    ['LATERAIS TRASEIRAS', 'laterais'],
    ['OMBREIRA DIANTEIRA GOL GTI/GTS - REVESTIMENTO', 'ombreira'],
    ['FORROS DE PORTAS', 'forro-porta'],
    ['BANCOS TRASEIROS', 'banco-tras'],
    ['BANCOS DIANTEIROS', 'banco-diant'],
    ['BANCO RECARO GTI LAGUNA - REVESTIMENTO COMPLETO', 'banco-diant'],
    ['PLACA RECARO', 'banco-diant'],
    ['VOLANTE GOL GTI - REVESTIR COURO', 'volante'],
    ['MONTAGEM VEÍCULO', 'montagem'],
    ['INPEÇÃO DE QUALIDADE', 'inspecao'],
    ['SEPARAÇÃO DE PEÇAS BRV', 'generico'],
    ['', 'generico'],
  ])('%s → %s', (title, key) => {
    expect(resolveKioskV2PartIconKey(title)).toBe(key)
  })

  it('sempre devolve uma URL de ícone, inclusive para o genérico e o carro', () => {
    expect(resolveKioskV2PartIconUrl('VOLANTE')).not.toBe('')
    expect(resolveKioskV2PartIconUrl('SEPARAÇÃO DE PEÇAS BRV')).not.toBe('')
    expect(KIOSK_V2_CAR_ICON_URL).not.toBe('')
  })
})

describe('kioskV2Logic', () => {
  it('formata minutos', () => {
    expect(formatKioskV2Minutes(15)).toBe('15 min')
    expect(formatKioskV2Minutes(60)).toBe('1h')
    expect(formatKioskV2Minutes(90)).toBe('1h30')
    expect(formatKioskV2Minutes(0)).toBe('—')
    expect(formatKioskV2Minutes(null)).toBe('—')
  })

  it('usa veículo como título do carro e cai para o nome da esteira', () => {
    expect(resolveKioskV2CarTitle({ vehicleLabel: 'GOL GTS', conveyorName: 'OS 7712' })).toBe('GOL GTS')
    expect(resolveKioskV2CarTitle({ vehicleLabel: null, conveyorName: 'OS 7742' })).toBe('OS 7742')
  })

  it('contagem no singular e no plural', () => {
    expect(formatKioskV2MyCount(1)).toBe('1 atividade sua')
    expect(formatKioskV2MyCount(3)).toBe('3 atividades suas')
  })

  it('último apontamento em data de São Paulo', () => {
    expect(formatKioskV2LastEntry(null)).toBe('Você ainda não apontou aqui')
    expect(formatKioskV2LastEntry('2026-12-04T15:13:31.001Z')).toBe('Seu último apontamento: 04/12/2026')
  })

  it('esconde tarefas sem atividade do colaborador quando pedido', () => {
    const blocks = [block({ taskNodeId: 'a', myOpenActivities: 2 }), block({ taskNodeId: 'b' })]
    expect(filterKioskV2Blocks(blocks, true)).toHaveLength(2)
    expect(filterKioskV2Blocks(blocks, false).map((b) => b.taskNodeId)).toEqual(['a'])
  })

  it('progresso da tarefa por atividades concluídas', () => {
    expect(kioskV2BlockProgressPct({ doneActivities: 5, totalActivities: 17 })).toBe(29)
    expect(kioskV2BlockProgressPct({ doneActivities: 0, totalActivities: 0 })).toBe(0)
  })

  it('agrupa por setor na ordem: todas as atividades ou só as minhas abertas', () => {
    const b = block({
      activities: [
        act({ stepNodeId: '1', sectorTitle: 'CORTE' }),
        act({ stepNodeId: '2', sectorTitle: 'COLAGEM' }),
        act({ stepNodeId: '3', sectorTitle: 'CORTE' }),
        act({ stepNodeId: '4', sectorTitle: 'CORTE', isDone: true, isMine: false }),
        act({ stepNodeId: '5', sectorTitle: 'COSTURA', isMine: false }),
      ],
    })
    const ids = (onlyMine: boolean) =>
      groupKioskV2ActivitiesBySector(b, onlyMine).map((g) => [
        g.sectorTitle,
        g.activities.map((a) => a.stepNodeId),
      ])
    expect(ids(true)).toEqual([
      ['CORTE', ['1', '3']],
      ['COLAGEM', ['2']],
    ])
    expect(ids(false)).toEqual([
      ['CORTE', ['1', '3', '4']],
      ['COLAGEM', ['2']],
      ['COSTURA', ['5']],
    ])
  })

  it('situação da atividade e textos de prazo e progresso do carro', () => {
    expect(kioskV2ActivityStatus({ isDone: true, isDismissed: false, isInProgress: false })).toBe('done')
    expect(kioskV2ActivityStatus({ isDone: false, isDismissed: false, isInProgress: true })).toBe('in_progress')
    expect(kioskV2ActivityStatus({ isDone: false, isDismissed: false, isInProgress: false })).toBe('not_started')
    expect(formatKioskV2Deadline({ plannedEndDate: '2026-12-04', isLate: true })).toBe(
      'Em atraso · fim previsto 04/12/2026',
    )
    expect(formatKioskV2Deadline({ plannedEndDate: '2026-12-18', isLate: false })).toBe(
      'Fim previsto 18/12/2026',
    )
    expect(formatKioskV2Deadline({ plannedEndDate: null, isLate: false })).toBe('Sem fim previsto')
    expect(
      formatKioskV2CarProgress({
        doneActivities: 42,
        totalActivities: 108,
        dismissedActivities: 0,
        inProgressActivities: 20,
      }),
    ).toBe('42 de 108 atividades concluídas · 20 em andamento')
  })

  it('dispensadas ficam fora da contagem e aparecem à parte', () => {
    expect(kioskV2ActivityStatus({ isDone: false, isDismissed: true, isInProgress: false })).toBe('dismissed')
    const car = { doneActivities: 0, totalActivities: 75, dismissedActivities: 5, inProgressActivities: 0 }
    expect(formatKioskV2CarProgress(car)).toBe(
      '0 de 75 atividades concluídas · 0 em andamento · 5 dispensadas',
    )
    expect(formatKioskV2CarProgress({ ...car, dismissedActivities: 1 })).toContain('· 1 dispensada')
    expect(formatKioskV2BlockCount(car, 'prontas')).toBe('0 de 75 prontas')
    const all = { ...car, totalActivities: 0 }
    expect(formatKioskV2BlockCount(all, 'prontas')).toBe('Dispensada')
    expect(formatKioskV2CarProgress(all)).toBe('Todas as atividades foram dispensadas')
  })

  it('100% só sugere concluir; concluir abaixo de 80% pede confirmação', () => {
    expect(kioskV2ShouldSuggestComplete(100)).toBe(true)
    expect(kioskV2ShouldSuggestComplete(75)).toBe(false)
    expect(kioskV2NeedsLowPctConfirm(true, 75)).toBe(true)
    expect(kioskV2NeedsLowPctConfirm(true, 100)).toBe(false)
    expect(kioskV2NeedsLowPctConfirm(false, 25)).toBe(false)
  })

  it('regra de excesso usa o previsto do plano e o total apontado no STEP (como o backend)', () => {
    expect(
      kioskV2JustificationRuleInput(
        act({ plannedMinutes: 30, excessCheckPlannedMinutes: 40, stepRealizedMinutes: 35, myRealizedMinutes: 5 }),
      ),
    ).toEqual({ plannedMinutes: 40, realizedMinutes: 35, requiresOutOfSequenceJustification: false })
  })
})
