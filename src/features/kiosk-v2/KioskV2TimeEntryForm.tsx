import { useState } from 'react'
import type { KioskV2Activity } from '../../domain/production/kioskV2.types'
import {
  formatKioskV2Minutes,
  KIOSK_V2_MINUTE_OPTIONS,
  KIOSK_V2_PROGRESS_OPTIONS,
  kioskV2JustificationRuleInput,
  kioskV2NeedsLowPctConfirm,
  kioskV2ShouldSuggestComplete,
} from '../../domain/production/kioskV2Logic'
import {
  canSubmitKioskProductionTimeEntry,
  kioskRequiresExcessTimeJustification,
  kioskRequiresOperationalJustification,
  productionOutOfSequenceJustificationError,
} from '../../domain/production/kioskActivityCardLogic'
import { resolvePreferredJustificationCategory } from '../../domain/operational/timeEntryJustificationField'
import {
  buildEntryAtForWorkDate,
  operationalTodayIso,
  validateWorkDate,
} from '../../domain/operational/workDate'
import { JustificationSelect } from '../../components/operational/JustificationSelect'
import { WorkDateField } from '../../components/ui/WorkDateField'
import {
  emptyJustificationValue,
  type JustificationFieldValue,
} from '../shell/quickTimeEntryDrawerLogic'
import {
  createProductionTimeEntry,
  PRODUCTION_TIME_ENTRY_ERROR_MESSAGE,
} from '../../services/production/productionApiService'
import { ApiError } from '../../lib/api/apiErrors'

type Props = {
  conveyorId: string
  activity: KioskV2Activity
  blockTitle: string
  partIconUrl: string
  onBack: () => void
  onSaved: (result: { completed: boolean; minutes: number; pct: number }) => void
}

const optionBase =
  'min-h-16 rounded-xl border-2 text-lg font-bold transition active:scale-95 disabled:opacity-50'
const optionOff = 'border-white/10 bg-white/[0.04] text-slate-100'

