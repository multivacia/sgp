import { describe, expect, it } from 'vitest'
import { parseConveyorPlannedDeadline, validateConveyorPlannedDates } from '../modules/conveyors/conveyorPlannedDates.js'
describe('prazo obrigatório de esteiras', () => {
  it.each([undefined, '', '15 dias', '2026-12-15', 'Início previsto: 2026-12-07', 'Fim previsto: 2026-12-15', 'Início previsto: 2026-02-30 · Fim previsto: 2026-03-01', 'Início previsto: 2026-12-16 · Fim previsto: 2026-12-15', 'Início previsto: 2026-12-07 lixo · Fim previsto: 2026-12-15'])('rejeita %s', raw => {
    expect(parseConveyorPlannedDeadline(raw).error).not.toBeNull()
  })
  it('aceita e normaliza datas civis válidas inclusive no mesmo dia', () => {
    expect(parseConveyorPlannedDeadline('Início previsto: 15/12/2026 · Fim previsto: 2026-12-15T23:59:59')).toEqual({ error:null,start:'2026-12-15',end:'2026-12-15' })
    expect(validateConveyorPlannedDates(null, '2026-12-15')).not.toBeNull()
  })
})
