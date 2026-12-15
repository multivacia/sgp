import { describe, expect, it } from 'vitest'
import { EMPTY_CONVEYOR_PROGRESS_FILTERS, filtersToApiParams, validateOverviewFilters } from './ConveyorProgressFilters'
describe('filtros consolidados', () => {
  it('envia prazo civil e aponta no fuso de São Paulo', () => {
    const filters = {...EMPTY_CONVEYOR_PROGRESS_FILTERS, plannedStartFrom:'2026-12-01', plannedEndTo:'2026-12-31', timeEntryFrom:'2026-12-14', timeEntryTo:'2026-12-14'}
    expect(validateOverviewFilters(filters)).toBeNull()
    expect(filtersToApiParams(filters)).toMatchObject({plannedStartFrom:'2026-12-01',plannedEndTo:'2026-12-31',timeEntryFrom:'2026-12-14T00:00:00.000-03:00',timeEntryTo:'2026-12-14T23:59:59.999-03:00'})
    expect(validateOverviewFilters({...filters,plannedStartFrom:'2027-01-01'})).not.toBeNull()
  })
})
