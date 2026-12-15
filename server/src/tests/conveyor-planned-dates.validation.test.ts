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


describe('mensagens de prazo na ordem dos campos', () => {
  it('prioriza início, depois fim e por último a ordem do intervalo', () => {
    expect(validateConveyorPlannedDates(null,null)).toBe('Informe a data de início previsto da esteira.')
    expect(validateConveyorPlannedDates('2026-02-30',null)).toBe('Informe uma data de início previsto válida.')
    expect(validateConveyorPlannedDates('2026-12-14',null)).toBe('Informe a data de fim previsto da esteira.')
    expect(validateConveyorPlannedDates('2026-12-14','2026-02-30')).toBe('Informe uma data de fim previsto válida.')
    expect(validateConveyorPlannedDates('2026-12-14','2026-12-13')).toBe('O início previsto não pode ser posterior ao fim previsto.')
  })
})
