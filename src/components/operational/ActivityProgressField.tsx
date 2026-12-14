/** Seleção explícita: vazio não equivale a 0%. O valor anterior é somente referência. */
export function parseActivityProgress(value: string): number | null {
  if (value.trim() === '') return null
  const pct = Number(value)
  return Number.isInteger(pct) && pct >= 0 && pct <= 100 ? pct : null
}

type Props = {
  id: string
  value: string
  onChange: (value: string) => void
  lastPct?: number | null
  disabled?: boolean
}

export function ActivityProgressField({ id, value, onChange, lastPct, disabled }: Props) {
  const known = typeof lastPct === 'number' && Number.isInteger(lastPct) && lastPct >= 0 && lastPct <= 100
  const options = Array.from({ length: 21 }, (_, i) => i * 5)
  if (known && !options.includes(lastPct!)) {
    options.push(lastPct!)
    options.sort((a, b) => a - b)
  }
  return (
    <div className="mt-4">
      <label htmlFor={id} className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
        Evolução acumulada da atividade (%)
      </label>
      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        <select id={id} value={value} onChange={(e) => onChange(e.target.value)}
          disabled={disabled} required
          className="sgp-input-app min-w-[10rem] rounded-xl px-3 py-2 text-sm text-slate-200">
          <option value="">Selecione o percentual</option>
          {options.map((pct) => <option key={pct} value={String(pct)}>{pct}%</option>)}
        </select>
        {known && (
          <button type="button" disabled={disabled} onClick={() => onChange(String(lastPct))}
            className="sgp-cta-secondary !px-3 !py-2 text-xs">
            Manter {lastPct}%
          </button>
        )}
      </div>
      <p className="mt-1 text-xs text-slate-500">
        {known ? `Último percentual registrado: ${lastPct}%.` : 'Nenhum percentual anterior disponível.'}
        {' '}Informe o avanço acumulado na data do trabalho, independentemente das horas gastas ou da conclusão.
      </p>
    </div>
  )
}
