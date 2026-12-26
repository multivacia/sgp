/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { KioskV2Activity, KioskV2ConveyorDetail } from '../../domain/production/kioskV2.types'
import type { ProductionCollaboratorSummary } from '../../domain/production/production.types'
import { KioskV2TimeEntryForm } from './KioskV2TimeEntryForm'
import { KioskV2Flow } from './KioskV2Flow'

const mocks = vi.hoisted(() => ({
  createProductionTimeEntry: vi.fn(),
  listProductionKioskV2Conveyors: vi.fn(),
  getProductionKioskV2Conveyor: vi.fn(),
  playSuccessSound: vi.fn(),
}))

vi.mock('../../services/production/productionApiService', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../services/production/productionApiService')>()
  return {
    ...actual,
    createProductionTimeEntry: mocks.createProductionTimeEntry,
    listProductionKioskV2Conveyors: mocks.listProductionKioskV2Conveyors,
    getProductionKioskV2Conveyor: mocks.getProductionKioskV2Conveyor,
  }
})

vi.mock('../../lib/production/playSuccessSound', () => ({
  playSuccessSound: mocks.playSuccessSound,
}))

function activity(p: Partial<KioskV2Activity> = {}): KioskV2Activity {
  return {
    stepNodeId: 'step-1',
    activityTitle: 'Instalação do cinto de 3 pontos',
    sectorTitle: 'MONTAGEM',
    plannedMinutes: 30,
    isDone: false,
    isDismissed: false,
    isMine: true,
    myRealizedMinutes: 0,
    stepRealizedMinutes: 0,
    isInProgress: false,
    responsibleLabel: 'João',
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

const collaborator: ProductionCollaboratorSummary = {
  id: 'col-1',
  fullName: 'João',
  name: 'João',
  displayName: 'João',
  avatarUrl: null,
  initials: 'JO',
  productionCredentialStatus: 'READY',
}

const detail: KioskV2ConveyorDetail = {
  conveyorId: 'conv-1',
  conveyorCode: null,
  conveyorName: 'OS 7764',
  vehicleLabel: 'GOL GTI',
  plannedEndDate: '2026-12-04',
  isLate: true,
  totalActivities: 3,
  doneActivities: 1,
  dismissedActivities: 0,
  inProgressActivities: 0,
  blocks: [
    {
      taskNodeId: 'opt-1',
      position: 1,
      title: 'CINTOS',
      rawTitle: '5 - CINTOS',
      totalActivities: 2,
      doneActivities: 0,
      dismissedActivities: 0,
      inProgressActivities: 1,
      myOpenActivities: 1,
      activities: [
        activity(),
        activity({
          stepNodeId: 'step-colega',
          activityTitle: 'Instalação do cinto traseiro',
          isMine: false,
          canPointTime: false,
          isInProgress: true,
          responsibleLabel: 'Time Montagem',
        }),
      ],
    },
    {
      taskNodeId: 'opt-2',
      position: 2,
      title: 'VOLANTE',
      rawTitle: '16 - VOLANTE',
      totalActivities: 1,
      doneActivities: 1,
      dismissedActivities: 0,
      inProgressActivities: 0,
      myOpenActivities: 0,
      activities: [activity({ stepNodeId: 'step-2', isDone: true, isMine: false })],
    },
  ],
}

beforeEach(() => {
  mocks.createProductionTimeEntry.mockResolvedValue({})
  mocks.listProductionKioskV2Conveyors.mockResolvedValue([
    {
      conveyorId: 'conv-1',
      conveyorCode: null,
      conveyorName: 'OS 7764',
      vehicleLabel: 'GOL GTI',
      myOpenActivities: 1,
      myLastEntryAt: null,
      plannedEndDate: '2026-12-04',
      isLate: true,
    },
  ])
  mocks.getProductionKioskV2Conveyor.mockResolvedValue(detail)
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

function renderForm(a: KioskV2Activity = activity()) {
  const onSaved = vi.fn()
  render(
    <KioskV2TimeEntryForm
      conveyorId="conv-1"
      activity={a}
      blockTitle="CINTOS"
      partIconUrl=""
      onBack={vi.fn()}
      onSaved={onSaved}
    />,
  )
  return { onSaved }
}

describe('KioskV2TimeEntryForm', () => {
  it('só libera salvar depois de escolher tempo e evolução', () => {
    renderForm()
    expect(screen.queryByRole('button', { name: 'Salvar apontamento' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '30 min' }))
    expect(screen.queryByRole('button', { name: 'Salvar apontamento' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /50%/ }))
    expect(screen.getByRole('button', { name: 'Salvar apontamento' })).toBeTruthy()
  })

  it('salva com tempo, evolução e sem concluir', async () => {
    const { onSaved } = renderForm()
    fireEvent.click(screen.getByRole('button', { name: '1h' }))
    fireEvent.click(screen.getByRole('button', { name: /75%/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar apontamento' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith({ completed: false, minutes: 60, pct: 75 }))
    expect(mocks.createProductionTimeEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        conveyorId: 'conv-1',
        stepNodeId: 'step-1',
        minutes: 60,
        sessionCompletionPct: 75,
        markAsDone: false,
      }),
    )
  })

  it('100% sugere concluir sem concluir sozinho', () => {
    renderForm()
    fireEvent.click(screen.getByRole('button', { name: '30 min' }))
    fireEvent.click(screen.getByRole('button', { name: /100%/ }))
    expect(screen.getByText(/Terminou\?/)).toBeTruthy()
    expect(mocks.createProductionTimeEntry).not.toHaveBeenCalled()
  })

  it('concluir abaixo de 80% pede confirmação antes de gravar', async () => {
    const { onSaved } = renderForm()
    fireEvent.click(screen.getByRole('button', { name: '15 min' }))
    fireEvent.click(screen.getByRole('button', { name: /25%/ }))
    fireEvent.click(screen.getByRole('button', { name: /Salvar e concluir atividade/ }))
    expect(screen.getByText('Concluir mesmo assim?')).toBeTruthy()
    expect(mocks.createProductionTimeEntry).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Sim, concluir' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith({ completed: true, minutes: 15, pct: 25 }))
    expect(mocks.createProductionTimeEntry).toHaveBeenCalledWith(
      expect.objectContaining({ markAsDone: true, sessionCompletionPct: 25 }),
    )
  })

  it('sem permissão de concluir, mostra só salvar', () => {
    renderForm(activity({ canCompleteStep: false }))
    fireEvent.click(screen.getByRole('button', { name: '30 min' }))
    fireEvent.click(screen.getByRole('button', { name: /100%/ }))
    expect(screen.queryByRole('button', { name: /Salvar e concluir/ })).toBeNull()
  })

  it('fora de sequência exige motivo antes de liberar', () => {
    renderForm(activity({ requiresOutOfSequenceJustification: true, hasPreviousPendingStep: true }))
    fireEvent.click(screen.getByRole('button', { name: '30 min' }))
    fireEvent.click(screen.getByRole('button', { name: /50%/ }))
    expect(screen.getByText('Escolha o motivo para liberar o apontamento')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Salvar apontamento' })).toBeNull()
  })
})

describe('KioskV2Flow', () => {
  it('navega carro → tarefas → atividade → apontamento, toca o som e mostra o aviso', async () => {
    render(<KioskV2Flow collaborator={collaborator} onExit={vi.fn()} />)
    expect(await screen.findByText('Em atraso · fim previsto 04/12/2026')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /GOL GTI/ }))
    expect(mocks.getProductionKioskV2Conveyor).toHaveBeenCalledWith('conv-1')

    await screen.findByText('CINTOS')
    expect(screen.getByText('1 de 3 atividades concluídas · 0 em andamento')).toBeTruthy()
    expect(screen.getByText('VOLANTE')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Esconder tarefas sem atividade minha' }))
    expect(screen.queryByText('VOLANTE')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /CINTOS/ }))
    // vê também a atividade do colega (dependência), só leitura, com responsável e situação
    expect(await screen.findByText('Instalação do cinto traseiro')).toBeTruthy()
    expect(screen.getByText('Time Montagem')).toBeTruthy()
    expect(screen.getByText('Em andamento')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Instalação do cinto traseiro/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar só as minhas' }))
    expect(screen.queryByText('Instalação do cinto traseiro')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Instalação do cinto de 3 pontos/ }))
    fireEvent.click(screen.getByRole('button', { name: '30 min' }))
    fireEvent.click(screen.getByRole('button', { name: /100%/ }))
    fireEvent.click(screen.getByRole('button', { name: /Salvar e concluir atividade/ }))

    await screen.findByText(/Atividade concluída: 30 min · 100%/)
    expect(mocks.playSuccessSound).toHaveBeenCalledWith(true)
    expect(mocks.getProductionKioskV2Conveyor).toHaveBeenCalledTimes(2)
  })

  it('mostra dispensadas à parte, sem contar como prontas', async () => {
    const dismissed = activity({ stepNodeId: 'd1', activityTitle: 'Costurar quebra-sol', isDismissed: true, isMine: false })
    mocks.getProductionKioskV2Conveyor.mockResolvedValue({
      ...detail,
      totalActivities: 1,
      doneActivities: 0,
      dismissedActivities: 2,
      inProgressActivities: 0,
      blocks: [
        { ...detail.blocks[0], totalActivities: 1, dismissedActivities: 1, inProgressActivities: 0, activities: [activity(), dismissed] },
        { ...detail.blocks[1], title: 'QUEBRA-SOL', totalActivities: 0, doneActivities: 0, dismissedActivities: 1, activities: [{ ...dismissed, stepNodeId: 'd2' }] },
      ],
    } satisfies KioskV2ConveyorDetail)
    render(<KioskV2Flow collaborator={collaborator} onExit={vi.fn()} />)
    fireEvent.click(await screen.findByRole('button', { name: /GOL GTI/ }))
    expect(await screen.findByText('0 de 1 atividades concluídas · 0 em andamento · 2 dispensadas')).toBeTruthy()
    expect(screen.getByRole('button', { name: /CINTOS.*0 de 1 prontas.*1 dispensada/ })).toBeTruthy()
    expect(screen.getByText('Dispensada')).toBeTruthy()
    expect(screen.queryByText(/0 de 0/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /CINTOS/ }))
    expect(await screen.findByText('Costurar quebra-sol')).toBeTruthy()
    expect(screen.getByText('Dispensada')).toBeTruthy()
    expect(screen.queryByText('Concluída')).toBeNull()
    expect(screen.queryByRole('button', { name: /Costurar quebra-sol/ })).toBeNull()
  })
})
