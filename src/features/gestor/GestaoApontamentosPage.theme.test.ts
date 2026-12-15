/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const source = readFileSync(fileURLToPath(new URL('./GestaoApontamentosPage.tsx', import.meta.url)), 'utf8')

describe('Gestão de Apontamentos: integração visual com os temas do SGP+', () => {
  it('reutiliza superfícies, controles e botões do tema central', () => {
    for (const token of ['sgp-header-card', 'sgp-page-title', 'sgp-page-lead', 'sgp-panel', 'sgp-input-app', 'sgp-cta-primary', 'sgp-cta-secondary', 'sgp-table-shell', 'sgp-table-row-hover', 'var(--sgp-gradient-header)']) {
      expect(source).toContain(token)
    }
    expect(source).not.toMatch(/bg-slate-900|bg-amber-400|hover:bg-amber-300/)
  })

  it('alinha os dois calendários nativos ao tema selecionado na aplicação', () => {
    expect(source).toContain('useColorTheme()')
    expect(source).toContain("themeId === 'light-executive' ? 'light' : 'dark'")
    expect(source.match(/type="date" style=\{\{ colorScheme: dateColorScheme \}\}/g)).toHaveLength(2)
  })
})
