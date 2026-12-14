import { describe, expect, it } from 'vitest'
import {
  backlogHasScopeAtivas,
  completedAtWithinPeriod,
  parseBacklogCompletedPeriod,
  parseBacklogPlannedDate,
  resolveBacklogPlannedPeriod,
  withBacklogPlannedDate,
  withBacklogCurrentMonth,
  clearBacklogFilters,
  backlogReturnPath,
  listConveyorsQueryFromBacklogUrl,
  normalizeBacklogSearchParams,
  parseBacklogDaysWindow,
  parseBacklogSituationFilter,
  parseBacklogTab,
  preserveBacklogTab,
  withBacklogTab,
} from './backlogUrlParams'

function params(qs: string) {
  return new URLSearchParams(qs)
}

describe('parseBacklogDaysWindow', () => {
  it('usa days em detrimento de completedWithinDays quando ambos existem', () => {
    expect(parseBacklogDaysWindow(params('days=30&completedWithinDays=7'))).toBe(30)
    expect(parseBacklogDaysWindow(params('days=14&completedWithinDays=90'))).toBe(14)
  })

  it('aceita só completedWithinDays quando days está ausente', () => {
    expect(parseBacklogDaysWindow(params('completedWithinDays=21'))).toBe(21)
  })

  it('retorna 0 para valor fora do intervalo 1–365', () => {
    expect(parseBacklogDaysWindow(params('days=0'))).toBe(0)
    expect(parseBacklogDaysWindow(params('days=400'))).toBe(0)
    expect(parseBacklogDaysWindow(params('days=abc'))).toBe(0)
  })
})

describe('backlogHasScopeAtivas', () => {
  it('reconhece scope=ativas', () => {
    expect(backlogHasScopeAtivas(params('scope=ativas'))).toBe(true)
  })

  it('reconhece situacao=ativas legado', () => {
    expect(backlogHasScopeAtivas(params('situacao=ativas'))).toBe(true)
  })

  it('não confunde outras situações', () => {
    expect(backlogHasScopeAtivas(params('situacao=finalizadas'))).toBe(false)
  })
})

describe('normalizeBacklogSearchParams', () => {
  it('com scope=ativas remove situacao conflitante', () => {
    const n = normalizeBacklogSearchParams(
      params('scope=ativas&situacao=finalizadas'),
    )
    expect(n).not.toBeNull()
    expect(n!.get('scope')).toBe('ativas')
    expect(n!.has('situacao')).toBe(false)
  })

  it('com scope=ativas remove days e completedWithinDays (janela só faz sentido com concluídas)', () => {
    const n = normalizeBacklogSearchParams(
      params('scope=ativas&days=30&completedWithinDays=7'),
    )
    expect(n).not.toBeNull()
    expect(n!.get('scope')).toBe('ativas')
    expect(n!.has('days')).toBe(false)
    expect(n!.has('completedWithinDays')).toBe(false)
  })

  it('com situacao diferente de finalizadas remove days quando há janela', () => {
    const n = normalizeBacklogSearchParams(params('situacao=em_elaboracao&days=30'))
    expect(n).not.toBeNull()
    expect(n!.get('situacao')).toBe('em_elaboracao')
    expect(n!.has('days')).toBe(false)
  })

  it('não remove days com situacao=finalizadas e janela válida', () => {
    expect(normalizeBacklogSearchParams(params('situacao=finalizadas&days=30'))).toBeNull()
  })

  it('remove completedWithinDays quando days também existe (days vence)', () => {
    const n = normalizeBacklogSearchParams(
      params('situacao=finalizadas&days=30&completedWithinDays=60'),
    )
    expect(n).not.toBeNull()
    expect(n!.get('days')).toBe('30')
    expect(n!.has('completedWithinDays')).toBe(false)
  })

  it('retorna null quando já está normalizado', () => {
    expect(normalizeBacklogSearchParams(params('situacao=finalizadas&days=7'))).toBeNull()
    expect(normalizeBacklogSearchParams(params(''))).toBeNull()
  })

  it('remove q vazio e priority inválido', () => {
    const a = normalizeBacklogSearchParams(params('q=&priority=foo'))
    expect(a).not.toBeNull()
    expect(a!.has('q')).toBe(false)
    expect(a!.has('priority')).toBe(false)
  })

  it('remove responsible só com espaços', () => {
    const a = normalizeBacklogSearchParams(params('responsible=++'))
    expect(a).not.toBeNull()
    expect(a!.has('responsible')).toBe(false)
  })
})

