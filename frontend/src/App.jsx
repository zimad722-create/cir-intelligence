import { Routes, Route, Navigate } from 'react-router-dom'
import { I18nProvider } from './i18n/I18nContext'
import LandingPage from './pages/LandingPage'
import AuthPage from './pages/AuthPage'
import OnboardingPage from './pages/OnboardingPage'
import ClientSpace from './pages/ClientSpace'
import ConsultantSpace from './pages/ConsultantSpace'

export default function App() {
  return (
    <I18nProvider>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="/client" element={<ClientSpace />} />
        <Route path="/consultant" element={<ConsultantSpace />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </I18nProvider>
  )
}
