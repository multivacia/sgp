// Simulação da futura consulta GET /api/v1/production/me/time-entries (ver contrato-api.md).
// A agregação aqui (período, previsto, totais, apontamentos anteriores) é a regra que o backend deve
// implementar; a tela (index.html) apenas desenha a resposta.
// Dados: atividades, OS e tempos do HML anonimizado; percentuais de evolução FICTÍCIOS (validação).

(function () {
const HOJE = '2026-12-17';

const COLABORADOR = { id: 'joao', name: 'João', initials: 'JO' };

// Tempo previsto por atividade (STEP) — conveyor_nodes.planned_minutes
const ATIVIDADES = {
  'OS 7764|setup da máquina de costura eletrônica': { plannedMinutes: 70 },
  'OS 7764|prensagem e perfilamento do carpete': { plannedMinutes: 50 },
  'OS 7764|grampear as bordas do revestimento e dar o acabamento': { plannedMinutes: 20 },
  'OS 7757|costura da borda e Fechamento do volante': { plannedMinutes: 90 },
  'OS 7721|Instalação Carpete no carro': { plannedMinutes: 60 },
  'OS 7764|Montar Laterais dianteiras': { plannedMinutes: 60 },
  'OS 7765|cortar tecido': { plannedMinutes: 15 },
  'OS 7765|raspar/lixar': { plannedMinutes: 120 },
  'OS 7721|Cortar carpete do fundo do porta malas': { plannedMinutes: 20 },
  'OS 7815|Setup da maquina corte a laser': { plannedMinutes: 30 },
  'OS 7712|Montar Laterais dianteiras': { plannedMinutes: 60 },
  'OS 7712|Quebra Sol': { plannedMinutes: 15 },
  'OS 7712|Instalação de vidro': { plannedMinutes: 50 },
};

// kind: QUEUE (atividade da fila) | UNASSIGNED (Outra atividade) | EXTRA (Extra esteira)
// reason: EXCESS_TIME (acima do previsto) | OUT_OF_SEQUENCE (fora de sequência) | UNASSIGNED (não era sua)
const J = (reason, label, complement) => ({ reason, label, complement: complement || null });
const APONTAMENTOS = [
  { workDate: '2026-12-17', kind: 'QUEUE', conveyor: 'OS 7764', title: 'setup da máquina de costura eletrônica', minutes: 30, completionPct: 35 },
  { workDate: '2026-12-17', kind: 'QUEUE', conveyor: 'OS 7764', title: 'setup da máquina de costura eletrônica', minutes: 30, completionPct: 100, markAsDone: true },
  { workDate: '2026-12-17', kind: 'QUEUE', conveyor: 'OS 7764', title: 'prensagem e perfilamento do carpete', minutes: 60, completionPct: 80, justification: J('EXCESS_TIME', 'Outro motivo autorizado', 'Tecido mais difícil de trabalhar do que o normal.') },
  { workDate: '2026-12-17', kind: 'QUEUE', conveyor: 'OS 7764', title: 'grampear as bordas do revestimento e dar o acabamento', minutes: 15, completionPct: 50, justification: J('OUT_OF_SEQUENCE', 'Sequência liberada pelo gestor') },
  { workDate: '2026-12-17', kind: 'EXTRA', conveyor: null, title: 'Organização/Limpeza', minutes: 30, notes: 'Limpeza da bancada de corte' },
  { workDate: '2026-12-17', kind: 'UNASSIGNED', conveyor: 'OS 7757', title: 'costura da borda e Fechamento do volante', minutes: 45, completionPct: 50, justification: J('UNASSIGNED', 'Substituição por ausência') },
  { workDate: '2026-12-16', kind: 'UNASSIGNED', conveyor: 'OS 7721', title: 'Instalação Carpete no carro', minutes: 120, completionPct: 85, justification: J('EXCESS_TIME', 'Substituição por remanejamento') },
  { workDate: '2026-12-15', kind: 'UNASSIGNED', conveyor: 'OS 7721', title: 'Instalação Carpete no carro', minutes: 60, completionPct: 40, justification: J('UNASSIGNED', 'Substituição por remanejamento') },
  { workDate: '2026-12-16', kind: 'QUEUE', conveyor: 'OS 7764', title: 'Montar Laterais dianteiras', minutes: 30, completionPct: 100, markAsDone: true },
  { workDate: '2026-12-16', kind: 'QUEUE', conveyor: 'OS 7765', title: 'cortar tecido', minutes: 20, completionPct: 100, markAsDone: true },
  { workDate: '2026-12-16', kind: 'EXTRA', conveyor: null, title: 'Reunião diária', minutes: 40 },
  { workDate: '2026-12-16', kind: 'EXTRA', conveyor: null, title: 'Organização/Limpeza', minutes: 90 },
  { workDate: '2026-12-15', kind: 'QUEUE', conveyor: 'OS 7765', title: 'raspar/lixar', minutes: 60, completionPct: 100, markAsDone: true },
  { workDate: '2026-12-11', kind: 'QUEUE', conveyor: 'OS 7765', title: 'raspar/lixar', minutes: 50, completionPct: 45 },
  { workDate: '2026-12-15', kind: 'UNASSIGNED', conveyor: 'OS 7721', title: 'Cortar carpete do fundo do porta malas', minutes: 110, completionPct: 100, markAsDone: true, justification: J('EXCESS_TIME', 'Substituição por remanejamento') },
  { workDate: '2026-12-09', kind: 'UNASSIGNED', conveyor: 'OS 7721', title: 'Cortar carpete do fundo do porta malas', minutes: 30, completionPct: 30, justification: J('UNASSIGNED', 'Substituição por remanejamento') },
  { workDate: '2026-12-15', kind: 'QUEUE', conveyor: 'OS 7815', title: 'Setup da maquina corte a laser', minutes: 30, completionPct: 100, markAsDone: true },
  { workDate: '2026-12-15', kind: 'EXTRA', conveyor: null, title: 'Reunião diária', minutes: 40 },
  { workDate: '2026-12-15', kind: 'EXTRA', conveyor: null, title: 'Produção de Produtos BRV', minutes: 30, notes: 'Corte de acabamento de porta-malas' },
  { workDate: '2026-12-10', kind: 'QUEUE', conveyor: 'OS 7712', title: 'Montar Laterais dianteiras', minutes: 40, completionPct: 40 },
  { workDate: '2026-12-12', kind: 'QUEUE', conveyor: 'OS 7712', title: 'Montar Laterais dianteiras', minutes: 80, completionPct: 100, markAsDone: true, justification: J('EXCESS_TIME', 'Retrabalho autorizado') },
  { workDate: '2026-12-12', kind: 'QUEUE', conveyor: 'OS 7712', title: 'Quebra Sol', minutes: 60, completionPct: 100, markAsDone: true, justification: J('EXCESS_TIME', 'Retrabalho autorizado') },
  { workDate: '2026-12-12', kind: 'QUEUE', conveyor: 'OS 7712', title: 'Instalação de vidro', minutes: 30, completionPct: 60 },
  { workDate: '2026-12-12', kind: 'UNASSIGNED', conveyor: 'OS 7729', title: 'Fazer manchão (se necessário)', minutes: 45, completionPct: 100, markAsDone: true, justification: J('UNASSIGNED', 'Substituição por remanejamento') },
].map((a, i) => ({ id: 'te-' + (i + 1), seq: i + 1, markAsDone: false, completionPct: null, justification: null, notes: null, ...a }));

/**
 * Regra da consulta (proposta para o backend):
 * - atividades listadas = as que têm apontamento do colaborador dentro de [from, to];
 * - cada atividade traz TODOS os apontamentos dela até `to` (os anteriores a `from` com inPeriod=false);
 * - minutesInPeriod soma só o período; minutesTotal soma tudo até `to` e é o que se compara ao previsto;
 * - summary.realizedMinutes exclui EXTRA; summary.extraMinutes soma só EXTRA;
 * - summary.plannedMinutes soma o previsto das atividades listadas que têm previsto.
 * conveyor: 'all' | código da OS | 'none' (somente Extra esteira)
 */
function buscarMeusApontamentos({ from, to, conveyor = 'all' }) {
  if (from && to && from > to) return { error: 'PERIODO_INVALIDO' };
  const naOs = (a) => conveyor === 'all' || (conveyor === 'none' ? a.conveyor === null : a.conveyor === conveyor);
  const noPeriodo = (a) => (!from || a.workDate >= from) && (!to || a.workDate <= to);
  const chave = (a) => (a.conveyor || '—') + '|' + a.title;

  const doPeriodo = APONTAMENTOS.filter((a) => naOs(a) && noPeriodo(a));
  const grupos = new Map();
  doPeriodo.forEach((a) => { if (!grupos.has(chave(a))) grupos.set(chave(a), []); grupos.get(chave(a)).push(a); });

  const activities = [...grupos.entries()].map(([key, itens]) => {
    const todos = APONTAMENTOS.filter((a) => chave(a) === key && (!to || a.workDate <= to))
      // mais recente primeiro; no mesmo dia, o registrado por último primeiro (ordem de criação)
      .sort((x, y) => (x.workDate < y.workDate ? 1 : x.workDate > y.workDate ? -1 : y.seq - x.seq));
    const planned = ATIVIDADES[key] ? ATIVIDADES[key].plannedMinutes : null;
    const minutesTotal = todos.reduce((s, a) => s + a.minutes, 0);
    return {
      key, kind: itens[0].kind, conveyorCode: itens[0].conveyor, title: itens[0].title,
      plannedMinutes: planned,
      minutesInPeriod: itens.reduce((s, a) => s + a.minutes, 0),
      minutesTotal,
      entriesInPeriod: itens.length,
      entriesBefore: todos.length - itens.length,
      lastCompletionPct: todos[0].completionPct,
      completed: todos.some((a) => a.markAsDone),
      overPlanned: planned != null && planned > 0 && minutesTotal > planned,
      lastWorkDate: itens.reduce((m, a) => (a.workDate > m ? a.workDate : m), ''),
      entries: todos.map((a) => ({
        id: a.id, workDate: a.workDate, minutes: a.minutes, completionPct: a.completionPct,
        markAsDone: a.markAsDone, inPeriod: noPeriodo(a), justification: a.justification, notes: a.notes,
      })),
    };
  }).sort((x, y) => (x.lastWorkDate < y.lastWorkDate ? 1 : x.lastWorkDate > y.lastWorkDate ? -1 : 0));

  const planejados = doPeriodo.filter((a) => a.kind !== 'EXTRA');
  const extras = doPeriodo.filter((a) => a.kind === 'EXTRA');
  const comPrevisto = activities.filter((a) => a.plannedMinutes);
  return {
    data: {
      today: HOJE,
      period: { from, to },
      collaborator: COLABORADOR,
      summary: {
        plannedMinutes: comPrevisto.reduce((s, a) => s + a.plannedMinutes, 0),
        plannedActivitiesCount: comPrevisto.length,
        realizedMinutes: planejados.reduce((s, a) => s + a.minutes, 0),
        realizedEntriesCount: planejados.length,
        extraMinutes: extras.reduce((s, a) => s + a.minutes, 0),
        extraEntriesCount: extras.length,
      },
      conveyorOptions: [...new Set(APONTAMENTOS.filter((a) => a.conveyor).map((a) => a.conveyor))].sort(),
      activities,
    },
  };
}

window.MeusApontamentosMock = { buscarMeusApontamentos, HOJE };
})();
