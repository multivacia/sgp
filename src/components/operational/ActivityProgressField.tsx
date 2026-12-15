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

export function describeActivityProgress(pct: number): string {
  if (pct === 0) return 'Ainda não avançou'
  if (pct < 25) return 'Só começou'
  if (pct < 50) return 'Já fez uma parte'
  if (pct === 50) return 'Está na metade'
  if (pct < 75) return 'Passou da metade'
  if (pct < 100) return 'Falta pouco'
  return 'Trabalho todo feito'
}

export function ActivityProgressField({ id, value, onChange, lastPct, disabled }: Props) {
  const previous = typeof lastPct === 'number' && Number.isInteger(lastPct) && lastPct >= 0 && lastPct <= 100
    ? lastPct : null
  const selected = parseActivityProgress(value)
  // A posição inicial é uma referência, não um percentual confirmado.
  const displayed = selected ?? previous ?? 0
  // Preserva percentuais anteriores que não sejam múltiplos de cinco.
  const step = (previous !== null && previous % 5 !== 0) || displayed % 5 !== 0 ? 1 : 5
  return (
    <div className="mt-4 rounded-xl border border-slate-500/30 p-3">
      <label htmlFor={id} className="block text-sm font-semibold">
        Quanto do trabalho já está feito?
      </label>
      <p className="mt-1 text-xs text-slate-500">
        Arraste a barra para mostrar como a atividade está agora.
      </p>
      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="text-sm font-semibold" aria-live="polite">{describeActivityProgress(displayed)}</span>
        <span className="text-xs font-medium tabular-nums text-slate-500">{displayed}%</span>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        step={step}
        value={displayed}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        aria-valuetext={describeActivityProgress(displayed) + ' — ' + displayed + '%'}
        aria-describedby={id + '-hint'}
        className="mt-2 h-9 w-full cursor-pointer disabled:cursor-not-allowed"
        style={{ accentColor: 'var(--color-sgp-gold, #c9a227)' }}
      />
      <div className="flex justify-between gap-2 text-[11px] text-slate-500" aria-hidden="true">
        <span>Começo</span>
        <span>Metade</span>
        <span>Todo feito</span>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {selected === null ? (
          <button type="button" disabled={disabled} onClick={() => onChange(String(displayed))}
            className="sgp-cta-secondary !px-3 !py-2 text-xs">
            {previous === null ? 'Confirmar este avanço' : 'Manter como estava'}
          </button>
        ) : (
          <span role="status" className="text-xs font-semibold">Avanço informado</span>
        )}
        {previous !== null && (
          <span className="text-xs text-slate-500">Último registro: {describeActivityProgress(previous)} ({previous}%).</span>
        )}
      </div>
      <p id={id + '-hint'} className="mt-2 text-xs text-slate-500">
        {selected === null ? 'Confirme a posição ou mova a barra antes de salvar. ' : ''}
        Considere todo o trabalho já feito na atividade, não só o de hoje. Finalizar é uma decisão separada.
      </p>
    </div>
  )
}
