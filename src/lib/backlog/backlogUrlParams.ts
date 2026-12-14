/**
 * Query params do painel `/app/backlog` (filtros via URL).
 *
 * - `situacao` — bucket operacional (`no_backlog` | `em_revisao` | … | `concluidas`) ou legado `ativas`.
 * - `scope=ativas` — recorte semântico preferido para “esteiras não concluídas” (equivalente ao donut/cards gerenciais).
 *   Se `scope=ativas` estiver presente, tem precedência sobre `situacao` em caso de conflito (normalização na página).
 * - `days` — janela temporal em dias; **aplica-se apenas** com `situacao=concluidas`, filtrando por `completed_at`
 *   dentro dos últimos N dias (alinhado ao dashboard gerencial).
 * - `completedWithinDays` — alias legado de `days` (mesma regra); se ambos existirem, `days` prevalece.
 * - `completedFrom` / `completedTo` — período de conclusão (`YYYY-MM-DD`, dias civis de São Paulo,
 *   inclusivos), vindo do Dashboard; só com `situacao=finalizadas`. Têm precedência sobre `days`.
 * - `q` — texto para `GET /api/v1/conveyors?q=` (nome, código, cliente).
 * - `priority` — `alta` | `media` | `baixa`.
 * - `responsible` — texto (ILIKE no servidor no campo responsável da esteira).
 * - `plannedStartFrom` / `plannedEndTo` — limites inclusivos do período consultado (interseção com datas previstas).
 * - `plannedPeriod=month|custom` — mês corrente automático ou recorte manual (inclusive vazio).
 * - `page` / `pageSize` — paginação **apenas no cliente** (lista filtrada); não são enviados à API.
 * - `aba` — aba do painel: ausente/`operacional` = Operacional (padrão), `historico` = Histórico,
 *   `todas` = lista combinada (Operacional + Histórico), usada pelos links do dashboard para
 *   Finalizadas/Canceladas. Enviada à API como `view=`. Sem `aba`, `situacao=finalizadas&days=N`
 *   (formato do link do dashboard) também abre a lista combinada.
 */

import type {
  ConveyorOperationalStatus,
  ConveyorPanelView,
  ListConveyorsQuery,
} from '../../domain/conveyors/conveyor.types'
import {
  COLABS_DEFAULT_PAGE_SIZE,
  COLABS_PAGE_SIZE_OPTIONS,
} from '../admin/collaboratorsListUrlState'
import { isValidIsoDate, operationalDateOf, shiftIsoDate } from '../../domain/operational/workDate'

const MAX_DAYS = 365

function parsePositiveInt(s: string | null, fallback: number): number {
  const n = Number.parseInt(s ?? '', 10)
  return Number.isFinite(n) && n > 0 ? n : fallback
}

export type BacklogPriorityParam = 'alta' | 'media' | 'baixa'

/**
 * `situacao` / `scope` como interpretados no painel (valor do select “Situação”).
 * Buckets só no cliente: `ativas`, `em_andamento`, `em_atraso`.
 */
export type BacklogSituationFilterValue =
  | ''
  | 'ativas'
  | 'em_elaboracao'
  | 'aguardando_planejamento'
  | 'em_planejamento'
  | 'em_execucao'
  | 'em_atraso'
  | 'finalizadas'
  | 'canceladas'

export function parseBacklogDaysWindow(sp: URLSearchParams): number {
  const preferDays = sp.get('days')
  const legacy = sp.get('completedWithinDays')
  const raw = preferDays ?? legacy
  const n = raw ? Number.parseInt(raw, 10) : NaN
  if (!Number.isFinite(n) || n < 1 || n > MAX_DAYS) return 0
  return n
}

/** Período de conclusão (`completedFrom`/`completedTo`) válido; senão `null`. */
export function parseBacklogCompletedPeriod(
  sp: URLSearchParams,
): { startDate: string; endDate: string } | null {
  const from = sp.get('completedFrom')?.trim() ?? ''
  const to = sp.get('completedTo')?.trim() ?? ''
  if (!isValidIsoDate(from) || !isValidIsoDate(to) || from > to) return null
  return { startDate: from, endDate: to }
}

/** `completedAt` (instante) cai no período de dias civis de São Paulo (inclusivo)? */
export function completedAtWithinPeriod(
  completedAt: string | null | undefined,
  period: { startDate: string; endDate: string },
): boolean {
  if (!completedAt) return false
  const d = new Date(completedAt)
  if (Number.isNaN(d.getTime())) return false
  const day = operationalDateOf(d)
  return day >= period.startDate && day <= period.endDate
}