describe('listConveyorsQueryFromBacklogUrl', () => {
  it('mapeia q, priority, responsible e operationalStatus só quando aplicável', () => {
    const sp = params('q=acme&priority=alta&responsible=João&situacao=em_elaboracao')
    const q = listConveyorsQueryFromBacklogUrl(sp, parseBacklogSituationFilter(sp))
    expect(q).toEqual({
      q: 'acme',
      priority: 'alta',
      responsible: 'João',
      operationalStatus: 'EM_ELABORACAO',
    })
  })

  it('não envia operationalStatus para em_atraso', () => {
    const sp = params('situacao=em_atraso')
    const situation = parseBacklogSituationFilter(sp)
    expect(listConveyorsQueryFromBacklogUrl(sp, situation)).toEqual({})
  })
})

describe('período de conclusão vindo do Dashboard (completedFrom/completedTo)', () => {
  it('parse: só aceita par válido e ordenado', () => {
    expect(
      parseBacklogCompletedPeriod(new URLSearchParams('completedFrom=2026-10-01&completedTo=2026-10-20')),
    ).toEqual({ startDate: '2026-10-01', endDate: '2026-10-20' })
    expect(parseBacklogCompletedPeriod(new URLSearchParams('completedFrom=2026-10-01'))).toBeNull()
    expect(
      parseBacklogCompletedPeriod(new URLSearchParams('completedFrom=2026-10-21&completedTo=2026-10-20')),
    ).toBeNull()
    expect(
      parseBacklogCompletedPeriod(new URLSearchParams('completedFrom=2026-02-30&completedTo=2026-03-01')),
    ).toBeNull()
  })

  it('normalização: período prevalece sobre days; removido fora de finalizadas ou inválido', () => {
    const withDays = normalizeBacklogSearchParams(
      new URLSearchParams('situacao=finalizadas&completedFrom=2026-10-01&completedTo=2026-10-20&days=30'),
    )
    expect(withDays?.get('days')).toBeNull()
    expect(withDays?.get('completedFrom')).toBe('2026-10-01')

    const otherSituation = normalizeBacklogSearchParams(
      new URLSearchParams('situacao=em_atraso&completedFrom=2026-10-01&completedTo=2026-10-20'),
    )
    expect(otherSituation?.has('completedFrom')).toBe(false)

    const invalid = normalizeBacklogSearchParams(
      new URLSearchParams('situacao=finalizadas&completedFrom=2026-10-21&completedTo=2026-10-20'),
    )
    expect(invalid?.has('completedTo')).toBe(false)

    expect(
      normalizeBacklogSearchParams(
        new URLSearchParams('situacao=finalizadas&completedFrom=2026-10-01&completedTo=2026-10-20'),
      ),
    ).toBeNull()
  })

  it('completedAtWithinPeriod usa o dia civil de São Paulo, inclusivo', () => {
    const p = { startDate: '2026-10-01', endDate: '2026-10-20' }
    expect(completedAtWithinPeriod('2026-10-01T03:00:00.000Z', p)).toBe(true) // 00:00 SP de 01/10
    expect(completedAtWithinPeriod('2026-10-01T02:59:59.999Z', p)).toBe(false) // 30/09 em SP
    expect(completedAtWithinPeriod('2026-10-21T02:59:59.999Z', p)).toBe(true) // 23:59:59 SP de 20/10
    expect(completedAtWithinPeriod('2026-10-21T03:00:00.000Z', p)).toBe(false) // 21/10 em SP
    expect(completedAtWithinPeriod(null, p)).toBe(false)
  })
})

