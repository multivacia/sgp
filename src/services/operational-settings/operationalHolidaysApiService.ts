import type {
  OperationalHoliday,
  OperationalHolidayInput,
  OperationalHolidayStatusFilter,
} from '../../domain/operational/operationalHolidays'
import { fetchAdminEnvelope } from '../admin/adminUsersApiService'

const BASE = '/api/v1/admin/operational-settings/holidays'

export async function listOperationalHolidays(input: {
  year: number
  status?: OperationalHolidayStatusFilter
}): Promise<OperationalHoliday[]> {
  const qs = new URLSearchParams({ year: String(input.year), status: input.status ?? 'all' })
  const { data } = await fetchAdminEnvelope<OperationalHoliday[]>('GET', `${BASE}?${qs.toString()}`)
  return Array.isArray(data) ? data : []
}

export async function createOperationalHoliday(
  input: OperationalHolidayInput,
): Promise<OperationalHoliday> {
  const { data } = await fetchAdminEnvelope<OperationalHoliday>('POST', BASE, { body: input })
  return data
}

export async function updateOperationalHoliday(
  id: string,
  input: Partial<OperationalHolidayInput>,
): Promise<OperationalHoliday> {
  const { data } = await fetchAdminEnvelope<OperationalHoliday>(
    'PATCH',
    `${BASE}/${encodeURIComponent(id)}`,
    { body: input },
  )
  return data
}

export async function setOperationalHolidayActive(
  id: string,
  isActive: boolean,
): Promise<OperationalHoliday> {
  const { data } = await fetchAdminEnvelope<OperationalHoliday>(
    'PATCH',
    `${BASE}/${encodeURIComponent(id)}/${isActive ? 'activate' : 'deactivate'}`,
  )
  return data
}
