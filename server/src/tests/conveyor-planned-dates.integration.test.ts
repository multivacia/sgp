import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import pg from 'pg'
import { describe, expect, it } from 'vitest'
import { hasDatabaseConnectionInEnv, loadDotenvFiles, loadEnv } from '../config/env.js'

loadDotenvFiles()
const hasDb = hasDatabaseConnectionInEnv(process.env)

describe.skipIf(!hasDb)('0055 — datas previstas em schema descartável', () => {
  it('migra dados legados, mantém o texto, sincroniza alterações e é idempotente', async () => {
    const pool = new pg.Pool(loadEnv().pgPoolConfig)
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const schema = 'sgp_test_dates_' + randomUUID().replaceAll('-', '')
      await client.query('CREATE SCHEMA ' + schema)
      await client.query('SET LOCAL search_path TO ' + schema + ', pg_catalog')
      await client.query('CREATE TABLE conveyors (id integer PRIMARY KEY, estimated_deadline varchar(128))')
      const values = [
        'Início previsto: 2026-12-07T00:00:01 · Fim previsto: 2026-12-15T23:59:59',
        'Início previsto: 2026-12-07',
        'Fim previsto: 2026-12-15',
        '15/12/2026',
        '15 dias',
        'Início previsto: 2026-02-30 · Fim previsto: 2026-03-04',
        null,
        '2026-12-15T00:00:00.000Z',
      ]
      for (let i = 0; i < values.length; i++) {
        await client.query('INSERT INTO conveyors VALUES ($1, $2)', [i + 1, values[i]])
      }
      const sql = await readFile(new URL('../../migrations/0055_conveyor_planned_dates.sql', import.meta.url), 'utf8')
      const read = async () => (await client.query(
        "SELECT id, estimated_deadline, to_char(planned_start_date, 'YYYY-MM-DD') AS start, to_char(planned_end_date, 'YYYY-MM-DD') AS finish FROM conveyors ORDER BY id"
      )).rows
      await client.query(sql)
      const rows = await read()
      expect(rows.map(r => [r.start, r.finish])).toEqual([
        ['2026-12-07', '2026-12-15'], ['2026-12-07', null], [null, '2026-12-15'],
        [null, '2026-12-15'], [null, null], [null, '2026-03-04'], [null, null], [null, '2026-12-15'],
      ])
      expect(rows.map(r => r.estimated_deadline)).toEqual(values)
      await client.query(sql)
      expect(await read()).toEqual(rows)
      await client.query("UPDATE conveyors SET estimated_deadline = 'Fim previsto: 2026-12-20' WHERE id = 1")
      expect((await read())[0]).toMatchObject({ start: null, finish: '2026-12-20' })
      await client.query('UPDATE conveyors SET estimated_deadline = NULL WHERE id = 1')
      expect((await read())[0]).toMatchObject({ start: null, finish: null })
      await client.query("INSERT INTO conveyors (id, estimated_deadline) VALUES (9, 'Início previsto: 2026-12-31 · Fim previsto: 2027-01-03')")
      expect((await read())[8]).toMatchObject({ start: '2026-12-31', finish: '2027-01-03' })
    } finally {
      try { await client.query('ROLLBACK') } finally {
        client.release()
        await pool.end()
      }
    }
  })
})
