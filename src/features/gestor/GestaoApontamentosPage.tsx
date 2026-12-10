import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { PageCanvas } from '../../components/ui/PageCanvas'
import { requestJson } from '../../lib/api/client'
import { formatHumanMinutes } from '../../lib/formatters'
import { formatIsoDateBr, operationalTodayIso } from '../../domain/operational/workDate'

type Entry = {kind:'conveyor'|'extra';id:string;os:string|null;activity:string;minutes:number;quantity:number|null;workDate:string;updatedAt:string;origin:string}
type Filters = {collaboratorId:string;from:string;to:string;os:string}
type Result = {items:Entry[];hasMore:boolean}
const base = '/api/v1/managed-time-entries'
const control = 'w-full rounded-lg border border-white/10 bg-sgp-app-panel-deep px-3 py-2 text-slate-100'
const blank = (): Filters => ({collaboratorId:'',from:operationalTodayIso(),to:operationalTodayIso(),os:''})
const errorText = (e:unknown) => e instanceof Error ? e.message : 'Não foi possível concluir a operação.'
export function GestaoApontamentosPage() {
  const [collaborators,setCollaborators]=useState<{id:string;fullName:string}[]>([])
  const [filters,setFilters]=useState<Filters>(blank)
  const [applied,setApplied]=useState<Filters|null>(null)
  const [rows,setRows]=useState<Entry[]>([])
  const [hasMore,setHasMore]=useState(false)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [success,setSuccess]=useState('')
  const [edit,setEdit]=useState<Entry|null>(null)
  const [minutes,setMinutes]=useState('')
  const [quantity,setQuantity]=useState('')
  const [workDate,setWorkDate]=useState('')
  const [reason,setReason]=useState('')
  useEffect(()=>{let alive=true;requestJson<typeof collaborators>('GET',base+'/collaborators').then(v=>{if(alive)setCollaborators(v)}).catch(e=>{if(alive)setError(errorText(e))});return()=>{alive=false}},[])
  async function load(q:Filters,offset=0) {
    setBusy(true);setError('')
    try {
      const result=await requestJson<Result>('GET',base+'?'+new URLSearchParams({...q,offset:String(offset)}).toString())
      setRows(old=>offset?[...old,...result.items]:result.items)
      setHasMore(result.hasMore);setApplied(q)
    } catch(e) {setError(errorText(e));if(!offset){setRows([]);setApplied(null);setHasMore(false)}}
    finally {setBusy(false)}
  }
  function search(e:FormEvent) {e.preventDefault();setEdit(null);setSuccess('');void load({...filters})}
  function start(r:Entry) {setEdit(r);setMinutes(String(r.minutes));setQuantity(r.quantity===null?'':String(r.quantity));setWorkDate(r.workDate);setReason('');setSuccess('');setError('')}
  async function save(e:FormEvent) {
    e.preventDefault()
    if(!edit||!applied||busy)return
    setBusy(true);setError('');setSuccess('')
    try {
      await requestJson('PATCH',base+'/'+edit.kind+'/'+edit.id,{body:{expectedUpdatedAt:edit.updatedAt,reason:reason.trim(),minutes:Number(minutes),workDate,...(edit.kind==='conveyor'?{executedQuantity:quantity.trim()===''?null:Number(quantity)}:{})}})
      setEdit(null);setSuccess('Apontamento corrigido.');await load(applied)
    } catch(e) {setError(errorText(e));setBusy(false)}
  }
  return <PageCanvas>
    <h1 className="font-heading text-2xl font-bold text-slate-100">Gestão de Apontamentos</h1>
    <form onSubmit={search} className="sgp-panel space-y-4 p-4">
      <label className="block text-sm text-slate-300">Colaborador
        <select required disabled={busy} className={control} value={filters.collaboratorId} onChange={e=>setFilters({...filters,collaboratorId:e.target.value})}>
          <option value="">Selecione um colaborador</option>
          {collaborators.map(c=><option key={c.id} value={c.id}>{c.fullName}</option>)}
        </select>
      </label>
      <div className="grid gap-3 md:grid-cols-3">
        <label className="text-sm text-slate-300">Data inicial<input required type="date" className={control} value={filters.from} onChange={e=>setFilters({...filters,from:e.target.value})}/></label>
        <label className="text-sm text-slate-300">Data final<input required type="date" min={filters.from} className={control} value={filters.to} onChange={e=>setFilters({...filters,to:e.target.value})}/></label>
        <label className="text-sm text-slate-300">OS (opcional)<input className={control} value={filters.os} onChange={e=>setFilters({...filters,os:e.target.value})}/></label>
      </div>
      <button className="sgp-cta-primary" disabled={busy||!filters.collaboratorId||!filters.from||!filters.to||filters.from>filters.to}>Consultar</button>
    </form>
    {error&&<p role="alert" className="text-rose-300">{error}</p>}
    {success&&<p role="status" className="text-emerald-300">{success}</p>}
    {applied&&<section className="sgp-panel space-y-3 p-4">
      <h2 className="font-semibold text-slate-100">{collaborators.find(c=>c.id===applied.collaboratorId)?.fullName} — {formatIsoDateBr(applied.from)} a {formatIsoDateBr(applied.to)}</h2>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm text-slate-300">
        <thead><tr>{['Data','OS','Atividade / descrição','Tempo','Qtd.','Origem','Ação'].map(v=><th key={v} className="p-2">{v}</th>)}</tr></thead>
        <tbody>{rows.map(r=><tr key={r.kind+':'+r.id} className="border-t border-white/10">
          <td className="p-2">{formatIsoDateBr(r.workDate)}</td><td className="p-2">{r.os??'—'}</td><td className="p-2">{r.activity}{r.kind==='extra'&&<small className="block text-slate-400">Extra esteira</small>}</td><td className="p-2">{formatHumanMinutes(r.minutes)}</td><td className="p-2">{r.quantity??'—'}</td><td className="p-2">{r.origin}</td><td className="p-2"><button type="button" className="sgp-cta-secondary" disabled={busy} onClick={()=>start(r)}>Corrigir</button></td>
        </tr>)}</tbody>
      </table></div>
      {!rows.length&&<p>Nenhum apontamento encontrado.</p>}
      <p className="text-sm text-slate-300">Registros exibidos: {rows.length} · Tempo exibido: {formatHumanMinutes(rows.reduce((s,r)=>s+r.minutes,0))}</p>
      {hasMore&&<button className="sgp-cta-secondary" disabled={busy} onClick={()=>void load(applied,rows.length)}>Carregar mais</button>}
    </section>}
    {edit&&<form onSubmit={save} className="sgp-panel space-y-3 p-4">
      <h2 className="font-semibold text-slate-100">Corrigir — {edit.activity}</h2>
      <label className="block text-sm text-slate-300">Data de realização<input className={control} required type="date" max={operationalTodayIso()} value={workDate} onChange={e=>setWorkDate(e.target.value)}/></label>
      <label className="block text-sm text-slate-300">Tempo realizado (minutos)<input className={control} required type="number" min="1" step="1" value={minutes} onChange={e=>setMinutes(e.target.value)}/></label>
      {edit.kind==='conveyor'&&<label className="block text-sm text-slate-300">Quantidade executada<input className={control} type="number" min="0" step="1" value={quantity} onChange={e=>setQuantity(e.target.value)}/></label>}
      <label className="block text-sm text-slate-300">Motivo da correção<textarea className={control} required maxLength={4000} value={reason} onChange={e=>setReason(e.target.value)}/></label>
      <div className="flex gap-2"><button type="button" disabled={busy} className="sgp-cta-secondary" onClick={()=>setEdit(null)}>Cancelar</button><button disabled={busy||!reason.trim()} className="sgp-cta-primary">Salvar correção</button></div>
    </form>}
  </PageCanvas>
}