export function KioskV2TimeEntryForm({
  conveyorId,
  activity,
  blockTitle,
  partIconUrl,
  onBack,
  onSaved,
}: Props) {
  const [preset, setPreset] = useState<number | null>(null)
  const [custom, setCustom] = useState('')
  const [pct, setPct] = useState<number | null>(null)
  const [workDate, setWorkDate] = useState(() => operationalTodayIso())
  const [justification, setJustification] =
    useState<JustificationFieldValue>(emptyJustificationValue())
  const [useFallback, setUseFallback] = useState(false)
  const [requiresComplement, setRequiresComplement] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmLowPct, setConfirmLowPct] = useState(false)

  const minutes = preset ?? (Number.parseInt(custom, 10) || 0)
  const ruleInput = kioskV2JustificationRuleInput(activity)
  const needsOos = activity.requiresOutOfSequenceJustification
  const needsExcess = kioskRequiresExcessTimeJustification(ruleInput, minutes)
  const needsJustification = kioskRequiresOperationalJustification(ruleInput, minutes)
  const preferredCategory = needsOos
    ? resolvePreferredJustificationCategory({
        hasPreviousPendingStep: activity.hasPreviousPendingStep,
        isOutOfSequence: activity.isOutOfSequence,
      })
    : needsExcess
      ? resolvePreferredJustificationCategory({ requiresExcessTime: true })
      : null

  const ready =
    minutes > 0 &&
    pct != null &&
    validateWorkDate(workDate) === null &&
    canSubmitKioskProductionTimeEntry({
      markAsDone: false,
      minutes,
      sessionPct: pct,
      requiresOperationalJustification: needsJustification,
      justification,
      useFallback,
      requiresComplement,
    })
  const suggestComplete = kioskV2ShouldSuggestComplete(pct) && activity.canCompleteStep

  async function submit(markAsDone: boolean, confirmed = false) {
    if (!ready || pct == null || submitting) return
    if (needsJustification) {
      const err = productionOutOfSequenceJustificationError({
        justification,
        useFallback,
        requiresComplement,
      })
      if (err) {
        setError(err)
        return
      }
    }
    if (!confirmed && kioskV2NeedsLowPctConfirm(markAsDone, pct)) {
      setConfirmLowPct(true)
      return
    }
    setConfirmLowPct(false)
    setSubmitting(true)
    setError(null)
    try {
      const text = justification.legacyText.trim()
      await createProductionTimeEntry({
        conveyorId,
        stepNodeId: activity.stepNodeId,
        minutes,
        entryAt: buildEntryAtForWorkDate(workDate),
        sessionCompletionPct: pct,
        markAsDone,
        ...(needsJustification && text
          ? {
              outOfSequenceJustification: text,
              ...(justification.justificationId
                ? {
                    justificationId: justification.justificationId,
                    justificationComplement:
                      justification.justificationComplement.trim() || undefined,
                  }
                : {}),
            }
          : {}),
      })
      onSaved({ completed: markAsDone, minutes, pct })
    } catch (e) {
      setError(e instanceof ApiError ? e.message : PRODUCTION_TIME_ENTRY_ERROR_MESSAGE)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <button type="button" onClick={onBack} className="sgp-cta-secondary min-h-12 px-5">
          ‹ Voltar
        </button>
        <img src={partIconUrl} alt="" className="h-16 w-16 shrink-0" />
        <div className="min-w-[200px] flex-1">
          <p className="text-sm text-slate-400">
            {blockTitle} · {activity.sectorTitle} · previsto{' '}
            {formatKioskV2Minutes(activity.plannedMinutes)}
          </p>
          <h1 className="font-heading text-2xl font-bold leading-tight text-white">
            {activity.activityTitle}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {activity.myRealizedMinutes > 0
              ? `Você já apontou ${formatKioskV2Minutes(activity.myRealizedMinutes)}`
              : 'Você ainda não apontou nesta atividade'}
            {activity.lastSessionCompletionPct != null
              ? ` · último registro: ${activity.lastSessionCompletionPct}% pronto`
              : ''}
          </p>
        </div>
      </div>

      {needsOos ? (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-amber-100">
          <p className="font-semibold">Existem atividades anteriores ainda em aberto.</p>
          {activity.allPreviousOpenActivities.length > 0 ? (
            <ul className="mt-1 list-inside list-disc text-sm">
              {activity.allPreviousOpenActivities.map((p) => (
                <li key={`${p.taskTitle}-${p.sectorTitle}-${p.activityTitle}`}>
                  {p.taskTitle} · {p.sectorTitle} · {p.activityTitle}
                </li>
              ))}
            </ul>
          ) : null}
          <p className="mt-1 text-sm">Para apontar mesmo assim, escolha o motivo abaixo.</p>
        </div>
      ) : null}

      <WorkDateField
        id={`kiosk-v2-work-date-${activity.stepNodeId}`}
        variant="kiosk"
        value={workDate}
        onChange={(v) => {
          setWorkDate(v)
          setError(null)
        }}
        disabled={submitting}
      />

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold text-white">1. Quanto tempo você trabalhou nisso?</h2>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {KIOSK_V2_MINUTE_OPTIONS.map((m) => (
            <button
              key={m}
              type="button"
              disabled={submitting}
              aria-pressed={preset === m}
              onClick={() => {
                setPreset(m)
                setCustom('')
                setError(null)
              }}
              className={`${optionBase} ${
                preset === m ? 'border-sgp-gold bg-sgp-gold text-sgp-void' : optionOff
              }`}
            >
              {formatKioskV2Minutes(m)}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-3 text-sm text-slate-300">
          Outro tempo (min)
          <input
            type="number"
            inputMode="numeric"
            min={1}
            value={custom}
            disabled={submitting}
            onChange={(e) => {
              setPreset(null)
              setCustom(e.target.value)
              setError(null)
            }}
            className="min-h-12 w-28 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-lg text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-sgp-gold/30"
          />
        </label>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold text-white">2. Quanto desta atividade já está pronto?</h2>
        <div className="grid grid-cols-4 gap-3">
          {KIOSK_V2_PROGRESS_OPTIONS.map((o) => (
            <button
              key={o.pct}
              type="button"
              disabled={submitting}
              aria-pressed={pct === o.pct}
              onClick={() => {
                setPct(o.pct)
                setError(null)
              }}
              className={`${optionBase} flex flex-col items-center justify-center ${
                pct === o.pct ? 'border-emerald-500 bg-emerald-600 text-white' : optionOff
              }`}
            >
              <span>{o.pct}%</span>
              <span className="text-xs font-medium opacity-80">{o.hint}</span>
            </button>
          ))}
        </div>
      </section>

      {needsJustification ? (
        <div>
          <JustificationSelect
            channel="production"
            idPrefix={`kiosk-v2-justification-${activity.stepNodeId}`}
            value={justification.justificationId ?? ''}
            complement={justification.justificationComplement}
            legacyText={justification.legacyText}
            required
            preferredCategory={preferredCategory}
            preferredLabelHint={activity.hasPreviousPendingStep ? 'outro colaborador' : null}
            disabled={submitting}
            onCatalogStateChange={({ useFallback: fb, selectedRequiresComplement }) => {
              setUseFallback(fb)
              setRequiresComplement(selectedRequiresComplement)
            }}
            onChange={(next) => {
              setJustification({
                justificationId: next.justificationId,
                justificationComplement: next.justificationComplement,
                legacyText: next.legacyText,
              })
              setError(null)
            }}
          />
          <p className="mt-1.5 text-sm text-slate-400">
            {needsExcess && needsOos
              ? 'Fora de sequência e acima do tempo previsto: informe o motivo.'
              : needsExcess
                ? 'Acima do tempo previsto: informe o motivo.'
                : 'Para apontar mesmo assim, informe o motivo.'}
          </p>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-rose-100">
          {error}
        </p>
      ) : null}

      {confirmLowPct ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5">
          <p className="text-lg font-bold text-amber-100">Concluir mesmo assim?</p>
          <p className="text-amber-50/90">
            Você vai concluir a atividade, mas marcou só {pct}% pronto. Depois de concluída, ela sai
            da sua lista.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setConfirmLowPct(false)}
              className="sgp-cta-secondary min-h-14"
            >
              Voltar
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void submit(true, true)}
              className="min-h-14 rounded-xl bg-emerald-600 font-bold text-white disabled:opacity-50"
            >
              Sim, concluir
            </button>
          </div>
        </div>
      ) : ready ? (
        <div className="flex flex-col gap-3">
          {suggestComplete ? (
            <p className="text-center font-semibold text-emerald-300">
              Terminou? Use “Salvar e concluir atividade”.
            </p>
          ) : null}
          <div className={`grid gap-3 ${activity.canCompleteStep ? 'sm:grid-cols-2' : ''}`}>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void submit(false)}
              className={`min-h-16 rounded-2xl text-lg font-bold disabled:opacity-50 ${
                suggestComplete
                  ? 'border border-white/15 bg-white/[0.06] text-slate-100'
                  : 'bg-sgp-gold text-sgp-void'
              }`}
            >
              {submitting ? 'Salvando…' : 'Salvar apontamento'}
            </button>
            {activity.canCompleteStep ? (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void submit(true)}
                className={`min-h-16 rounded-2xl text-lg font-bold disabled:opacity-50 ${
                  suggestComplete
                    ? 'bg-emerald-600 text-white ring-4 ring-emerald-400/40'
                    : 'border-2 border-emerald-500 bg-emerald-500/10 text-emerald-100'
                }`}
              >
                ✓ Salvar e concluir atividade
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <p className="rounded-2xl border border-white/10 px-4 py-5 text-center text-lg font-semibold text-slate-400">
          {minutes > 0 && pct != null && needsJustification
            ? 'Escolha o motivo para liberar o apontamento'
            : 'Escolha o tempo e quanto ficou pronto'}
        </p>
      )}
    </div>
  )
}
