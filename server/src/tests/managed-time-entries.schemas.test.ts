import { describe, expect, it } from 'vitest'
import { managedQuery, managedPatch } from '../modules/managed-time-entries/managed-time-entries.routes.js'
import { buildSanitizedMetadata } from '../modules/admin-audit/admin-audit.metadata.js'
describe('gestão de apontamentos',()=>{
 const q={collaboratorId:'00000000-0000-4000-8000-000000000001',from:'2026-12-08',to:'2026-12-09'}
 const b={expectedUpdatedAt:'2026-12-09T12:00:00Z',reason:'Correção'}
 it('aceita intervalo inclusivo e OS opcional',()=>expect(managedQuery.parse({...q,to:q.from}).os).toBe(''))
 it('rejeita período invertido e data inexistente',()=>{expect(managedQuery.safeParse({...q,to:'2026-12-07'}).success).toBe(false);expect(managedQuery.safeParse({...q,from:'2026-02-30'}).success).toBe(false)})
 it('exige motivo e tempo positivo',()=>{expect(managedPatch.safeParse({...b,minutes:0}).success).toBe(false);expect(managedPatch.safeParse({...b,reason:' ',minutes:30}).success).toBe(false)})
 it('aceita correção de data, tempo e quantidade',()=>expect(managedPatch.safeParse({...b,workDate:q.from,minutes:30,executedQuantity:null}).success).toBe(true))
 it('preserva datas na auditoria',()=>expect(buildSanitizedMetadata('time_entry_edited_by_manager',{entry_type:'extra',field:'work_date',previous_value:q.from,new_value:q.to})).toEqual({entry_type:'extra',field:'work_date',previous_value:q.from,new_value:q.to}))
})
