import { useEffect, useState, type FormEvent } from 'react'
import { PageCanvas } from '../../components/ui/PageCanvas'
import { useAuth } from '../../lib/use-auth'
import { useColorTheme } from '../../lib/theme/useColorTheme'
import { formatIsoDateBr, operationalTodayIso } from '../../domain/operational/workDate'
import { formatHumanMinutes } from '../../lib/formatters'
import { patchConveyorStepTimeEntry } from '../../services/conveyors/conveyorStepAssignmentsApiService'
import {
  deleteManagedTimeEntry,
  listManagedTimeEntries,
  listManagedTimeEntryCollaborators,
  patchManagedExtraTimeEntry,
  type ManagedActivityAction,
  type ManagedTimeEntry,
  type ManagedTimeEntryQuery,
} from '../../services/manager-time-entries/managerTimeEntriesApiService'

const fieldClass = 'sgp-input-app mt-1 min-h-10 w-full min-w-0 px-3 py-2 text-sm disabled:opacity-50'
const buttonClass = 'sgp-cta-secondary !px-3 !py-2 disabled:opacity-40'
const primaryClass = 'sgp-cta-primary disabled:opacity-40'
const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Não foi possível concluir a operação.'

type EditState = {
  row: ManagedTimeEntry
  field: 'minutes' | 'executedQuantity'
  value: string
  reason: string
}

