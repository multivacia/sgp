import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { PageCanvas } from '../../components/ui/PageCanvas'
import type {
  AggregateTimeEfficiency,
  ConveyorProgressItem,
} from '../../domain/conveyor-progress/conveyorProgress.types'
import {
  computeConveyorProgressSummary,
  filterSelectedConveyors,
} from '../../domain/conveyor-progress/conveyorProgressDisplay'
import { isBlockingSeverity, reportClientError } from '../../lib/errors'
import { useSgpErrorSurface } from '../../lib/errors/SgpErrorPresentation'
import { useRegisterTransientContext } from '../../lib/shell/transient-context'
import { fetchProductionOverview, exportProductionOverview } from '../../services/conveyor-progress/productionOverviewApiService'
import type { PendingReport } from '../../services/production-pending/productionPendingApiService'
import { ProductionPendingView } from '../production-pending/ProductionPendingView'
import { getCollaboratorsService } from '../../services/collaborators/collaboratorsServiceFactory'
import {
  ConveyorProgressFilters,
  EMPTY_CONVEYOR_PROGRESS_FILTERS,
  filtersToApiParams,
  validateOverviewFilters,
  type ConveyorProgressFiltersState,
} from './ConveyorProgressFilters'
import { ConveyorProgressPrintView } from './ConveyorProgressPrintView'
import { ConveyorProgressSummary } from './ConveyorProgressSummary'
import { ConveyorProgressTable } from './ConveyorProgressTable'
import { useConveyorProgressPrint } from './useConveyorProgressPrint'
import {
  buildActivityTicketInputFromProgressContext,
  type ActivityTicketProgressContext,
} from '../operational-tickets/activityTicketProgressSource'
import { buildActivityTicketPrintModel } from '../operational-tickets/activityTicketPrintModel'
import { ThermalActivityTicketsPrintArea } from '../operational-tickets/ThermalActivityTicketsPrintArea'
import { ThermalTicketPrintProgressOverlay } from '../operational-tickets/ThermalTicketPrintProgressOverlay'
import { isBatchThermalTicketPrint } from '../operational-tickets/thermalTicketPrintQueue'
import { useActivityTicketPrint } from '../operational-tickets/useActivityTicketPrint'
import {
  DEFAULT_CONVEYOR_PROGRESS_PDF_ORIENTATION,
  type ConveyorProgressPdfOrientation,
} from './conveyorProgressPdfOrientation'

const LOAD_BLOCKING_TITLE = 'Não foi possível carregar a evolução das esteiras'
const LOAD_BLOCKING_MESSAGE =
  'Ocorreu um problema ao obter os dados. Tente novamente em instantes ou confirme a sua sessão.'

const EMPTY_AGGREGATE_TIME_EFFICIENCY: AggregateTimeEfficiency = {
  status: null,
  efficiencyPct: null,
  deviationMinutes: null,
  deviationPct: null,
  classification: null,
  notStartedCount: 0,
  withoutPlannedTimeCount: 0,
  completedWithoutTimeCount: 0,
  partialCount: 0,
  includedInCalculationCount: 0,
}

