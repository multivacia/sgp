/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { ActivityProgressField, describeActivityProgress, parseActivityProgress } from './ActivityProgressField'

afterEach(cleanup)

describe('ActivityProgressField', () => {
  it('não confirma zero automaticamente e permite confirmação explícita', () => {
    const onChange = vi.fn()
    render(<ActivityProgressField id="p" value="" onChange={onChange} />)
    expect(screen.queryByRole('combobox')).toBeNull()
    expect(screen.getByRole('slider')).toBeTruthy()
    expect(onChange).not.toHaveBeenCalled()
    expect(parseActivityProgress('')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar este avanço' }))
    expect(onChange).toHaveBeenCalledWith('0')
  })

  it('mantém o percentual anterior exato somente após confirmação', () => {
    const onChange = vi.fn()
    render(<ActivityProgressField id="p" value="" lastPct={37} onChange={onChange} />)
    expect((screen.getByRole('slider') as HTMLInputElement).value).toBe('37')
    expect(onChange).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Manter como estava' }))
    expect(onChange).toHaveBeenCalledWith('37')
  })

  it('permite informar avanço pela barra sem alterar o contrato', () => {
    const onChange = vi.fn()
    render(<ActivityProgressField id="p" value="" lastPct={20} onChange={onChange} />)
    fireEvent.change(screen.getByRole('slider'), { target: { value: '50' } })
    expect(onChange).toHaveBeenCalledWith('50')
    expect(describeActivityProgress(50)).toBe('Está na metade')
    expect(parseActivityProgress('50')).toBe(50)
  })
})