export function GestaoApontamentosPage() {
  const { themeId } = useColorTheme()
  const { can } = useAuth()
  const canEdit = can('time_entries.edit_any')
  const canDelete = can('time_entries.delete_any')
  const canReopen = can('conveyors.create')
  // O calendário nativo precisa acompanhar o tema da aplicação, não o do SO.
  const dateColorScheme = themeId === 'light-executive' ? 'light' : 'dark'
  const [collaborators, setCollaborators] = useState<{ id: string; fullName: string }[]>([])
  const [collaboratorError, setCollaboratorError] = useState('')
  const [loadingCollaborators, setLoadingCollaborators] = useState(true)
  const [draft, setDraft] = useState<ManagedTimeEntryQuery>(() => {
    const today = operationalTodayIso()
    return { collaboratorId: '', os: '', from: today.slice(0, 7) + '-01', to: today }
  })
  const [query, setQuery] = useState<ManagedTimeEntryQuery | null>(null)
  const [offset, setOffset] = useState(0)
  const [revision, setRevision] = useState(0)
  const [rows, setRows] = useState<ManagedTimeEntry[]>([])
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [edit, setEdit] = useState<EditState | null>(null)
  const [removal, setRemoval] = useState<{ row: ManagedTimeEntry; reason: string; activityAction?: ManagedActivityAction } | null>(null)
  const [saving, setSaving] = useState(false)
  const [editError, setEditError] = useState('')

  useEffect(() => {
    let active = true
    void listManagedTimeEntryCollaborators()
      .then(result => { if (active) setCollaborators(result) })
      .catch(error => { if (active) setCollaboratorError(errorMessage(error)) })
      .finally(() => { if (active) setLoadingCollaborators(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!query) return
    let active = true
    void listManagedTimeEntries(query, offset)
      .then(result => {
        if (!active) return
        setRows(result.items)
        setHasMore(result.hasMore)
      })
      .catch(error => { if (active) setError(errorMessage(error)) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [query, offset, revision])

  function prepareLoad() {
    setLoading(true)
    setRows([])
    setHasMore(false)
    setError('')
    setEdit(null)
    setRemoval(null)
    setEditError('')
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft.collaboratorId || !draft.from || !draft.to || draft.from > draft.to) return
    prepareLoad()
    setNotice('')
    setOffset(0)
    setQuery({ ...draft, os: draft.os.trim() })
  }

  function changePage(nextOffset: number) {
    prepareLoad()
    setNotice('')
    setOffset(nextOffset)
  }

  function openEdit(row: ManagedTimeEntry) {
    setNotice('')
    setEditError('')
    setEdit({ row, field: 'minutes', value: String(row.minutes), reason: '' })
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canEdit || !edit || saving || !edit.reason.trim()) return
    const raw = edit.value.trim()
    const quantity = raw === '' && edit.field === 'executedQuantity' ? null : Number(raw)
    if ((raw === '' && edit.field === 'minutes') ||
        (quantity !== null && (!Number.isInteger(quantity) || quantity > 2147483647 || quantity < (edit.field === 'minutes' ? 1 : 0)))) {
      setEditError('Informe um valor inteiro válido.')
      return
    }
    setSaving(true)
    setEditError('')
    try {
      const base = { expectedUpdatedAt: edit.row.updatedAt, reason: edit.reason.trim() }
      if (edit.row.kind === 'EXTRA') {
        if (quantity === null || edit.field !== 'minutes') return
        await patchManagedExtraTimeEntry(edit.row.id, { ...base, minutes: quantity })
      } else {
        if (!edit.row.conveyorId || !edit.row.stepNodeId) throw new Error('Apontamento sem vínculo com a atividade.')
        await patchConveyorStepTimeEntry(edit.row.conveyorId, edit.row.stepNodeId, edit.row.id,
          edit.field === 'minutes'
            ? { ...base, minutes: quantity! }
            : { ...base, executedQuantity: quantity },
        )
      }
      prepareLoad()
      setNotice('Correção registrada com sucesso.')
      setRevision(value => value + 1)
    } catch (error) {
      setEditError(errorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  function openRemoval(row: ManagedTimeEntry) {
    if (!canDelete) return
    setNotice('')
    setEditError('')
    setRemoval({ row, reason: '' })
  }

  async function remove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canDelete || !removal || saving || !removal.reason.trim()) return
    if (removal.row.activityStatus === 'COMPLETED' && !removal.activityAction) return
    if (removal.activityAction === 'REOPEN' && (!canReopen || ['FINALIZADA', 'CANCELADA'].includes(removal.row.conveyorStatus ?? ''))) return
    setSaving(true)
    setEditError('')
    try {
      const result = await deleteManagedTimeEntry(removal.row, removal.reason, removal.activityAction)
      if (rows.length === 1 && offset > 0) setOffset(Math.max(0, offset - 100))
      prepareLoad()
      setNotice(result.activityReopened ? 'Apontamento removido e atividade reaberta com sucesso.' : 'Apontamento removido com sucesso.')
      setRevision(value => value + 1)
    } catch (error) {
      setEditError(errorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <PageCanvas>
      <header className="sgp-header-card">
        <h1 className="sgp-page-title">Gestão de Apontamentos</h1>
        <p className="sgp-page-lead">Consulte e gerencie lançamentos por colaborador, OS e período.</p>
      </header>
      <form onSubmit={search} className="sgp-panel !p-4 md:!p-5">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <label className="text-sm font-medium text-slate-300">
            Colaborador
            <select required value={draft.collaboratorId} className={fieldClass} disabled={loadingCollaborators || saving}
              onChange={event => setDraft(value => ({ ...value, collaboratorId: event.target.value }))}>
              <option value="">{loadingCollaborators ? 'Carregando…' : 'Selecione o colaborador'}</option>
              {collaborators.map(c => <option key={c.id} value={c.id}>{c.fullName}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-300">
            OS (opcional)
            <input value={draft.os} className={fieldClass} placeholder="Código ou nome da OS" maxLength={200} disabled={saving}
              onChange={event => setDraft(value => ({ ...value, os: event.target.value }))} />
          </label>
          <label className="text-sm font-medium text-slate-300">
            Data inicial
            <input type="date" style={{ colorScheme: dateColorScheme }} required value={draft.from} max={draft.to || undefined} className={fieldClass} disabled={saving}
              onChange={event => setDraft(value => ({ ...value, from: event.target.value }))} />
          </label>
          <label className="text-sm font-medium text-slate-300">
            Data final
            <input type="date" style={{ colorScheme: dateColorScheme }} required value={draft.to} min={draft.from || undefined} className={fieldClass} disabled={saving}
              onChange={event => setDraft(value => ({ ...value, to: event.target.value }))} />
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="submit" className={primaryClass} disabled={!draft.collaboratorId || !draft.from || !draft.to || draft.from > draft.to || loading || saving || !!edit || !!removal}>Pesquisar</button>
          <span className="text-xs text-slate-400">Deixe a OS vazia para incluir os registros extraesteira.</span>
        </div>
        {collaboratorError && <p role="alert" className="mt-3 text-sm text-red-300">{collaboratorError}</p>}
      </form>
      {notice && <p role="status" className="text-sm text-emerald-300">{notice}</p>}
      {error && <p role="alert" className="text-sm text-red-300">{error} <button type="button" className={buttonClass} onClick={() => { prepareLoad(); setRevision(value => value + 1) }}>Tentar novamente</button></p>}
      {loading && <p role="status" className="text-sm text-slate-400">Consultando apontamentos…</p>}
      {!query && <p className="text-sm text-slate-400">Selecione um colaborador e o período para pesquisar.</p>}
      {query && !loading && !error && (
        <section aria-label="Resultado da pesquisa" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-slate-100">{collaborators.find(c => c.id === query.collaboratorId)?.fullName || 'Colaborador'} · {formatIsoDateBr(query.from)} a {formatIsoDateBr(query.to)}</h2>
            <span className="text-xs text-slate-400">{rows.length ? (offset + 1) + '–' + (offset + rows.length) + ' registros' : 'Nenhum registro'}</span>
          </div>
          <div className="sgp-table-shell">
            <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm text-slate-300">
              <thead>
                <tr className="border-b border-[color:var(--semantic-border-glass)] text-white shadow-inner" style={{ background: 'var(--sgp-gradient-header)' }}>{['Data', 'Tipo', 'OS', 'Atividade', 'Tempo', 'Quantidade', 'Observações', 'Ação'].map(label => <th key={label} scope="col" className="whitespace-nowrap px-3 py-3 font-heading text-[11px] font-bold uppercase tracking-[0.12em]">{label}</th>)}</tr>
              </thead>
              <tbody>
                {rows.map(row => (
                  <tr key={row.kind + row.id} className="sgp-table-row-hover border-t border-[color:var(--semantic-border-glass)]">
                    <td className="whitespace-nowrap px-3 py-3">{formatIsoDateBr(row.workDate)}</td>
                    <td className="px-3 py-3">{row.kind === 'EXTRA' ? 'Extraesteira' : 'Esteira'}{row.origin === 'PRODUCTION' && <span className="block text-xs text-slate-400">Modo Fábrica</span>}</td>
                    <td className="px-3 py-3">{row.conveyorId ? <>{row.osCode || '—'}<span className="block text-xs text-slate-400">{row.conveyorName}</span></> : '—'}</td>
                    <td className="px-3 py-3">{row.activity}</td>
                    <td className="whitespace-nowrap px-3 py-3">{formatHumanMinutes(row.minutes)}</td>
                    <td className="px-3 py-3">{row.executedQuantity ?? '—'}</td>
                    <td className="max-w-xs whitespace-pre-wrap break-words px-3 py-3">{row.notes || '—'}</td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-2">
                        {canEdit && <button type="button" className={buttonClass} disabled={saving || !!edit || !!removal} onClick={() => openEdit(row)}>Corrigir</button>}
                        {canDelete && <button type="button" className="rounded-xl border border-[color:var(--semantic-ops-danger-border)] bg-[var(--semantic-ops-danger-bg)] px-3 py-2 text-sm font-semibold text-[color:var(--semantic-ops-danger-text)] hover:brightness-110 disabled:opacity-40" disabled={saving || !!edit || !!removal} onClick={() => openRemoval(row)}>Remover</button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
            {!rows.length && <p className="p-4 text-sm text-slate-400">Nenhum apontamento encontrado para esses filtros.</p>}
          </div>
          <div className="flex gap-2">
            <button type="button" className={buttonClass} disabled={offset === 0 || saving || !!edit || !!removal} onClick={() => changePage(Math.max(0, offset - 100))}>Anterior</button>
            <button type="button" className={buttonClass} disabled={!hasMore || saving || !!edit || !!removal} onClick={() => changePage(offset + 100)}>Próxima</button>
          </div>
        </section>
      )}
      {edit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]">
          <form role="dialog" aria-modal="true" aria-labelledby="manager-edit-title" onSubmit={save} className="sgp-panel max-h-[90dvh] w-full max-w-lg space-y-4 overflow-y-auto !p-5 shadow-xl">
            <h2 id="manager-edit-title" className="text-lg font-semibold text-slate-100">Corrigir apontamento</h2>
            <p className="text-sm text-slate-300">{edit.row.activity} · {formatIsoDateBr(edit.row.workDate)} · {formatHumanMinutes(edit.row.minutes)}</p>
            <label className="block text-sm text-slate-300">
              Campo a corrigir
              <select value={edit.field} className={fieldClass} disabled={saving || edit.row.kind === 'EXTRA'}
                onChange={event => {
                  const field = event.target.value as EditState['field']
                  setEdit(value => value && ({ ...value, field, value: field === 'minutes' ? String(value.row.minutes) : String(value.row.executedQuantity ?? '') }))
                }}>
                <option value="minutes">Tempo (minutos)</option>
                {edit.row.kind === 'CONVEYOR' && <option value="executedQuantity">Quantidade executada</option>}
              </select>
            </label>
            <label className="block text-sm text-slate-300">
              Novo valor {edit.field === 'executedQuantity' && '(vazio para limpar)'}
              <input type="number" step="1" min={edit.field === 'minutes' ? 1 : 0} max={2147483647} required={edit.field === 'minutes'}
                autoFocus disabled={saving} value={edit.value} className={fieldClass}
                onChange={event => setEdit(value => value && ({ ...value, value: event.target.value }))} />
            </label>
            <label className="block text-sm text-slate-300">
              Motivo da correção
              <textarea required maxLength={4000} disabled={saving} value={edit.reason} className={fieldClass} rows={3}
                onChange={event => setEdit(value => value && ({ ...value, reason: event.target.value }))} />
            </label>
            {editError && <p role="alert" className="text-sm text-red-300">{editError}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className={buttonClass} disabled={saving} onClick={() => { prepareLoad(); setRevision(value => value + 1) }}>Cancelar / atualizar</button>
              <button type="submit" className={primaryClass} disabled={saving || !edit.reason.trim()}>{saving ? 'Salvando…' : 'Salvar correção'}</button>
            </div>
          </form>
        </div>
      )}
      {removal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]">
          <form role="dialog" aria-modal="true" aria-labelledby="manager-remove-title" onSubmit={remove} className="sgp-panel max-h-[90dvh] w-full max-w-lg space-y-4 overflow-y-auto !p-5 shadow-xl">
            <h2 id="manager-remove-title" className="text-lg font-semibold text-slate-100">Remover apontamento</h2>
            <p className="text-sm text-slate-300">{collaborators.find(c => c.id === query?.collaboratorId)?.fullName || 'Colaborador'} · {formatIsoDateBr(removal.row.workDate)}</p>
            <p className="text-sm text-slate-300">{removal.row.osCode || (removal.row.kind === 'EXTRA' ? 'Extraesteira' : removal.row.conveyorName)} · {removal.row.activity} · {formatHumanMinutes(removal.row.minutes)}</p>
            <p className="rounded-lg border border-[color:var(--semantic-ops-danger-border)] bg-[var(--semantic-ops-danger-bg)] p-3 text-sm text-[color:var(--semantic-ops-danger-text)]">O lançamento deixará de compor os totais de horas. A remoção e a justificativa serão registradas na trilha de auditoria.</p>
            {removal.row.activityStatus === 'COMPLETED' && (
              <fieldset className="space-y-3 rounded-xl border border-[color:var(--semantic-border-glass-strong)] p-3">
                <legend className="px-1 text-sm font-semibold text-slate-100">Esta atividade encontra-se concluída</legend>
                <p className="text-sm text-slate-400">Escolha o que deve acontecer com a atividade após a remoção.</p>
                <label className="flex items-start gap-2 text-sm text-slate-300">
                  <input type="radio" name="remove-activity-action" required checked={removal.activityAction === 'KEEP_COMPLETED'} disabled={saving}
                    onChange={() => setRemoval(value => value && ({ ...value, activityAction: 'KEEP_COMPLETED' }))} />
                  Remover somente o apontamento e manter a atividade concluída
                </label>
                <label className="flex items-start gap-2 text-sm text-slate-300">
                  <input type="radio" name="remove-activity-action" checked={removal.activityAction === 'REOPEN'}
                    disabled={saving || !canReopen || ['FINALIZADA', 'CANCELADA'].includes(removal.row.conveyorStatus ?? '')}
                    onChange={() => setRemoval(value => value && ({ ...value, activityAction: 'REOPEN' }))} />
                  Remover o apontamento e reabrir a atividade
                </label>
                {!canReopen && <p className="text-xs text-slate-400">Seu perfil não possui permissão para reabrir atividades.</p>}
                {['FINALIZADA', 'CANCELADA'].includes(removal.row.conveyorStatus ?? '') && <p className="text-xs text-slate-400">A esteira está encerrada. É possível remover somente o apontamento.</p>}
              </fieldset>
            )}
            <label className="block text-sm text-slate-300">
              Justificativa da remoção (obrigatória)
              <textarea autoFocus required maxLength={4000} disabled={saving} value={removal.reason} className={fieldClass} rows={4}
                onChange={event => setRemoval(value => value && ({ ...value, reason: event.target.value }))} />
            </label>
            {editError && <p role="alert" className="text-sm text-red-300">{editError}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className={buttonClass} disabled={saving} onClick={() => { prepareLoad(); setRevision(value => value + 1) }}>Cancelar / atualizar</button>
              <button type="submit" className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-40" disabled={saving || !removal.reason.trim() || (removal.row.activityStatus === 'COMPLETED' && !removal.activityAction)}>{saving ? 'Removendo…' : 'Confirmar remoção'}</button>
            </div>
          </form>
        </div>
      )}
    </PageCanvas>
  )
}
