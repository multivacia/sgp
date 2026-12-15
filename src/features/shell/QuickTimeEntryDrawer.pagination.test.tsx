/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QuickTimeEntryDrawer } from './QuickTimeEntryDrawer'
import type { TimeEntryCandidateItem } from '../../domain/my-activities/my-activities.types'
import type { TimeEntryCandidatesResult } from '../../services/my-activities/myActivitiesApiService'

const mocks = vi.hoisted(() => ({
  listTimeEntryCandidates: vi.fn(),
  postConveyorStepTimeEntry: vi.fn(),
  patchConveyorStepCompletion: vi.fn(),
}))

vi.mock('../../services/my-activities/myActivitiesApiService', () => ({
  listTimeEntryCandidates: mocks.listTimeEntryCandidates,
  TIME_ENTRY_CANDIDATES_PAGE_SIZE: 50,
}))
vi.mock('../../services/conveyors/conveyorStepAssignmentsApiService', () => ({
  postConveyorStepTimeEntry: mocks.postConveyorStepTimeEntry,
}))
vi.mock('../../services/conveyors/conveyorsApiService', () => ({
  patchConveyorStepCompletion: mocks.patchConveyorStepCompletion,
}))
vi.mock('../../services/my-activities/extraTimeEntriesApiService', () => ({
  listExtraTimeEntryDescriptions: vi.fn(async () => []),
  listMyExtraTimeEntries: vi.fn(async () => ({ items: [], unavailableReason: null })),
  createMyExtraTimeEntry: vi.fn(),
}))
const stable = vi.hoisted(() => ({
  auth: { user: { id: 'u-1', collaboratorId: 'collab-1' }, ready: true },
  errorSurface: { presentBlocking: () => {} },
}))
vi.mock('../../lib/use-auth', () => ({ useAuth: () => stable.auth }))
vi.mock('../../lib/errors/SgpErrorPresentation', () => ({
  useSgpErrorSurface: () => stable.errorSurface,
}))

/** 21 tarefas sintéticas: a lista original parava na 50ª (Ombreira, tarefa 11). */
function candidate(n: number, task: string): TimeEntryCandidateItem {
  return {
    conveyorId: 'os-7467',
    conveyorCode: '7467',
    conveyorName: 'OS 7467',
    clientName: null,
    vehicleLabel: null,
    plate: null,
    stepNodeId: `step-${n}`,
    stepName: `Atividade ${n}`,
    activityTitle: `Atividade ${n}`,
    taskTitle: task,
    areaName: 'Setor',
    sectorTitle: 'Setor',
    roleInStep: 'primary',
    assignmentType: 'COLLABORATOR',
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
    awaitingPreviousActivities: [],
    canCompleteStep: false,
  } as TimeEntryCandidateItem
}

function result(items: TimeEntryCandidateItem[], nextCursor: string | null): TimeEntryCandidatesResult {
  return { items, nextCursor, collaboratorId: 'collab-1', unavailableReason: null }
}

const page1 = Array.from({ length: 50 }, (_, i) => candidate(i + 1, i < 43 ? 'Tarefa' : 'Ombreira'))
const page2 = Array.from({ length: 26 }, (_, i) => candidate(51 + i, i < 19 ? 'Forros de portas' : 'Revestir Painel'))

function deferred<T>() {
  let resolve!: (v: T) => void
  const promise = new Promise<T>((res) => {
    resolve = res
  })
  return { promise, resolve }
}

function renderDrawer() {
  return render(<QuickTimeEntryDrawer open onClose={() => {}} />)
}

function loadMoreButton() {
  return within(screen.getByTestId('quick-time-entry-load-more')).getByRole('button')
}

