import type { CreateConveyorDados } from '../../domain/conveyors/conveyor.types'
import { parseFlexibleDeadlineToDate } from '../../lib/backlog/operationalBuckets'
import { formatIsoDateBr, isValidIsoDate } from '../../domain/operational/workDate'

export type WizardExtras = {
  inicioPrevisto: string
  fimPrevisto: string
}

const PLANEAMENTO_TEMPO_LINE_RE =
  /\[Planeamento\]\s*Tempo total previsto:\s*\d+\s*min/gi

const WIZARD_INICIO_RE = /In[ií]cio previsto:\s*(.+?)(?:\s*[·•|]\s*|$)/i
const WIZARD_FIM_RE = /Fim previsto:\s*(.+)$/i

export function formatPrazoDateTimeForDisplay(
  value: string | null | undefined,
): string | null {
  const trimmed = (value ?? '').trim()
  if (!trimmed) return null

  // Datas de planejamento são civis: não devem mudar conforme o fuso horário.
  const isoDate = /^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/.exec(trimmed)
  if (isoDate) {
    const year = Number(isoDate[1])
    const month = Number(isoDate[2])
    const day = Number(isoDate[3])
    const validated = new Date(Date.UTC(year, month - 1, day))

    if (
      validated.getUTCFullYear() === year &&
      validated.getUTCMonth() === month - 1 &&
      validated.getUTCDate() === day
    ) {
      return `${isoDate[3]}/${isoDate[2]}/${isoDate[1]}`
    }
  }

  const parsed = parseFlexibleDeadlineToDate(trimmed)
  if (parsed) {
    return parsed.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })
  }

  return trimmed
}

function parseWizardPrazoRawParts(prazo: string): { inicio: string | null; fim: string | null } {
  const inicio = prazo.match(WIZARD_INICIO_RE)?.[1]?.trim() ?? null
  const fim = prazo.match(WIZARD_FIM_RE)?.[1]?.trim() ?? null
  return { inicio, fim }
}

/** Data civil estrita para filtros: não converte o horário nem aceita prazo textual livre. */
function plannedCivilDate(raw: string | null): string {
  const value = raw?.trim() ?? ''
  const iso = /^(\d{4}-\d{2}-\d{2})(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/.exec(value)
  const br = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value)
  const date = iso?.[1] ?? (br ? `${br[3]}-${br[2].padStart(2, '0')}-${br[1].padStart(2, '0')}` : '')
  return isValidIsoDate(date) ? date : ''
}

/** Filtra por interseção inclusiva entre o prazo previsto e o período consultado.
 * Sem filtros, mantém todas as linhas. Prazo legado datado representa apenas o fim.
 */
export function matchesWizardPlannedDateFilters(
  prazoEstimado: string | null | undefined,
  startFrom: string,
  endTo: string,
): boolean {
  if (!startFrom && !endTo) return true
  if (startFrom && endTo && startFrom > endTo) return false
  const { start, end } = resolveWizardPlannedDates(prazoEstimado)
  return matchesPlannedDateFilters(start, end, startFrom, endTo)
}

/** Compatibilidade apenas para mocks/API antiga sem colunas estruturadas. */
export function resolveWizardPlannedDates(prazoEstimado: string | null | undefined) {
  const prazo = prazoEstimado?.trim() ?? ''
  const { inicio, fim } = parseWizardPrazoRawParts(prazo)
  return {
    start: plannedCivilDate(inicio),
    end: plannedCivilDate(inicio || fim ? fim : prazo),
  }
}

/** Interseção inclusiva: início da esteira <= fim do filtro e fim da esteira >= início do filtro.
 * Limite ausente deixa o lado correspondente aberto. Prazo legado incompleto só é
 * elegível quando a data necessária à comparação está disponível.
 */
export function matchesPlannedDateFilters(
  start: string | null | undefined,
  end: string | null | undefined,
  startFrom: string,
  endTo: string,
): boolean {
  if (!startFrom && !endTo) return true
  if (startFrom && endTo && startFrom > endTo) return false
  if (start && end && start > end) return false
  return (!startFrom || (!!end && isValidIsoDate(end) && end >= startFrom)) &&
    (!endTo || (!!start && isValidIsoDate(start) && start <= endTo))
}

