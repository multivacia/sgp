import { Route, Routes } from 'react-router-dom'
import { KioskV2Page } from '../features/kiosk-v2/KioskV2Page'

export function KioskV2Routes() {
  return (
    <Routes>
      <Route path="*" element={<KioskV2Page />} />
    </Routes>
  )
}
