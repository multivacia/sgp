import { useState } from 'react'
import type { PendingReport } from '../../services/production-pending/productionPendingApiService'

type Props = {
  people: PendingReport['people']
  selected: string[] | null
  onChange: (selected: string[] | null) => void
}
const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

export function PendingPeopleChecklist({ people, selected, onChange }: Props) {
  const [search, setSearch] = useState('')
  const ids = new Set(selected ?? people.map(p => p.key))
  const count = people.filter(p => ids.has(p.key)).length
  const visible = people.filter(p => normalize(p.name).includes(normalize(search)))
  function toggle(id: string, checked: boolean) {
    const next = new Set(ids)
    if (checked) next.add(id)
    else next.delete(id)
    onChange(people.map(p => p.key).filter(key => next.has(key)))
  }
  return (
    <fieldset className="sgp-panel !p-3 space-y-3 min-w-0">
      <legend className="px-1 text-sm font-medium text-slate-300">Colaboradores / distribuição</legend>
      <div className="flex flex-wrap items-center gap-2">
        <input type="search" className="sgp-input-app min-h-10 w-full sm:max-w-xs px-3 py-2 text-sm"
          aria-label="Buscar colaborador" placeholder="Buscar colaborador pelo nome…" value={search} onChange={e => setSearch(e.target.value)} />
        <button type="button" className="sgp-cta-secondary !px-3 !py-2 disabled:opacity-40" disabled={count === people.length} onClick={() => onChange(null)}>Selecionar todos</button>
        <button type="button" className="sgp-cta-secondary !px-3 !py-2 disabled:opacity-40" disabled={count === 0} onClick={() => onChange([])}>Desmarcar todos</button>
        <span aria-live="polite" className="text-xs text-slate-400">{count} de {people.length} selecionados</span>
      </div>
      <div className="grid max-h-64 grid-cols-1 gap-1 overflow-y-auto rounded-lg border border-[color:var(--semantic-border-glass)] p-2 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map(p => (
          <label key={p.key} className="sgp-table-row-hover flex min-w-0 cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm text-slate-300">
            <input type="checkbox" checked={ids.has(p.key)} onChange={e => toggle(p.key, e.target.checked)}
              className="h-4 w-4 shrink-0 accent-[var(--gold,#c9a227)]" />
            <span className="min-w-0 break-words">{p.name}</span>
            {p.count === 0 && <span className="ml-auto shrink-0 text-xs text-slate-400">Sem pendências</span>}
          </label>
        ))}
        {visible.length === 0 && <p className="px-2 py-2 text-sm text-slate-400">Nenhum colaborador encontrado.</p>}
      </div>
      {search.trim() && <p className="text-xs text-slate-400">A busca limita apenas os nomes exibidos na lista; os botões de selecionar e desmarcar todos atuam na lista completa.</p>}
    </fieldset>
  )
}
