import { Router } from 'express'
import { asyncRoute } from '../../shared/asyncRoute.js'
import { requireAuth } from '../auth/auth.middleware.js'
import { requirePermission } from '../permissions/permissions.middleware.js'
import {
  getExecutiveDashboard,
  getOperationalDashboard,
} from './dashboard.controller.js'

import { getDashboardDrillDown, getDashboardOperationalDrillSummary } from './dashboard-drilldown.controller.js'

export function dashboardRouter(): Router {
  const r = Router()
  r.get(
    '/dashboard/operational',
    requireAuth(),
    requirePermission('dashboard.view_operational'),
    asyncRoute(getOperationalDashboard),
  )
  r.get(
    '/dashboard/executive',
    requireAuth(),
    requirePermission('dashboard.view_executive'),
    asyncRoute(getExecutiveDashboard),
  )
  r.get(
    '/dashboard/operational/drill-summary',
    requireAuth(),
    requirePermission('dashboard.view_operational'),
    asyncRoute(getDashboardOperationalDrillSummary),
  )
  // As horas e os apontamentos analíticos já exigem conveyors.create na Evolução.
  r.get(
    '/dashboard/operational/drill-down',
    requireAuth(),
    requirePermission('dashboard.view_operational'),
    requirePermission('conveyors.create'),
    asyncRoute(getDashboardDrillDown('operational')),
  )
  r.get(
    '/dashboard/executive/drill-down',
    requireAuth(),
    requirePermission('dashboard.view_executive'),
    requirePermission('conveyors.create'),
    asyncRoute(getDashboardDrillDown('executive')),
  )
  return r
}