describe('aba do Painel operacional (aba=)', () => {
  it('padrão é Operacional; aba=historico e aba=todas são lidas da URL', () => {
    expect(parseBacklogTab(params(''))).toBe('operacional')
    expect(parseBacklogTab(params('aba=operacional'))).toBe('operacional')
    expect(parseBacklogTab(params('aba=historico'))).toBe('historico')
    expect(parseBacklogTab(params('aba=todas'))).toBe('todas')
    expect(parseBacklogTab(params('aba=xyz'))).toBe('operacional')
  })

  it('link do dashboard situacao=finalizadas&days=N (sem aba) abre a lista combinada', () => {
    for (const n of [7, 30, 90]) {
      expect(parseBacklogTab(params(`situacao=finalizadas&days=${n}`))).toBe('todas')
    }
    // Sem days, sem aba: Operacional (o dashboard grava aba=todas explicitamente).
    expect(parseBacklogTab(params('situacao=finalizadas'))).toBe('operacional')
    expect(parseBacklogTab(params('situacao=canceladas'))).toBe('operacional')
    expect(parseBacklogTab(params('scope=ativas'))).toBe('operacional')
    // aba explícita prevalece.
    expect(parseBacklogTab(params('situacao=finalizadas&days=30&aba=historico'))).toBe(
      'historico',
    )
  })

  it('withBacklogTab grava a aba sem quebrar scope, situacao, days e q; remove page', () => {
    const h = withBacklogTab(params('scope=ativas&q=abc&page=3'), 'historico')
    expect(h.get('aba')).toBe('historico')
    expect(h.get('scope')).toBe('ativas')
    expect(h.get('q')).toBe('abc')
    expect(h.has('page')).toBe(false)

    const f = withBacklogTab(params('situacao=finalizadas&days=30'), 'historico')
    expect(f.get('aba')).toBe('historico')
    expect(f.get('situacao')).toBe('finalizadas')
    expect(f.get('days')).toBe('30')
  })

  it('voltar ao Operacional remove aba; com URL de dashboard grava aba=operacional', () => {
    const a = withBacklogTab(params('aba=historico&situacao=canceladas'), 'operacional')
    expect(a.has('aba')).toBe(false)
    expect(a.get('situacao')).toBe('canceladas')
    expect(parseBacklogTab(a)).toBe('operacional')

    const b = withBacklogTab(params('aba=todas&situacao=finalizadas&days=30'), 'operacional')
    expect(b.get('aba')).toBe('operacional')
    expect(b.get('days')).toBe('30')
    expect(parseBacklogTab(b)).toBe('operacional')
  })

  it('preserveBacklogTab mantém a lista combinada quando um filtro remove days', () => {
    const current = params('situacao=finalizadas&days=30')
    const next = params('situacao=em_planejamento')
    expect(parseBacklogTab(preserveBacklogTab(current, next))).toBe('todas')

    const keepOp = preserveBacklogTab(params('aba=historico'), params('situacao=finalizadas'))
    expect(keepOp.get('aba')).toBe('historico')
  })

  it('normalize mantém aba válida e remove aba desconhecida', () => {
    expect(normalizeBacklogSearchParams(params('aba=historico&scope=ativas'))).toBeNull()
    expect(normalizeBacklogSearchParams(params('aba=todas&situacao=finalizadas&days=30'))).toBeNull()
    const n = normalizeBacklogSearchParams(params('aba=arquivadas&situacao=finalizadas'))
    expect(n).not.toBeNull()
    expect(n!.has('aba')).toBe(false)
    expect(n!.get('situacao')).toBe('finalizadas')
  })
})


describe('datas previstas no filtro de backlog', () => {
  it('aceita datas civis independentes e preserva a aba e filtros existentes', () => {
    const sp = params('aba=historico&priority=alta&plannedStartFrom=2026-12-07&plannedEndTo=2026-12-15')
    expect(parseBacklogPlannedDate(sp, 'plannedStartFrom')).toBe('2026-12-07')
    expect(parseBacklogPlannedDate(sp, 'plannedEndTo')).toBe('2026-12-15')
    expect(normalizeBacklogSearchParams(sp)).toBeNull()
    expect(withBacklogTab(sp, 'operacional').get('plannedEndTo')).toBe('2026-12-15')
  })
  it('remove data inválida sem remover o outro limite', () => {
    const sp = params('plannedStartFrom=2026-02-30&plannedEndTo=2026-12-15')
    expect(parseBacklogPlannedDate(sp, 'plannedStartFrom')).toBe('')
    expect(normalizeBacklogSearchParams(sp)?.toString()).toBe('plannedEndTo=2026-12-15')
  })
})


