import type { KioskV2Activity, KioskV2Block, KioskV2ConveyorSummary } from './kioskV2.types'

/** Botões de tempo do Kiosk 2.0 (minutos). */
export const KIOSK_V2_MINUTE_OPTIONS = [15, 30, 45, 60, 90, 120] as const

/** Botões de evolução do Kiosk 2.0 (percentual). */
export const KIOSK_V2_PROGRESS_OPTIONS = [
  { pct: 25, hint: 'comecei' },
  { pct: 50, hint: 'metade' },
  { pct: 75, hint: 'quase' },
  { pct: 100, hint: 'terminei' },
] as const

/** Abaixo disso, concluir pede confirmação (mesma regra do Kiosk atual). */
export const KIOSK_V2_LOW_PCT_CONFIRM_THRESHOLD = 80

/** "30 min", "1h", "1h30". */
export function formatKioskV2Minutes(minutes: number | null | undefined): string {
  if (minutes == null || !Number.isFinite(minutes) || minutes <= 0) return '—'
  const total = Math.round(minutes)
  const h = Math.floor(total / 60)
  const m = total % 60
  if (h === 0) return `${m} min`
  return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, '0')}`
}

/** "GOL GTS" ou, sem veículo, o nome da esteira. */
export function resolveKioskV2CarTitle(
  c: Pick<KioskV2ConveyorSummary, 'vehicleLabel' | 'conveyorName'>,
): string {
  return c.vehicleLabel?.trim() || c.conveyorName
}

export function formatKioskV2MyCount(n: number): string {
  return n === 1 ? '1 atividade sua' : `${n} atividades suas`
}

export function formatKioskV2LastEntry(iso: string | null): string {
  if (!iso) return 'Você ainda não apontou aqui'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'Você ainda não apontou aqui'
  const label = d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
  return `Seu último apontamento: ${label}`
}

/** Tarefas visíveis: todas, ou só as que têm atividade do colaborador. */
export function filterKioskV2Blocks(blocks: KioskV2Block[], showAll: boolean): KioskV2Block[] {
  return showAll ? blocks : blocks.filter((b) => b.myOpenActivities > 0)
}

export function kioskV2BlockProgressPct(block: Pick<KioskV2Block, 'doneActivities' | 'totalActivities'>): number {
  if (block.totalActivities <= 0) return 0
  return Math.round((block.doneActivities * 100) / block.totalActivities)
}

type KioskV2Counts = Pick<KioskV2Block, 'doneActivities' | 'totalActivities' | 'dismissedActivities'>

/** "1 dispensada", "5 dispensadas" ou null. */
export function formatKioskV2DismissedCount(n: number): string | null {
  if (n <= 0) return null
  return n === 1 ? '1 dispensada' : `${n} dispensadas`
}

/** Todas as atividades foram dispensadas: não há andamento a mostrar. */
export function isKioskV2FullyDismissed(
  c: Pick<KioskV2Counts, 'totalActivities' | 'dismissedActivities'>,
): boolean {
  return c.totalActivities === 0 && c.dismissedActivities > 0
}

/** "2 de 5 prontas" ou, com tudo dispensado, "Dispensada". */
export function formatKioskV2BlockCount(b: KioskV2Counts, doneLabel: 'prontas' | 'concluídas'): string {
  if (isKioskV2FullyDismissed(b)) return 'Dispensada'
  return `${b.doneActivities} de ${b.totalActivities} ${doneLabel}`
}

export type KioskV2SectorGroup = { sectorTitle: string; activities: KioskV2Activity[] }

/**
 * Atividades da tarefa agrupadas por setor, na ordem estrutural (há dependência entre elas).
 * `onlyMine`: só as atividades abertas do colaborador.
 */
export function groupKioskV2ActivitiesBySector(
  block: KioskV2Block,
  onlyMine: boolean,
): KioskV2SectorGroup[] {
  const groups: KioskV2SectorGroup[] = []
  const index = new Map<string, KioskV2SectorGroup>()
  for (const a of block.activities) {
    if (onlyMine && (!a.isMine || a.isDone)) continue
    let g = index.get(a.sectorTitle)
    if (!g) {
      g = { sectorTitle: a.sectorTitle, activities: [] }
      index.set(a.sectorTitle, g)
      groups.push(g)
    }
    g.activities.push(a)
  }
  return groups
}

export type KioskV2ActivityStatus = 'dismissed' | 'done' | 'in_progress' | 'not_started'

export function kioskV2ActivityStatus(
  a: Pick<KioskV2Activity, 'isDone' | 'isDismissed' | 'isInProgress'>,
): KioskV2ActivityStatus {
  if (a.isDismissed) return 'dismissed'
  if (a.isDone) return 'done'
  return a.isInProgress ? 'in_progress' : 'not_started'
}

export const KIOSK_V2_STATUS_LABEL: Record<KioskV2ActivityStatus, string> = {
  dismissed: 'Dispensada',
  done: 'Concluída',
  in_progress: 'Em andamento',
  not_started: 'Não iniciada',
}

/** "Em atraso · fim previsto 04/12/2026", "Fim previsto 18/12/2026" ou "Sem fim previsto". */
export function formatKioskV2Deadline(
  c: { plannedEndDate: string | null; isLate: boolean },
): string {
  const d = c.plannedEndDate && /^\d{4}-\d{2}-\d{2}$/.test(c.plannedEndDate)
    ? `${c.plannedEndDate.slice(8, 10)}/${c.plannedEndDate.slice(5, 7)}/${c.plannedEndDate.slice(0, 4)}`
    : null
  if (!d) return 'Sem fim previsto'
  return c.isLate ? `Em atraso · fim previsto ${d}` : `Fim previsto ${d}`
}

export function formatKioskV2CarProgress(
  c: KioskV2Counts & Pick<KioskV2Block, 'inProgressActivities'>,
): string {
  if (isKioskV2FullyDismissed(c)) return 'Todas as atividades foram dispensadas'
  const dismissed = formatKioskV2DismissedCount(c.dismissedActivities)
  return `${c.doneActivities} de ${c.totalActivities} atividades concluídas · ${c.inProgressActivities} em andamento${dismissed ? ` · ${dismissed}` : ''}`
}

/** 100% sugere concluir (não conclui sozinho — regra definitiva de 2026-12). */
export function kioskV2ShouldSuggestComplete(pct: number | null): boolean {
  return pct === 100
}

export function kioskV2NeedsLowPctConfirm(markAsDone: boolean, pct: number | null): boolean {
  return markAsDone && pct != null && pct < KIOSK_V2_LOW_PCT_CONFIRM_THRESHOLD
}

/**
 * Entrada das regras de justificativa do Kiosk (`kioskActivityCardLogic`), espelhando a regra do
 * backend: previsto do plano publicado do colaborador × total apontado no STEP.
 */
export function kioskV2JustificationRuleInput(a: KioskV2Activity): {
  plannedMinutes: number | null
  realizedMinutes: number
  requiresOutOfSequenceJustification: boolean
} {
  return {
    plannedMinutes: a.excessCheckPlannedMinutes,
    realizedMinutes: a.stepRealizedMinutes,
    requiresOutOfSequenceJustification: a.requiresOutOfSequenceJustification,
  }
}