export function ConveyorProgressPage() {
  const { pathname, search } = useLocation()
  const [view, setView] = useState<'progress' | 'pending'>(() => new URLSearchParams(search).get('visao') === 'pendencias' ? 'pending' : 'progress')
  useEffect(() => {
    setView(new URLSearchParams(search).get('visao') === 'pendencias' ? 'pending' : 'progress')
  }, [search])
  const { presentBlocking } = useSgpErrorSurface()

  const [filters, setFilters] = useState<ConveyorProgressFiltersState>(
    EMPTY_CONVEYOR_PROGRESS_FILTERS,
  )
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const [debouncedFilters, setDebouncedFilters] = useState(filters)
  const [items, setItems] = useState<ConveyorProgressItem[]>([])
  const [pending, setPending] = useState<PendingReport | null>(null)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)
  const [loadedFilters, setLoadedFilters] = useState<ConveyorProgressFiltersState | null>(null)
  const requestId = useRef(0)
  const filterError = validateOverviewFilters(filters)
  const stale = loadedFilters !== filters
  const [summaryTimeEfficiency, setSummaryTimeEfficiency] = useState<AggregateTimeEfficiency>(
    EMPTY_AGGREGATE_TIME_EFFICIENCY,
  )
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set())

  const [collaboratorOptions, setCollaboratorOptions] = useState<
    Array<{ id: string; label: string }>
  >([])
  const [collaboratorsLoading, setCollaboratorsLoading] = useState(true)

  const { printPayload, isPrinting, printError, requestPrint } = useConveyorProgressPrint()
  const [pdfOrientation, setPdfOrientation] = useState<ConveyorProgressPdfOrientation>(
    DEFAULT_CONVEYOR_PROGRESS_PDF_ORIENTATION,
  )
  const {
    currentSheet,
    printProgress,
    requestPrint: requestTicketPrint,
    cancelPrint,
  } = useActivityTicketPrint()

  useRegisterTransientContext({
    id: 'evolucao-esteiras',
    isDirty: () => selectedIds.size > 0,
    onReset: () => setSelectedIds(new Set()),
  })

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedFilters(filters), 350)
    return () => window.clearTimeout(t)
  }, [filters])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setCollaboratorsLoading(true)
      try {
        const svc = getCollaboratorsService()
        const list = await svc.listCollaborators()
        if (cancelled) return
        setCollaboratorOptions(
          list
            .filter((c) => c.status === 'active')
            .map((c) => ({ id: c.id, label: c.fullName }))
            .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR')),
        )
      } catch {
        if (!cancelled) setCollaboratorOptions([])
      } finally {
        if (!cancelled) setCollaboratorsLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const loadData = useCallback(async () => {
    const id = ++requestId.current
    const invalid = validateOverviewFilters(debouncedFilters)
    if (invalid) { setLoading(false); setLoadedFilters(null); return }
    setLoading(true)
    setLoadError(null)
    setExportError(null)
    try {
      const report = await fetchProductionOverview(filtersToApiParams(debouncedFilters))
      if (id !== requestId.current) return
      const data = report.progress
      setPending(report.pending)
      setLoadedFilters(debouncedFilters)
      setItems(data.items)
      setSummaryTimeEfficiency(data.summary.timeEfficiency)
      setSelectedIds((prev) => {
        const next = new Set<string>()
        for (const id of prev) {
          if (data.items.some((i) => i.conveyorId === id)) next.add(id)
        }
        return next
      })
    } catch (err) {
      if (id !== requestId.current) return
      setLoadedFilters(null)
      const n = reportClientError(err, {
        module: 'conveyor_progress',
        action: 'load',
        route: pathname,
      })
      if (isBlockingSeverity(n.severity)) {
        setLoadError(LOAD_BLOCKING_MESSAGE)
        presentBlocking({
          ...n,
          modalTitle: LOAD_BLOCKING_TITLE,
          userMessage: LOAD_BLOCKING_MESSAGE,
        })
        return
      }
      setLoadError(n.userMessage)
    } finally {
      if (id === requestId.current) setLoading(false)
    }
  }, [debouncedFilters, pathname, presentBlocking])

  useEffect(() => {
    void loadData()
    return () => { requestId.current += 1 }
  }, [loadData])

  const summary = useMemo(
    () => computeConveyorProgressSummary(items, summaryTimeEfficiency),
    [items, summaryTimeEfficiency],
  )

  const selectedItems = useMemo(
    () => filterSelectedConveyors(items, selectedIds),
    [items, selectedIds],
  )

  const toggleSelect = useCallback((conveyorId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(conveyorId)) next.delete(conveyorId)
      else next.add(conveyorId)
      return next
    })
  }, [])

  const addToSelection = useCallback((ids: string[]) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      for (const id of ids) next.add(id)
      return next
    })
  }, [])

  const removeFromSelection = useCallback((ids: string[]) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      for (const id of ids) next.delete(id)
      return next
    })
  }, [])

  const handleGeneratePdf = () => {
    if (selectedItems.length === 0 || stale || loading || filterError) return
    requestPrint(selectedItems, filters, pdfOrientation)
  }

  async function handleExportExcel() {
    if (stale || loading || filterError || !pending || exporting || !loadedFilters) return
    setExporting(true); setExportError(null)
    try { await exportProductionOverview(filtersToApiParams(loadedFilters)) }
    catch (err) { setExportError(err instanceof Error ? err.message : 'Não foi possível exportar o Excel.') }
    finally { setExporting(false) }
  }

  const handlePrintActivity = useCallback(
    (context: ActivityTicketProgressContext) => {
      const input = buildActivityTicketInputFromProgressContext(context)
      requestTicketPrint([buildActivityTicketPrintModel(input)])
    },
    [requestTicketPrint],
  )

  const selectionHint =
    selectedIds.size === 0
      ? 'Selecione ao menos uma esteira.'
      : `${selectedIds.size} selecionada${selectedIds.size === 1 ? '' : 's'}`

  return (
    <PageCanvas>
      <header className="space-y-2">
        <h1 className="sgp-page-title">Evolução das Esteiras</h1>
        <p className="max-w-4xl text-sm text-slate-400">
          Acompanhe a evolução e a carga pendente de produção das esteiras.
        </p>
      </header>

      <ConveyorProgressFilters
        filters={filters}
        onChange={setFilters}
        collaboratorOptions={collaboratorOptions}
        collaboratorsLoading={collaboratorsLoading}
        advancedOpen={advancedOpen}
        onToggleAdvanced={() => setAdvancedOpen((v) => !v)}
        onGeneratePdf={handleGeneratePdf}
        pdfDisabled={selectedIds.size === 0 || stale || loading || !!filterError || view !== 'progress'}
        pdfLoading={isPrinting}
        pdfOrientation={pdfOrientation}
        onPdfOrientationChange={setPdfOrientation}
        selectionHint={view === 'progress' ? printError ?? selectionHint : undefined}
        onExportExcel={() => void handleExportExcel()}
        excelDisabled={stale || loading || !!filterError || !pending || !!loadError}
        exporting={exporting}
        filterError={filterError}
      />

      {exportError ? <p role="alert" className="text-sm text-rose-300">{exportError}</p> : null}
      <div role="tablist" aria-label="Visões de produção" className="flex flex-wrap gap-2">
        <button type="button" role="tab" aria-selected={view === 'progress'} className={view === 'progress' ? 'sgp-cta-primary' : 'sgp-cta-secondary'} onClick={() => setView('progress')}>Evolução das Esteiras</button>
        <button type="button" role="tab" aria-selected={view === 'pending'} className={view === 'pending' ? 'sgp-cta-primary' : 'sgp-cta-secondary'} onClick={() => setView('pending')}>Pendências de Produção</button>
      </div>
      {filterError ? null : loading || (stale && !loadError) ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-500 shadow-sm">
          Carregando evolução e pendências…
        </div>
      ) : loadError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-6 py-8 text-center shadow-sm">
          <p className="text-sm text-rose-800">{loadError}</p>
          <button
            type="button"
            className="sgp-cta-secondary mt-4"
            onClick={() => void loadData()}
          >
            Tentar novamente
          </button>
        </div>
      ) : view === 'pending' && pending ? (
        <section role="tabpanel" aria-label="Pendências de Produção" className="space-y-4">
          <p className="text-xs text-slate-400">Saldo acumulado das atividades abertas, sem compensar excedentes de outras atividades. O período dos apontamentos não altera este saldo.</p>
          <ProductionPendingView key={pending.generatedAt} report={pending} />
        </section>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-500 shadow-sm">
          Nenhuma esteira encontrada com os filtros atuais.
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-xs text-slate-400">O saldo da evolução é calculado sobre o recorte dos apontamentos; a carga faltante acumulada está na aba Pendências de Produção.</p>
          <ConveyorProgressSummary summary={summary} />
          <ConveyorProgressTable
            items={items}
            selectedIds={selectedIds}
            onToggleSelect={toggleSelect}
            onSelectAll={addToSelection}
            onClearSelection={removeFromSelection}
            onPrintActivity={handlePrintActivity}
          />
        </div>
      )}

      {printPayload ? (
        <ConveyorProgressPrintView
          items={printPayload.items}
          generatedAt={printPayload.generatedAt}
          appliedFilters={printPayload.appliedFilters}
          orientation={printPayload.orientation}
          summary={computeConveyorProgressSummary(printPayload.items)}
        />
      ) : null}

      {currentSheet ? <ThermalActivityTicketsPrintArea sheet={currentSheet} /> : null}
      <ThermalTicketPrintProgressOverlay
        open={printProgress !== null && isBatchThermalTicketPrint(printProgress)}
        current={printProgress?.current ?? 0}
        total={printProgress?.total ?? 0}
        onCancel={cancelPrint}
      />
    </PageCanvas>
  )
}
