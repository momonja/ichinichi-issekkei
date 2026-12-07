import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Dashboard } from './pages/Dashboard'
import { MockHome, MockResult, MockRun } from './pages/MockPages'
import { PlanPage } from './pages/PlanPage'
import { QuizHome } from './pages/QuizHome'
import { QuizRun } from './pages/QuizRun'
import { ReviewHome, SrsPage, WrongsPage } from './pages/ReviewPages'
import { SettingsPage } from './pages/SettingsPage'
import { StatsPage } from './pages/StatsPage'
import { StoreProvider } from './state/store'

export function App() {
  return (
    <StoreProvider>
      <HashRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/plan" element={<PlanPage />} />
            <Route path="/quiz" element={<QuizHome />} />
            <Route path="/quiz/run" element={<QuizRun />} />
            <Route path="/mock" element={<MockHome />} />
            <Route path="/mock/run" element={<MockRun />} />
            <Route path="/mock/result/:id" element={<MockResult />} />
            <Route path="/review" element={<ReviewHome />} />
            <Route path="/review/srs" element={<SrsPage />} />
            <Route path="/review/wrongs" element={<WrongsPage />} />
            <Route path="/stats" element={<StatsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </HashRouter>
    </StoreProvider>
  )
}
