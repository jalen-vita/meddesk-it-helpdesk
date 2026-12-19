import { Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { AccountsPage } from './pages/AccountsPage'
import { DiagnosticsPage } from './pages/DiagnosticsPage'
import { GuidesPage } from './pages/GuidesPage'
import { OverviewPage } from './pages/OverviewPage'
import { TicketsPage } from './pages/TicketsPage'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<OverviewPage />} />
        <Route path="tickets" element={<TicketsPage />} />
        <Route path="accounts" element={<AccountsPage />} />
        <Route path="diagnostics" element={<DiagnosticsPage />} />
        <Route path="guides" element={<GuidesPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