export function backlogHasScopeAtivas(sp: URLSearchParams): boolean {
  if (sp.get('scope') === 'ativas') return true
  if (sp.get('situacao') === 'ativas') return true
  return false
}

export function parseBacklogQ(sp: URLSearchParams): string {
  return sp.get('q')?.trim() ?? ''
}

export function parseBacklogPriority(
  sp: URLSearchParams,
): '' | BacklogPriorityParam {
  const p = sp.get('priority')?.trim()
  if (p === 'alta' || p === 'media' || p === 'baixa') return p
  return ''
}

export function parseBacklogResponsible(sp: URLSearchParams): string {
  return sp.get('responsible')?.trim() ?? ''
}

export function parseBacklogPlannedDate(sp: URLSearchParams, key: 'plannedStartFrom' | 'plannedEndTo'): string {
  const value = sp.get(key)?.trim() ?? ''
  return isValidIsoDate(value) ? value : ''
}

export type BacklogPlannedPeriod = {
  mode: 'month' | 'custom'
  startDate: string
  endDate: string
}

/** Mês civil de São Paulo; links legados do Dashboard mantêm o universo original. */
export function resolveBacklogPlannedPeriod(
  sp: URLSearchParams, now: Date = new Date(),
): BacklogPlannedPeriod {
  const mode = sp.get('plannedPeriod')
  const explicit = sp.has('plannedStartFrom') || sp.has('plannedEndTo')
  const legacyDashboardScope = Boolean(parseBacklogSituationFilter(sp)) || parseBacklogTab(sp) === 'todas'
  if (mode !== 'month' && (mode === 'custom' || explicit || legacyDashboardScope)) {
    return {
      mode: 'custom',
      startDate: parseBacklogPlannedDate(sp, 'plannedStartFrom'),
      endDate: parseBacklogPlannedDate(sp, 'plannedEndTo'),
    }
  }
  const startDate = operationalDateOf(now).slice(0, 7) + '-01'
  const [year, month] = startDate.split('-').map(Number)
  const nextMonth = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10)
  return { mode: 'month', startDate, endDate: shiftIsoDate(nextMonth, -1) }
}

export function withBacklogPlannedDate(
  input: URLSearchParams, key: 'plannedStartFrom' | 'plannedEndTo',
  value: string, now: Date = new Date(),
): URLSearchParams {
  const current = resolveBacklogPlannedPeriod(input, now)
  const next = new URLSearchParams(input)
  next.set('plannedPeriod', 'custom')
  next.delete('page')
  const dates = {
    plannedStartFrom: current.startDate,
    plannedEndTo: current.endDate,
    [key]: value,
  }
  for (const k of ['plannedStartFrom', 'plannedEndTo'] as const) {
    if (isValidIsoDate(dates[k])) next.set(k, dates[k])
    else next.delete(k)
  }
  return next
}

export function withBacklogCurrentMonth(input: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(input)
  next.set('plannedPeriod', 'month')
  next.delete('plannedStartFrom')
  next.delete('plannedEndTo')
  next.delete('page')
  return next
}

/** Limpa recortes da listagem, sem trocar a aba ou a preferência de paginação.
 * O modo custom vazio desabilita o período mensal até o usuário escolher Mês atual.
 */
export function clearBacklogFilters(input: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(input)
  for (const key of [
    'q', 'situacao', 'scope', 'priority', 'responsible',
    'plannedStartFrom', 'plannedEndTo', 'days', 'completedWithinDays',
    'completedFrom', 'completedTo', 'page',
  ]) next.delete(key)
  next.set('plannedPeriod', 'custom')
  return preserveBacklogTab(input, next)
}

/** A volta ao painel aceita somente query params; nunca um destino externo. */
export function backlogReturnPath(detailParams: URLSearchParams): string {
  const query = detailParams.get('backlogQuery')
  const encoded = query ? new URLSearchParams(query).toString() : ''
  return encoded ? '/app/backlog?' + encoded : '/app/backlog'
}

/** Paginação só no cliente — mesmos defaults/opções que Colaboradores. */
export function parseBacklogPage(sp: URLSearchParams): number {
  return Math.max(1, parsePositiveInt(sp.get('page'), 1))
}

