import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  SgpContextActionsMenu,
  type SgpContextActionsMenuItemDef,
} from '../../../components/shell/SgpContextActionsMenu'
import type { SgpToastVariant } from '../../../components/ui/SgpToast'
import {
  formatOperationalHolidayDate,
  isOperationalHolidayOnWeekend,
  OPERATIONAL_HOLIDAY_KIND_LABEL,
  type OperationalHoliday,
  type OperationalHolidayInput,
  type OperationalHolidayKind,
  type OperationalHolidayStatusFilter,
} from '../../../domain/operational/operationalHolidays'
import {
  createOperationalHoliday,
  listOperationalHolidays,
  setOperationalHolidayActive,
  updateOperationalHoliday,
} from '../../../services/operational-settings/operationalHolidaysApiService'

type Props = {
  onError: (err: unknown, action: string) => void
  onToast: (message: string, variant?: SgpToastVariant) => void
}

const KINDS = Object.keys(OPERATIONAL_HOLIDAY_KIND_LABEL) as OperationalHolidayKind[]
const inputClass =
  'sgp-input-app mt-1.5 w-full rounded-lg border border-white/10 bg-sgp-void/80 px-3 py-2.5 text-sm text-slate-200'
const thClass = 'px-4 py-4 font-heading text-[11px] font-bold uppercase tracking-[0.12em]'

