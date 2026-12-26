import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ProductionCollaboratorSummary } from '../../domain/production/production.types'
import type {
  KioskV2Activity,
  KioskV2ConveyorDetail,
  KioskV2ConveyorSummary,
} from '../../domain/production/kioskV2.types'
import {
  filterKioskV2Blocks,
  formatKioskV2BlockCount,
  formatKioskV2CarProgress,
  formatKioskV2Deadline,
  formatKioskV2DismissedCount,
  formatKioskV2LastEntry,
  formatKioskV2Minutes,
  formatKioskV2MyCount,
  groupKioskV2ActivitiesBySector,
  isKioskV2FullyDismissed,
  KIOSK_V2_STATUS_LABEL,
  kioskV2ActivityStatus,
  kioskV2BlockProgressPct,
  resolveKioskV2CarTitle,
  type KioskV2ActivityStatus,
} from '../../domain/production/kioskV2Logic'
import {
  KIOSK_V2_CAR_ICON_URL,
  resolveKioskV2PartIconUrl,
} from '../../domain/production/kioskV2PartIcon'
import {
  getProductionKioskV2Conveyor,
  listProductionKioskV2Conveyors,
} from '../../services/production/productionApiService'
import { ApiError } from '../../lib/api/apiErrors'
import { playSuccessSound } from '../../lib/production/playSuccessSound'
import { KioskV2TimeEntryForm } from './KioskV2TimeEntryForm'

type Props = {
  collaborator: ProductionCollaboratorSummary
  onExit: () => void
}

type Screen =
  | { view: 'cars' }
  | { view: 'blocks' }
  | { view: 'activities'; taskNodeId: string }
  | { view: 'form'; taskNodeId: string; stepNodeId: string }

const backButton = 'sgp-cta-secondary min-h-12 shrink-0 px-5'

const STATUS_CLASS: Record<KioskV2ActivityStatus, string> = {
  dismissed: 'bg-white/[0.06] text-slate-400',
  done: 'bg-emerald-500/15 text-emerald-300',
  in_progress: 'bg-sky-500/15 text-sky-300',
  not_started: 'bg-white/[0.06] text-slate-300',
}

function DeadlineBadge({ plannedEndDate, isLate }: { plannedEndDate: string | null; isLate: boolean }) {
  const cls = isLate
    ? 'bg-rose-500/15 text-rose-200'
    : plannedEndDate
      ? 'bg-emerald-500/10 text-emerald-200'
      : 'bg-white/[0.06] text-slate-300'
  return (
    <span className={`self-start rounded-lg px-2.5 py-1 text-sm font-bold ${cls}`}>
      {formatKioskV2Deadline({ plannedEndDate, isLate })}
    </span>
  )
}

function errorMessage(e: unknown, fallback: string): string {
  return e instanceof ApiError ? e.message : fallback
}