export function parseBacklogPageSize(sp: URLSearchParams): number {
  const n = Number.parseInt(sp.get('pageSize') ?? '', 10)
  return (COLABS_PAGE_SIZE_OPTIONS as readonly number[]).includes(n)
    ? n
    : COLABS_DEFAULT_PAGE_SIZE
}

/**
 * Situação do painel derivada da URL (`scope` / `situacao`), alinhada ao select.
 */
export function parseBacklogSituationFilter(
  sp: URLSearchParams,
): BacklogSituationFilterValue {
  if (backlogHasScopeAtivas(sp)) return 'ativas'
  const s = sp.get('situacao')?.trim()
  if (
    s === 'em_elaboracao' ||
    s === 'aguardando_planejamento' ||
    s === 'em_planejamento' ||
    s === 'em_execucao' ||
    s === 'em_atraso' ||
    s === 'finalizadas' ||
    s === 'canceladas'
  ) {
    return s
  }
  return ''
}

/** Aba do Painel operacional derivada da URL (`aba`), com o mesmo valor da `view` da API. */
export type BacklogTabValue = ConveyorPanelView

export const BACKLOG_TAB_PARAM = 'aba'

/**
 * Aba ativa: `aba=historico` | `aba=todas` | `aba=operacional`.
 * Sem `aba`: lista combinada quando a URL tem o formato do link do dashboard
 * (`situacao=finalizadas` com `days` válido); caso contrário, Operacional.
 */
export function parseBacklogTab(sp: URLSearchParams): BacklogTabValue {
  const raw = sp.get(BACKLOG_TAB_PARAM)?.trim()
  if (raw === 'historico' || raw === 'todas' || raw === 'operacional') return raw
  if (
    !backlogHasScopeAtivas(sp) &&
    sp.get('situacao')?.trim() === 'finalizadas' &&
    parseBacklogDaysWindow(sp) > 0
  ) {
    return 'todas'
  }
  return 'operacional'
}

/**
 * Troca de aba preservando os demais parâmetros (`scope`, `situacao`, `days`, `q`…).
 * Operacional remove `aba` quando isso basta; senão grava `aba=operacional` explicitamente.
 */
export function withBacklogTab(
  input: URLSearchParams,
  tab: BacklogTabValue,
): URLSearchParams {
  const next = new URLSearchParams(input)
  next.delete('page')
  if (tab === 'operacional') {
    next.delete(BACKLOG_TAB_PARAM)
    if (parseBacklogTab(next) !== 'operacional') next.set(BACKLOG_TAB_PARAM, 'operacional')
    return next
  }
  next.set(BACKLOG_TAB_PARAM, tab)
  return next
}

/**
 * Mantém a aba atual em `next` quando uma troca de filtro (ex.: remover `days`) mudaria
 * a aba inferida. Usado pelos handlers de filtro do painel.
 */
export function preserveBacklogTab(
  current: URLSearchParams,
  next: URLSearchParams,
): URLSearchParams {
  const tab = parseBacklogTab(current)
  if (parseBacklogTab(next) !== tab) next.set(BACKLOG_TAB_PARAM, tab)
  return next
}

/**
 * Só envia `operationalStatus` à API quando coincide com o enum persistido.
 * Buckets `ativas`, `em_andamento`, `em_atraso` e vazio → sem filtro de status na API.
 */
export function operationalStatusForConveyorsListApi(
  situation: BacklogSituationFilterValue,
): ConveyorOperationalStatus | undefined {
  if (situation === 'em_elaboracao') return 'EM_ELABORACAO'
  if (situation === 'aguardando_planejamento') return 'AGUARDANDO_PLANEJAMENTO'
  if (situation === 'em_planejamento') return 'EM_PLANEJAMENTO'
  if (situation === 'finalizadas') return 'FINALIZADA'
  if (situation === 'canceladas') return 'CANCELADA'
  return undefined
}

/** Monta o query object do GET /api/v1/conveyors a partir da URL do backlog. */
export function listConveyorsQueryFromBacklogUrl(
  sp: URLSearchParams,
  situation: BacklogSituationFilterValue,
): ListConveyorsQuery {
  const out: ListConveyorsQuery = {}
  const q = parseBacklogQ(sp)
  if (q) out.q = q
  const pr = parseBacklogPriority(sp)
  if (pr) out.priority = pr
  const resp = parseBacklogResponsible(sp)
  if (resp) out.responsible = resp
  const os = operationalStatusForConveyorsListApi(situation)
  if (os) out.operationalStatus = os
  return out
}