export function stripWizardPlanningFromObservacoes(observacoes: string): string {
  return observacoes
    .replace(PLANEAMENTO_TEMPO_LINE_RE, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function parseWizardExtrasFromPersisted(
  dados: Pick<CreateConveyorDados, 'prazoEstimado' | 'observacoes'>,
  plannedStartDate?: string | null,
  plannedEndDate?: string | null,
): WizardExtras {
  const { start, end } = plannedStartDate !== undefined || plannedEndDate !== undefined
    ? { start: plannedStartDate ?? '', end: plannedEndDate ?? '' }
    : resolveWizardPlannedDates(dados.prazoEstimado)
  return { inicioPrevisto: start, fimPrevisto: end }
}

/** Validação antes de qualquer gravação da criação/alteração. */
export function validateWizardPlannedDates(extras: WizardExtras): string | null {
  const { inicioPrevisto: start, fimPrevisto: end } = extras
  if (!start.trim()) return 'Informe a data de início previsto da esteira.'
  if (!isValidIsoDate(start)) return 'Informe uma data de início previsto válida.'
  if (!end.trim()) return 'Informe a data de fim previsto da esteira.'
  if (!isValidIsoDate(end)) return 'Informe uma data de fim previsto válida.'
  if (start > end) return 'O início previsto não pode ser posterior ao fim previsto.'
  return null
}

/** Primeiro erro na ordem visual dos campos obrigatórios. */
export function validateWizardBasicData(nome: string, extras: WizardExtras): string | null {
  if (!nome.trim()) return 'Informe o nome da esteira.'
  return validateWizardPlannedDates(extras)
}

export function buildDadosParaApi(
  dados: CreateConveyorDados,
  extras: WizardExtras,
): CreateConveyorDados {
  const prazoPartes: string[] = []
  if (extras.inicioPrevisto.trim()) {
    prazoPartes.push(`Início previsto: ${extras.inicioPrevisto.trim()}`)
  }
  if (extras.fimPrevisto.trim()) {
    prazoPartes.push(`Fim previsto: ${extras.fimPrevisto.trim()}`)
  }
  const prazoEstimado = prazoPartes.join(' · ')

  const observacoes = stripWizardPlanningFromObservacoes(dados.observacoes ?? '')
  return { ...dados, prazoEstimado, observacoes }
}

export type WizardPrazoDisplay = {
  inicioPrevisto: string | null
  fimPrevisto: string | null
  prazoLegado: string | null
}

export function parseWizardPrazoForDisplay(
  prazoEstimado: string | null | undefined,
  plannedStartDate?: string | null,
  plannedEndDate?: string | null,
): WizardPrazoDisplay {
  const prazo = (prazoEstimado ?? '').trim()
  if (plannedStartDate !== undefined || plannedEndDate !== undefined) {
    return {
      inicioPrevisto: plannedStartDate ? formatIsoDateBr(plannedStartDate) : null,
      fimPrevisto: plannedEndDate ? formatIsoDateBr(plannedEndDate) : null,
      prazoLegado: !plannedStartDate && !plannedEndDate && prazo ? prazo : null,
    }
  }
  if (!prazo) {
    return { inicioPrevisto: null, fimPrevisto: null, prazoLegado: null }
  }

  const { inicio, fim } = parseWizardPrazoRawParts(prazo)
  if (inicio || fim) {
    return {
      inicioPrevisto: inicio ? formatPrazoDateTimeForDisplay(inicio) : null,
      fimPrevisto: fim ? formatPrazoDateTimeForDisplay(fim) : null,
      prazoLegado: null,
    }
  }

  const legacyDate = formatPrazoDateTimeForDisplay(prazo)
  if (legacyDate && legacyDate !== prazo) {
    return { inicioPrevisto: null, fimPrevisto: legacyDate, prazoLegado: null }
  }

  return { inicioPrevisto: null, fimPrevisto: null, prazoLegado: prazo }
}

export function extractWizardTempoTotalPrevistoMin(
  observacoes: string | null | undefined,
): number | null {
  const match = (observacoes ?? '').match(
    /\[Planeamento\]\s*Tempo total previsto:\s*(\d+)\s*min/i,
  )
  return match ? Number(match[1]) : null
}

export function displayUsuarioObservacoes(observacoes: string | null | undefined): string {
  return stripWizardPlanningFromObservacoes(observacoes ?? '')
}