describe('QuickTimeEntryDrawer — "Carregar mais"', () => {
  beforeEach(() => {
    mocks.listTimeEntryCandidates.mockReset()
    mocks.postConveyorStepTimeEntry.mockReset()
    mocks.patchConveyorStepCompletion.mockReset()
  })
  afterEach(() => cleanup())

  it('lista para na 50ª atividade (Ombreira) e "Carregar mais" alcança Revestir Painel', async () => {
    mocks.listTimeEntryCandidates
      .mockResolvedValueOnce(result(page1, 'c1'))
      .mockResolvedValueOnce(result(page2, null))
    renderDrawer()

    expect(await screen.findByText('Atividade 50')).toBeTruthy()
    expect(screen.queryByText('Atividade 51')).toBeNull()

    fireEvent.click(loadMoreButton())
    expect(await screen.findByText('Atividade 76')).toBeTruthy()
    expect(screen.getAllByText('Revestir Painel').length).toBeGreaterThan(0)
    expect(screen.queryByTestId('quick-time-entry-load-more')).toBeNull()
    expect(mocks.listTimeEntryCandidates.mock.calls.map((c) => c[0].cursor)).toEqual([null, 'c1'])
    expect(mocks.listTimeEntryCandidates.mock.calls[1][0]).toMatchObject({ limit: 50 })
  })

  it('erro na página seguinte mantém itens, mostra erro e "Tentar novamente" usa o mesmo cursor sem duplicar', async () => {
    mocks.listTimeEntryCandidates
      .mockResolvedValueOnce(result(page1, 'c1'))
      .mockRejectedValueOnce(new Error('rede'))
      .mockResolvedValueOnce(result(page2, null))
    renderDrawer()
    await screen.findByText('Atividade 50')

    fireEvent.click(loadMoreButton())
    await waitFor(() => expect(within(screen.getByTestId('quick-time-entry-load-more')).getByRole('alert')).toBeTruthy())
    expect(screen.getByText('Atividade 1')).toBeTruthy()
    expect(loadMoreButton().textContent).toBe('Tentar novamente')

    fireEvent.click(loadMoreButton())
    await screen.findByText('Atividade 76')
    expect(screen.getAllByText('Atividade 51')).toHaveLength(1)
    expect(mocks.listTimeEntryCandidates.mock.calls.map((c) => c[0].cursor)).toEqual([null, 'c1', 'c1'])
  })

  it('cliques repetidos durante o carregamento não geram requisições simultâneas', async () => {
    const more = deferred<TimeEntryCandidatesResult>()
    mocks.listTimeEntryCandidates
      .mockResolvedValueOnce(result(page1, 'c1'))
      .mockReturnValueOnce(more.promise)
    renderDrawer()
    await screen.findByText('Atividade 50')

    const btn = loadMoreButton()
    fireEvent.click(btn)
    fireEvent.click(btn)
    fireEvent.click(btn)
    expect(mocks.listTimeEntryCandidates).toHaveBeenCalledTimes(2)
    expect((loadMoreButton() as HTMLButtonElement).disabled).toBe(true)
    await act(async () => {
      more.resolve(result(page2, null))
    })
    expect(await screen.findByText('Atividade 76')).toBeTruthy()
  })

  it('apontamento na página 2 reconsulta ambas as páginas, atualiza o card e mantém pesquisa e checkbox', async () => {
    let saved = false
    mocks.listTimeEntryCandidates.mockImplementation(async (opts: { cursor?: string | null }) =>
      opts.cursor
        ? result(saved ? page2.map((c) => c.stepNodeId === 'step-70'
            ? { ...c, realizedMinutes: 15, pendingMinutes: 15 } : c) : page2, null)
        : result(page1, saved ? 'fresh-c1' : 'c1'),
    )
    mocks.postConveyorStepTimeEntry.mockImplementation(async () => {
      saved = true
      return {}
    })
    renderDrawer()
    await screen.findByText('Atividade 50')

    fireEvent.change(screen.getByLabelText('Pesquisar atividades'), { target: { value: '7467' } })
    fireEvent.click(screen.getByRole('checkbox'))
    await waitFor(() =>
      expect(mocks.listTimeEntryCandidates).toHaveBeenLastCalledWith(
        expect.objectContaining({ q: '7467', includeUnassigned: true, cursor: null }),
      ),
    )
    await screen.findByText('Atividade 50')
    fireEvent.click(loadMoreButton())
    const card = (await screen.findByText('Atividade 70')).closest('li')!
    fireEvent.click(within(card).getByRole('button', { name: 'Apontar' }))

    fireEvent.change(screen.getByLabelText(/Tempo \(minutos\)/), { target: { value: '15' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar este avanço' }))
    mocks.listTimeEntryCandidates.mockClear()
    fireEvent.click(screen.getByRole('button', { name: 'Salvar apontamento' }))

    await waitFor(() => expect(mocks.postConveyorStepTimeEntry).toHaveBeenCalledTimes(1))
    expect(mocks.postConveyorStepTimeEntry.mock.calls[0][1]).toBe('step-70')
    expect(mocks.postConveyorStepTimeEntry.mock.calls[0][2]).toMatchObject({ sessionCompletionPct: 0 })
    await waitFor(() => expect(mocks.listTimeEntryCandidates).toHaveBeenCalledTimes(2))
    expect(mocks.listTimeEntryCandidates.mock.calls.map((c) => c[0])).toEqual([
      expect.objectContaining({ q: '7467', includeUnassigned: true, cursor: null }),
      expect.objectContaining({ q: '7467', includeUnassigned: true, cursor: 'fresh-c1' }),
    ])
    const updated = (await screen.findByText('Atividade 70')).closest('li')!
    expect(updated.textContent).toContain('15')
    expect(screen.getByText('Atividade 50')).toBeTruthy()
    expect(screen.getByText('Atividade 76')).toBeTruthy()
    expect(screen.queryByTestId('quick-time-entry-load-more')).toBeNull()
  })

  it('voltar sem salvar preserva a lista carregada e a rolagem sem buscar novamente', async () => {
    mocks.listTimeEntryCandidates
      .mockResolvedValueOnce(result(page1, 'c1'))
      .mockResolvedValueOnce(result(page2, null))
    renderDrawer()
    await screen.findByText('Atividade 50')
    fireEvent.click(loadMoreButton())
    const card = (await screen.findByText('Atividade 70')).closest('li')!
    const list = screen.getByTestId('quick-time-entry-list')
    // jsdom não calcula layout: simula a posição relativa da atividade na lista.
    list.scrollTop = 420
    const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const top = this.dataset.candidateKey === 'os-7467-step-70'
        ? 440 - (this.closest('[data-testid="quick-time-entry-list"]')?.scrollTop ?? 0)
        : 0
      return { top, bottom: top + 100, left: 0, right: 100, width: 100, height: 100, x: 0, y: top, toJSON() {} }
    })
    try {
      fireEvent.click(within(card).getByRole('button', { name: 'Apontar' }))
      fireEvent.click(screen.getAllByRole('button', { name: /voltar/i })[0]!)
      expect(await screen.findByText('Atividade 70')).toBeTruthy()
      expect(screen.getByTestId('quick-time-entry-list').scrollTop).toBe(420)
      expect(mocks.listTimeEntryCandidates).toHaveBeenCalledTimes(2)
    } finally {
      rect.mockRestore()
    }
  })

  it('conclusão remove o card e reposiciona no seguinte após atualizar as páginas', async () => {
    let completed = false
    const completable = page2.map((c) => c.stepNodeId === 'step-70' ? { ...c, canCompleteStep: true } : c)
    mocks.listTimeEntryCandidates.mockImplementation(async (opts: { cursor?: string | null }) =>
      opts.cursor
        ? result(completed ? completable.filter((c) => c.stepNodeId !== 'step-70') : completable, null)
        : result(page1, 'c1'),
    )
    mocks.patchConveyorStepCompletion.mockImplementation(async () => {
      completed = true
      return {}
    })
    renderDrawer()
    await screen.findByText('Atividade 50')
    fireEvent.click(loadMoreButton())
    const card = (await screen.findByText('Atividade 70')).closest('li')!
    screen.getByTestId('quick-time-entry-list').scrollTop = 420
    const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const list = this.closest('[data-testid="quick-time-entry-list"]')
      const top = ['os-7467-step-70', 'os-7467-step-71'].includes(this.dataset.candidateKey ?? '')
        ? 440 - (list?.scrollTop ?? 0) : 0
      return { top, bottom: top + 100, left: 0, right: 100, width: 100, height: 100, x: 0, y: top, toJSON() {} }
    })
    try {
      fireEvent.click(within(card).getByRole('button', { name: 'Concluir atividade' }))
      const dialog = screen.getByRole('dialog', { name: 'Concluir esta atividade?' })
      fireEvent.click(within(dialog).getByRole('button', { name: 'Concluir atividade' }))
      await waitFor(() => expect(mocks.listTimeEntryCandidates).toHaveBeenCalledTimes(4))
      await screen.findByText('Atividade 71')
      expect(screen.queryByText('Atividade 70')).toBeNull()
      expect(screen.getByTestId('quick-time-entry-list').scrollTop).toBe(420)
      expect(mocks.patchConveyorStepCompletion).toHaveBeenCalledTimes(1)
    } finally {
      rect.mockRestore()
    }
  })

  it('mudança de pesquisa durante "Carregar mais": a página antiga não contamina a nova lista', async () => {
    const staleMore = deferred<TimeEntryCandidatesResult>()
    mocks.listTimeEntryCandidates
      .mockResolvedValueOnce(result(page1, 'c1'))
      .mockReturnValueOnce(staleMore.promise)
      .mockResolvedValueOnce(result([candidate(900, 'Outra OS')], null))
    renderDrawer()
    await screen.findByText('Atividade 50')

    fireEvent.click(loadMoreButton())
    fireEvent.change(screen.getByLabelText('Pesquisar atividades'), { target: { value: 'outra' } })
    await screen.findByText('Atividade 900')
    await act(async () => {
      staleMore.resolve(result(page2, null))
    })
    expect(screen.queryByText('Atividade 51')).toBeNull()
    expect(screen.queryByText('Atividade 1')).toBeNull()
    expect(screen.getByText('Atividade 900')).toBeTruthy()
  })
})