/**
 * Aplica as mesmas regras de normalização que o painel de backlog usa na URL
 * (evita estados incoerentes e conflitos entre parâmetros).
 *
 * @returns cópia normalizada, ou `null` se nada mudou.
 */
export function normalizeBacklogSearchParams(
  input: URLSearchParams,
): URLSearchParams | null {
  const next = new URLSearchParams(input)
  let changed = false
  const scope = next.get('scope')
  const situacao = next.get('situacao')
  const dw = parseBacklogDaysWindow(next)

  if (scope === 'ativas') {
    if (situacao) {
      next.delete('situacao')
      changed = true
    }
    if (dw > 0) {
      next.delete('days')
      next.delete('completedWithinDays')
      changed = true
    }
  } else if (situacao && situacao !== 'finalizadas' && dw > 0) {
    next.delete('days')
    next.delete('completedWithinDays')
    changed = true
  }

  const hasCompletedParams = next.has('completedFrom') || next.has('completedTo')
  if (hasCompletedParams) {
    const finalizadas = next.get('scope') !== 'ativas' && next.get('situacao') === 'finalizadas'
    if (!finalizadas || !parseBacklogCompletedPeriod(next)) {
      next.delete('completedFrom')
      next.delete('completedTo')
      changed = true
    } else if (next.has('days') || next.has('completedWithinDays')) {
      // O período explícito prevalece sobre a janela em dias.
      next.delete('days')
      next.delete('completedWithinDays')
      changed = true
    }
  }

  const dPrimary = next.get('days')
  const dLegacy = next.get('completedWithinDays')
  if (dPrimary && dLegacy) {
    next.delete('completedWithinDays')
    changed = true
  }

  const qTrim = next.get('q')?.trim()
  if (next.has('q') && !qTrim) {
    next.delete('q')
    changed = true
  }

  const pri = next.get('priority')?.trim()
  if (
    pri &&
    pri !== 'alta' &&
    pri !== 'media' &&
    pri !== 'baixa'
  ) {
    next.delete('priority')
    changed = true
  } else if (next.has('priority') && !pri) {
    next.delete('priority')
    changed = true
  }

  const respTrim = next.get('responsible')?.trim()
  if (next.has('responsible') && !respTrim) {
    next.delete('responsible')
    changed = true
  }

  if (next.has('plannedPeriod') && !['month', 'custom'].includes(next.get('plannedPeriod') ?? '')) {
    next.delete('plannedPeriod')
    changed = true
  }
  if (next.get('plannedPeriod') === 'month') {
    for (const key of ['plannedStartFrom', 'plannedEndTo'] as const) {
      if (next.has(key)) { next.delete(key); changed = true }
    }
  } else if (next.has('plannedStartFrom') || next.has('plannedEndTo')) {
    // Preserva a intenção manual mesmo se os valores recebidos forem inválidos.
    if (next.get('plannedPeriod') !== 'custom' &&
        ['plannedStartFrom', 'plannedEndTo'].every(k => !isValidIsoDate(next.get(k)?.trim() ?? ''))) {
      next.set('plannedPeriod', 'custom')
      changed = true
    }
  }
  for (const key of ['plannedStartFrom', 'plannedEndTo'] as const) {
    if (next.has(key) && !parseBacklogPlannedDate(next, key)) {
      next.delete(key)
      changed = true
    }
  }

  const psRaw = next.get('pageSize')
  if (psRaw) {
    const psNum = Number.parseInt(psRaw, 10)
    if (
      !Number.isFinite(psNum) ||
      !(COLABS_PAGE_SIZE_OPTIONS as readonly number[]).includes(psNum)
    ) {
      next.delete('pageSize')
      changed = true
    }
  }

  const pgRaw = next.get('page')
  if (pgRaw) {
    const pg = Number.parseInt(pgRaw, 10)
    if (!Number.isFinite(pg) || pg < 1) {
      next.delete('page')
      changed = true
    }
  }

  // Aba com valor desconhecido sai da URL (volta ao padrão).
  const abaRaw = next.get(BACKLOG_TAB_PARAM)
  if (abaRaw !== null && !['operacional', 'historico', 'todas'].includes(abaRaw.trim())) {
    next.delete(BACKLOG_TAB_PARAM)
    changed = true
  }

  return changed ? next : null
}
