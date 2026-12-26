import { useState, useCallback } from 'react'
import type { ProductionCollaboratorSummary } from '../../domain/production/production.types'
import { logoutProduction } from '../../services/production/productionApiService'
import { KioskCollaboratorGrid } from '../kiosk/KioskCollaboratorGrid'
import { KioskPinPad } from '../kiosk/KioskPinPad'
import { KioskChangePin } from '../kiosk/KioskChangePin'
import { AppVersionStamp } from '../../components/AppVersionStamp'
import { KioskV2Flow } from './KioskV2Flow'

type KioskScreen =
  | { view: 'grid' }
  | { view: 'pin'; collaborator: ProductionCollaboratorSummary }
  | { view: 'change-pin'; collaborator: ProductionCollaboratorSummary }
  | { view: 'flow'; collaborator: ProductionCollaboratorSummary }

/**
 * Kiosk 2.0 — mesmo acesso do Kiosk atual (colaborador + PIN), com apontamento por
 * carro → tarefa do carro → atividade. O Kiosk atual (`/app/kiosk`) não é alterado.
 */
export function KioskV2Page() {
  const [screen, setScreen] = useState<KioskScreen>({ view: 'grid' })

  const handleCollaboratorSelect = useCallback(
    (collaborator: ProductionCollaboratorSummary) => {
      setScreen({ view: 'pin', collaborator })
    },
    [],
  )

  const handlePinSuccess = useCallback((collaborator: ProductionCollaboratorSummary) => {
    setScreen({ view: 'flow', collaborator })
  }, [])

  const handleExit = useCallback(async () => {
    try {
      await logoutProduction()
    } catch {
      // ignora falha de logout — volta para o grid de qualquer forma
    }
    setScreen({ view: 'grid' })
  }, [])

  const handleMustChangePin = useCallback(
    (collaborator: ProductionCollaboratorSummary) => {
      setScreen({ view: 'change-pin', collaborator })
    },
    [],
  )

  const handlePinBack = useCallback(() => {
    setScreen({ view: 'grid' })
  }, [])

  return (
    <div
      data-sgp-surface="kiosk"
      data-kiosk-version="2"
      className="fixed inset-0 flex flex-col overflow-hidden bg-sgp-void select-none touch-manipulation"
    >
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {screen.view === 'grid' && (
          <KioskCollaboratorGrid onSelect={handleCollaboratorSelect} />
        )}

        {screen.view === 'pin' && (
          <KioskPinPad
            collaborator={screen.collaborator}
            onSuccess={() => handlePinSuccess(screen.collaborator)}
            onMustChangePin={() => handleMustChangePin(screen.collaborator)}
            onBack={handlePinBack}
          />
        )}

        {screen.view === 'change-pin' && (
          <KioskChangePin
            collaborator={screen.collaborator}
            onSuccess={() => handlePinSuccess(screen.collaborator)}
            onBack={handlePinBack}
          />
        )}

        {screen.view === 'flow' && (
          <KioskV2Flow collaborator={screen.collaborator} onExit={() => void handleExit()} />
        )}
      </div>
      <footer className="shrink-0 border-t border-white/[0.07] px-4 py-2">
        <div className="flex justify-center">
          <AppVersionStamp placement="footer" />
        </div>
      </footer>
    </div>
  )
}