export function OperationalHolidaysTab({ onError, onToast }: Props) {
  const currentYear = new Date().getFullYear()
  const [year, setYear] = useState(currentYear)
  const [status, setStatus] = useState<OperationalHolidayStatusFilter>('all')
  const [items, setItems] = useState<OperationalHoliday[]>([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState<
    { mode: 'create' } | { mode: 'edit'; row: OperationalHoliday } | null
  >(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setItems(await listOperationalHolidays({ year, status }))
    } catch (err) {
      onError(err, 'operational_settings_holidays_load')
    } finally {
      setLoading(false)
    }
  }, [onError, year, status])

  useEffect(() => {
    void load()
  }, [load])

  const years = useMemo(
    () => [currentYear - 1, currentYear, currentYear + 1, currentYear + 2],
    [currentYear],
  )

  return (
    <section className="mt-6">
      <div className="sgp-panel sgp-panel-hover">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="font-heading text-lg font-bold text-slate-100">Feriados</h2>
              <p className="mt-1 text-sm text-slate-400">
                Dias úteis da fábrica: segunda a sexta, exceto os feriados ativos desta lista.
                Usados na geração do plano da esteira. Pontos facultativos vêm inativos: ative os
                dias em que a fábrica não trabalha.
              </p>
            </div>
            <button
              type="button"
              className="sgp-cta-primary !px-4 !py-2 text-sm"
              onClick={() => setModal({ mode: 'create' })}
            >
              Novo feriado
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-[180px_220px]">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Ano
              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className={inputClass}
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Status
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as OperationalHolidayStatusFilter)}
                className={inputClass}
              >
                <option value="all">Todos</option>
                <option value="active">Ativos</option>
                <option value="inactive">Inativos</option>
              </select>
            </label>
          </div>
        </div>
      </div>

      <div className="mt-4 sgp-table-shell">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr
                className="border-b border-white/[0.08] text-white shadow-inner"
                style={{ background: 'var(--sgp-gradient-header)' }}
              >
                <th className={thClass}>Data</th>
                <th className={thClass}>Feriado</th>
                <th className={thClass}>Tipo</th>
                <th className={thClass}>Ativo</th>
                <th className={`w-36 text-right ${thClass}`}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Carregando…
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Nenhum feriado cadastrado para {year}
                    {status !== 'all' ? ' neste status' : ''}.
                  </td>
                </tr>
              ) : (
                items.map((row) => {
                  const menuItems: SgpContextActionsMenuItemDef[] = [
                    { label: 'Editar', onClick: () => setModal({ mode: 'edit', row }) },
                    {
                      label: row.isActive ? 'Desativar' : 'Ativar',
                      onClick: () => {
                        void (async () => {
                          try {
                            await setOperationalHolidayActive(row.id, !row.isActive)
                            onToast(row.isActive ? 'Feriado desativado.' : 'Feriado ativado.')
                            await load()
                          } catch (err) {
                            onError(err, 'operational_settings_holidays_toggle')
                          }
                        })()
                      },
                    },
                  ]
                  return (
                    <tr key={row.id} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
                      <td className="px-4 py-3 font-medium tabular-nums text-slate-200">
                        {formatOperationalHolidayDate(row.holidayDate)}
                        {isOperationalHolidayOnWeekend(row.holidayDate) ? (
                          <p className="mt-0.5 text-xs text-slate-500">Cai no fim de semana</p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-100">{row.description}</td>
                      <td className="px-4 py-3 text-slate-300">
                        {OPERATIONAL_HOLIDAY_KIND_LABEL[row.kind]}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            row.isActive
                              ? 'bg-emerald-400/15 text-emerald-200'
                              : 'bg-slate-500/20 text-slate-300'
                          }`}
                        >
                          {row.isActive ? 'Sim' : 'Não'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end">
                          <SgpContextActionsMenu
                            menuKey={`operational-holiday-${row.id}`}
                            items={menuItems}
                          />
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modal ? (
        <OperationalHolidayFormModal
          mode={modal.mode}
          initial={modal.mode === 'edit' ? modal.row : undefined}
          defaultYear={year}
          onClose={() => setModal(null)}
          onSave={async (payload) => {
            try {
              if (modal.mode === 'create') {
                await createOperationalHoliday(payload)
                onToast('Feriado criado.')
              } else {
                await updateOperationalHoliday(modal.row.id, payload)
                onToast('Feriado atualizado.')
              }
              setModal(null)
              const savedYear = Number(payload.holidayDate.slice(0, 4))
              if (savedYear !== year) setYear(savedYear)
              else await load()
            } catch (err) {
              onError(err, 'operational_settings_holidays_save')
            }
          }}
        />
      ) : null}
    </section>
  )
}

function OperationalHolidayFormModal({
  mode,
  initial,
  defaultYear,
  onClose,
  onSave,
}: {
  mode: 'create' | 'edit'
  initial?: OperationalHoliday
  defaultYear: number
  onClose: () => void
  onSave: (payload: OperationalHolidayInput) => void | Promise<void>
}) {
  const [holidayDate, setHolidayDate] = useState(initial?.holidayDate ?? `${defaultYear}-01-01`)
  const [description, setDescription] = useState(initial?.description ?? '')
  const [kind, setKind] = useState<OperationalHolidayKind>(initial?.kind ?? 'MUNICIPAL')
  const [isActive, setIsActive] = useState(initial?.isActive ?? true)
  const [err, setErr] = useState<string | null>(null)

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-sgp-navy/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal
      aria-labelledby="operational-holiday-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-white/[0.1] bg-gradient-to-b from-sgp-navy to-sgp-void p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="operational-holiday-modal-title" className="font-heading text-lg font-bold text-slate-100">
          {mode === 'create' ? 'Novo feriado' : 'Editar feriado'}
        </h2>
        <label className="mt-4 block text-xs font-semibold uppercase tracking-wider text-slate-500">
          Data <span className="text-rose-300/90">*</span>
          <input
            type="date"
            value={holidayDate}
            onChange={(e) => {
              setHolidayDate(e.target.value)
              setErr(null)
            }}
            className={inputClass}
          />
        </label>
        <label className="mt-3 block text-xs font-semibold uppercase tracking-wider text-slate-500">
          Descrição <span className="text-rose-300/90">*</span>
          <input
            value={description}
            maxLength={120}
            onChange={(e) => {
              setDescription(e.target.value)
              setErr(null)
            }}
            className={inputClass}
          />
        </label>
        <label className="mt-3 block text-xs font-semibold uppercase tracking-wider text-slate-500">
          Tipo
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as OperationalHolidayKind)}
            className={inputClass}
          >
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {OPERATIONAL_HOLIDAY_KIND_LABEL[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="mt-4 inline-flex cursor-pointer items-center gap-2 text-sm text-slate-300">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="rounded border-white/20 bg-sgp-void"
          />
          Ativo (a fábrica não trabalha neste dia)
        </label>
        {err ? <p className="mt-2 text-sm text-rose-200/90">{err}</p> : null}
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/12 px-4 py-2 text-sm font-bold text-slate-300"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => {
              if (!/^\d{4}-\d{2}-\d{2}$/.test(holidayDate)) {
                setErr('Informe a data.')
                return
              }
              if (!description.trim()) {
                setErr('Informe a descrição.')
                return
              }
              void onSave({ holidayDate, description: description.trim(), kind, isActive })
            }}
            className="sgp-cta-primary !px-4 !py-2 text-sm"
          >
            Salvar
          </button>
        </div>
      </div>
    </div>
  )
}