export function KioskV2Flow({ collaborator, onExit }: Props) {
  const [screen, setScreen] = useState<Screen>({ view: 'cars' })
  const [cars, setCars] = useState<KioskV2ConveyorSummary[] | null>(null)
  const [carsError, setCarsError] = useState<string | null>(null)
  const [detail, setDetail] = useState<KioskV2ConveyorDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(true)
  const [onlyMine, setOnlyMine] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const loadCars = useCallback(async () => {
    setCarsError(null)
    try {
      setCars(await listProductionKioskV2Conveyors())
    } catch (e) {
      setCarsError(errorMessage(e, 'Não foi possível carregar os carros.'))
    }
  }, [])

  useEffect(() => {
    void loadCars()
  }, [loadCars])

  const loadDetail = useCallback(async (conveyorId: string) => {
    setDetailLoading(true)
    setDetailError(null)
    try {
      setDetail(await getProductionKioskV2Conveyor(conveyorId))
    } catch (e) {
      setDetailError(errorMessage(e, 'Não foi possível carregar as tarefas deste carro.'))
    } finally {
      setDetailLoading(false)
    }
  }, [])

  function go(next: Screen) {
    setToast(null)
    setScreen(next)
  }

  function openCar(car: KioskV2ConveyorSummary) {
    setDetail(null)
    setShowAll(true)
    setOnlyMine(false)
    go({ view: 'blocks' })
    void loadDetail(car.conveyorId)
  }

  function backToCars() {
    go({ view: 'cars' })
    void loadCars()
  }

  const block = useMemo(() => {
    if (!detail || screen.view === 'cars' || screen.view === 'blocks') return null
    return detail.blocks.find((b) => b.taskNodeId === screen.taskNodeId) ?? null
  }, [detail, screen])

  const activity: KioskV2Activity | null = useMemo(() => {
    if (!block || screen.view !== 'form') return null
    return block.activities.find((a) => a.stepNodeId === screen.stepNodeId) ?? null
  }, [block, screen])

  const carTitle = detail ? resolveKioskV2CarTitle(detail) : ''

  async function handleSaved(result: { completed: boolean; minutes: number; pct: number }) {
    if (!detail || !block || !activity) return
    playSuccessSound(result.completed)
    const message = `${result.completed ? 'Atividade concluída' : 'Apontamento salvo'}: ${formatKioskV2Minutes(result.minutes)} · ${result.pct}% — ${activity.activityTitle}`
    setScreen({ view: 'activities', taskNodeId: block.taskNodeId })
    setToast(message)
    await loadDetail(detail.conveyorId)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-5 py-3">
        <span className="font-heading text-lg font-bold text-sgp-gold">SGP+ · Kiosk 2.0</span>
        <span className="flex items-center gap-3 text-slate-300">
          {collaborator.displayName}
          <button type="button" onClick={onExit} className="sgp-cta-secondary min-h-11 px-4">
            Sair
          </button>
        </span>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 p-5">
          {toast ? (
            <div
              role="status"
              className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 font-semibold text-emerald-100"
            >
              ✓ {toast}
            </div>
          ) : null}

          {screen.view === 'cars' ? (
            <>
              <div>
                <p className="text-sm font-bold uppercase tracking-widest text-slate-400">
                  Olá, {collaborator.displayName}
                </p>
                <h1 className="font-heading text-3xl font-bold text-white">
                  Em qual carro você trabalhou?
                </h1>
              </div>
              {carsError ? (
                <div className="flex flex-col items-start gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-rose-100">
                  <p>{carsError}</p>
                  <button type="button" onClick={() => void loadCars()} className="sgp-cta-secondary min-h-11 px-4">
                    Tentar novamente
                  </button>
                </div>
              ) : cars == null ? (
                <p className="text-lg text-slate-400">Carregando seus carros…</p>
              ) : cars.length === 0 ? (
                <p className="text-lg text-slate-400">
                  Você não tem atividade em aberto em nenhum carro agora.
                </p>
              ) : (
                <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-3">
                  {cars.map((car) => (
                    <button
                      key={car.conveyorId}
                      type="button"
                      onClick={() => openCar(car)}
                      className="flex min-h-28 items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-left transition active:scale-[0.98]"
                    >
                      <img src={KIOSK_V2_CAR_ICON_URL} alt="" className="h-16 w-16 shrink-0" />
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="font-heading text-lg font-bold leading-tight text-white">
                          {resolveKioskV2CarTitle(car)}
                        </span>
                        {car.vehicleLabel ? (
                          <span className="text-sm text-slate-300">{car.conveyorName}</span>
                        ) : null}
                        <span className="text-sm font-bold text-sgp-gold">
                          {formatKioskV2MyCount(car.myOpenActivities)}
                        </span>
                        <span className="text-sm text-slate-400">
                          {formatKioskV2LastEntry(car.myLastEntryAt)}
                        </span>
                        <DeadlineBadge plannedEndDate={car.plannedEndDate} isLate={car.isLate} />
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : null}

          {screen.view !== 'cars' && !detail ? (
            <div className="flex flex-col items-start gap-3">
              <button type="button" onClick={backToCars} className={backButton}>
                ‹ Carros
              </button>
              {detailError ? (
                <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-rose-100">
                  {detailError}
                </p>
              ) : (
                <p className="text-lg text-slate-400">Carregando as tarefas do carro…</p>
              )}
            </div>
          ) : null}

          {screen.view === 'blocks' && detail ? (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={backToCars} className={backButton}>
                  ‹ Carros
                </button>
                <div className="min-w-[200px] flex-1">
                  <h1 className="font-heading text-2xl font-bold text-white">
                    {carTitle} · {detail.conveyorName}
                  </h1>
                  <p className="text-sm text-slate-400">
                    Escolha a tarefa do carro. As coloridas têm atividade sua.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAll((v) => !v)}
                  className="min-h-12 rounded-xl border border-sky-600/60 bg-sky-950/40 px-4 text-sm font-bold text-sky-100"
                >
                  {showAll ? 'Esconder tarefas sem atividade minha' : 'Mostrar todas as tarefas'}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-4 py-3 text-base text-slate-200">
                <DeadlineBadge plannedEndDate={detail.plannedEndDate} isLate={detail.isLate} />
                <span className="font-semibold">{formatKioskV2CarProgress(detail)}</span>
              </div>
              {detailLoading ? <p className="text-sm text-slate-400">Atualizando…</p> : null}
              <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-3">
                {filterKioskV2Blocks(detail.blocks, showAll).map((b) => {
                  const pct = kioskV2BlockProgressPct(b)
                  const mine = b.myOpenActivities > 0
                  return (
                    <button
                      key={b.taskNodeId}
                      type="button"
                      onClick={() => go({ view: 'activities', taskNodeId: b.taskNodeId })}
                      className={`relative flex flex-col gap-1.5 rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-left transition active:scale-[0.98] ${
                        mine ? '' : 'opacity-40'
                      }`}
                    >
                      <span className="absolute left-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-sgp-gold text-sm font-extrabold text-sgp-void">
                        {b.position}
                      </span>
                      <img
                        src={resolveKioskV2PartIconUrl(b.rawTitle)}
                        alt=""
                        className="h-20 w-20 self-center"
                      />
                      <span className="min-h-10 text-base font-bold leading-tight text-white">
                        {b.title}
                      </span>
                      <span className={`text-sm ${mine ? 'font-bold text-sgp-gold' : 'text-slate-400'}`}>
                        {mine ? formatKioskV2MyCount(b.myOpenActivities) : 'Sem atividade sua'}
                      </span>
                      <span className="text-sm text-slate-400">
                        {formatKioskV2BlockCount(b, 'prontas')}
                      </span>
                      {b.dismissedActivities > 0 && !isKioskV2FullyDismissed(b) ? (
                        <span className="text-sm text-slate-400">
                          {formatKioskV2DismissedCount(b.dismissedActivities)}
                        </span>
                      ) : null}
                      {b.inProgressActivities > 0 ? (
                        <span className="text-sm font-semibold text-sky-300">
                          {b.inProgressActivities} em andamento
                        </span>
                      ) : null}
                      <span className="block h-1.5 overflow-hidden rounded-full bg-white/10">
                        <span
                          className="block h-1.5 rounded-full bg-emerald-500"
                          style={{ width: `${pct}%` }}
                        />
                      </span>
                    </button>
                  )
                })}
              </div>
            </>
          ) : null}

          {screen.view === 'activities' && detail ? (
            block ? (
              <>
                <div className="flex flex-wrap items-center gap-4">
                  <button type="button" onClick={() => go({ view: 'blocks' })} className={backButton}>
                    ‹ Tarefas
                  </button>
                  <img src={resolveKioskV2PartIconUrl(block.rawTitle)} alt="" className="h-16 w-16" />
                  <div className="min-w-[200px] flex-1">
                    <p className="text-sm text-slate-400">
                      {carTitle} · tarefa {block.position}
                    </p>
                    <h1 className="font-heading text-2xl font-bold text-white">{block.title}</h1>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-base text-slate-300">
                    {formatKioskV2BlockCount(block, 'concluídas')}
                    {block.inProgressActivities > 0
                      ? ` · ${block.inProgressActivities} em andamento`
                      : ''}
                    {block.dismissedActivities > 0 && !isKioskV2FullyDismissed(block)
                      ? ` · ${formatKioskV2DismissedCount(block.dismissedActivities)}`
                      : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => setOnlyMine((v) => !v)}
                    className="min-h-12 rounded-xl border border-sky-600/60 bg-sky-950/40 px-4 text-sm font-bold text-sky-100"
                  >
                    {onlyMine ? 'Mostrar todas as atividades' : 'Mostrar só as minhas'}
                  </button>
                </div>
                {groupKioskV2ActivitiesBySector(block, onlyMine).length === 0 ? (
                  <p className="text-lg text-slate-400">Você não tem atividade em aberto nesta tarefa.</p>
                ) : (
                  groupKioskV2ActivitiesBySector(block, onlyMine).map((g) => (
                    <section key={g.sectorTitle} className="flex flex-col gap-2.5">
                      <h2 className="text-sm font-extrabold uppercase tracking-widest text-sky-300">
                        {g.sectorTitle}
                      </h2>
                      {g.activities.map((a) => {
                        const status = kioskV2ActivityStatus(a)
                        const statusChip = (
                          <span
                            className={`rounded-lg px-2.5 py-1 text-xs font-bold ${STATUS_CLASS[status]}`}
                          >
                            {KIOSK_V2_STATUS_LABEL[status]}
                          </span>
                        )
                        const who = a.responsibleLabel ?? 'Sem responsável'
                        if (a.isMine && !a.isDone && a.canPointTime) {
                          return (
                            <button
                              key={a.stepNodeId}
                              type="button"
                              onClick={() =>
                                go({ view: 'form', taskNodeId: block.taskNodeId, stepNodeId: a.stepNodeId })
                              }
                              className="flex min-h-20 items-center gap-4 rounded-2xl border border-sgp-gold/40 bg-white/[0.05] p-4 text-left transition active:scale-[0.99]"
                            >
                              <span className="flex flex-1 flex-col gap-1">
                                <span className="flex flex-wrap items-center gap-2">
                                  <span className="rounded-lg bg-sgp-gold/20 px-2.5 py-1 text-xs font-extrabold text-sgp-gold">
                                    Sua
                                  </span>
                                  {statusChip}
                                </span>
                                <span className="text-lg font-bold leading-snug text-white">
                                  {a.activityTitle}
                                </span>
                                <span className="text-sm text-slate-300">
                                  {who} · Previsto {formatKioskV2Minutes(a.plannedMinutes)} ·{' '}
                                  {a.myRealizedMinutes > 0
                                    ? `Você apontou ${formatKioskV2Minutes(a.myRealizedMinutes)}`
                                    : 'Você ainda não apontou'}
                                </span>
                                {a.requiresOutOfSequenceJustification ? (
                                  <span className="text-sm text-amber-300">
                                    Há atividades anteriores em aberto
                                  </span>
                                ) : null}
                              </span>
                              <span className="shrink-0 rounded-xl bg-sgp-gold px-4 py-2.5 font-extrabold text-sgp-void">
                                Apontar
                              </span>
                            </button>
                          )
                        }
                        return (
                          <div
                            key={a.stepNodeId}
                            className="flex min-h-16 flex-col justify-center gap-1 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4"
                          >
                            <span className="flex flex-wrap items-center gap-2">
                              {a.isMine ? (
                                <span className="rounded-lg bg-sgp-gold/20 px-2.5 py-1 text-xs font-extrabold text-sgp-gold">
                                  Sua
                                </span>
                              ) : null}
                              {statusChip}
                            </span>
                            <span className="text-base font-semibold text-slate-200">{a.activityTitle}</span>
                            <span className="text-sm text-slate-400">{who}</span>
                            {a.isMine && !a.isDone && !a.canPointTime ? (
                              <span className="text-sm text-amber-300">
                                {a.blockingReason ?? 'Apontamento bloqueado para esta atividade.'}
                              </span>
                            ) : null}
                          </div>
                        )
                      })}
                    </section>
                  ))
                )}
              </>
            ) : (
              <button type="button" onClick={() => go({ view: 'blocks' })} className={backButton}>
                ‹ Tarefas
              </button>
            )
          ) : null}

          {screen.view === 'form' && detail && block ? (
            activity && activity.isMine && !activity.isDone ? (
              <KioskV2TimeEntryForm
                key={activity.stepNodeId}
                conveyorId={detail.conveyorId}
                activity={activity}
                blockTitle={block.title}
                partIconUrl={resolveKioskV2PartIconUrl(block.rawTitle)}
                onBack={() => go({ view: 'activities', taskNodeId: block.taskNodeId })}
                onSaved={(r) => void handleSaved(r)}
              />
            ) : (
              <div className="flex flex-col items-start gap-3">
                <p className="text-lg text-slate-300">Esta atividade não está mais em aberto.</p>
                <button
                  type="button"
                  onClick={() => go({ view: 'activities', taskNodeId: block.taskNodeId })}
                  className={backButton}
                >
                  ‹ Voltar
                </button>
              </div>
            )
          ) : null}
        </div>
      </main>
    </div>
  )
}
