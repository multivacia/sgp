/** @vitest-environment jsdom */
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { PendingPeopleChecklist } from './PendingPeopleChecklist'
import type { PendingReport } from '../../services/production-pending/productionPendingApiService'

const people: PendingReport['people'] = [
  { key: 'a', name: 'João', count: 1, minutes: 30, unassignedMinutes: 0, byOs: {} },
  { key: 'b', name: 'Edna', count: 0, minutes: 0, unassignedMinutes: 0, byOs: {} },
  { key: 'UNASSIGNED', name: 'Sem colaborador definido', count: 2, minutes: 60, unassignedMinutes: 60, byOs: {} },
]
function Harness() {
  const [selected, setSelected] = useState<string[] | null>(null)
  return <PendingPeopleChecklist people={people} selected={selected} onChange={setSelected} />
}
afterEach(cleanup)
describe('Lista de colaboradores', () => {
  it('inicia todos marcados e permite desmarcar, marcar e selecionar todos', () => {
    render(<Harness />)
    const joao = screen.getByRole('checkbox', { name: 'João' }) as HTMLInputElement
    expect(joao.checked).toBe(true)
    fireEvent.click(joao)
    expect(joao.checked).toBe(false)
    expect(screen.getByText('2 de 3 selecionados')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Desmarcar todos' }))
    expect(screen.getByText('0 de 3 selecionados')).toBeTruthy()
    fireEvent.click(joao)
    expect(screen.getByText('1 de 3 selecionados')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Selecionar todos' }))
    expect(screen.getByText('3 de 3 selecionados')).toBeTruthy()
  })
  it('busca sem acento sem alterar a seleção dos nomes ocultos', () => {
    render(<Harness />)
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'joao' } })
    expect(screen.getAllByRole('checkbox')).toHaveLength(1)
    fireEvent.click(screen.getByRole('checkbox', { name: 'João' }))
    expect(screen.getByText('2 de 3 selecionados')).toBeTruthy()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } })
    expect((screen.getByRole('checkbox', { name: /Edna/ }) as HTMLInputElement).checked).toBe(true)
    expect(screen.getByText('Sem pendências')).toBeTruthy()
  })
})