describe('período padrão do Painel Operacional', () => {
  const now = new Date('2026-12-14T15:00:00Z')
  it('calcula primeiro e último dia no fuso operacional, inclusive virada do ano', () => {
    expect(resolveBacklogPlannedPeriod(params(''), now)).toEqual({ mode: 'month', startDate: '2026-12-01', endDate: '2026-12-31' })
    expect(resolveBacklogPlannedPeriod(params(''), new Date('2027-01-01T01:00:00Z')).endDate).toBe('2026-12-31')
    expect(resolveBacklogPlannedPeriod(params(''), new Date('2028-02-15T12:00:00Z')).endDate).toBe('2028-02-29')
  })
  it('permite limpar ambos os limites sem restaurar o padrão', () => {
    const one = withBacklogPlannedDate(params('priority=alta&page=3'), 'plannedStartFrom', '', now)
    expect(resolveBacklogPlannedPeriod(one, now)).toEqual({ mode: 'custom', startDate: '', endDate: '2026-12-31' })
    const both = withBacklogPlannedDate(one, 'plannedEndTo', '', now)
    expect(resolveBacklogPlannedPeriod(both, now)).toEqual({ mode: 'custom', startDate: '', endDate: '' })
    expect(both.get('priority')).toBe('alta')
    expect(both.has('page')).toBe(false)
    expect(resolveBacklogPlannedPeriod(withBacklogCurrentMonth(both), now).mode).toBe('month')
  })
  it('preserva recortes de Dashboard e parâmetros explícitos', () => {
    expect(resolveBacklogPlannedPeriod(params('scope=ativas'), now).startDate).toBe('')
    expect(resolveBacklogPlannedPeriod(params('situacao=finalizadas&days=30'), now).mode).toBe('custom')
    expect(resolveBacklogPlannedPeriod(params('situacao=finalizadas&plannedPeriod=month'), now).mode).toBe('month')
    expect(resolveBacklogPlannedPeriod(params('plannedEndTo=2026-11-30'), now).startDate).toBe('')
  })
  it('preserva filtros no retorno de Consultar', () => {
    expect(backlogReturnPath(new URLSearchParams({ backlogQuery: 'aba=historico&plannedPeriod=custom&priority=alta' }))).toBe('/app/backlog?aba=historico&plannedPeriod=custom&priority=alta')
    expect(backlogReturnPath(params(''))).toBe('/app/backlog')
  })
})


describe('limpar filtros do Painel Operacional', () => {
  it('limpa busca, situação, prioridade, responsável, datas e página, mantendo aba e tamanho', () => {
    const original = params('aba=historico&q=OS&scope=ativas&priority=alta&responsible=Ana&plannedPeriod=month&plannedStartFrom=2026-12-01&plannedEndTo=2026-12-31&days=30&completedWithinDays=15&completedFrom=2026-12-01&completedTo=2026-12-15&page=3&pageSize=20')
    const cleared = clearBacklogFilters(original)
    expect(cleared.toString()).toBe('aba=historico&plannedPeriod=custom&pageSize=20')
    expect(resolveBacklogPlannedPeriod(cleared)).toEqual({ mode: 'custom', startDate: '', endDate: '' })
    expect(parseBacklogSituationFilter(cleared)).toBe('')
    expect(parseBacklogTab(cleared)).toBe('historico')
    expect(original.get('q')).toBe('OS')
  })
  it('preserva aba combinada inferida de link do dashboard', () => {
    const cleared = clearBacklogFilters(params('situacao=finalizadas&days=30'))
    expect(parseBacklogTab(cleared)).toBe('todas')
    expect(cleared.has('days')).toBe(false)
    expect(resolveBacklogPlannedPeriod(cleared).startDate).toBe('')
  })
})
