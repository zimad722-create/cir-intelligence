import { Routes, Route, Navigate } from 'react-router-dom'
import { I18nProvider } from './i18n/I18nContext'
import LandingPage       from './pages/LandingPage'
import AuthPage          from './pages/AuthPage'
import OnboardingPage    from './pages/OnboardingPage'
import ClientSpace       from './pages/ClientSpace'
import ConsultantLogin   from './pages/ConsultantLogin'
import ConsultantSpace   from './pages/ConsultantSpace'
import { isConsultantLoggedIn } from './store'

// Guard route consultant — redirige vers /consultant-login si non connecté
function ConsultantGuard() {
  return isConsultantLoggedIn()
    ? <ConsultantSpace />
    : <Navigate to="/consultant-login" replace />
}

export default function App() {
  return (
    <I18nProvider>
      <Routes>
        <Route path="/"                  element={<LandingPage />} />
        <Route path="/auth"              element={<AuthPage />} />
        <Route path="/onboarding"        element={<OnboardingPage />} />
        <Route path="/client"            element={<ClientSpace />} />
        <Route path="/consultant-login"  element={<ConsultantLogin />} />
        <Route path="/consultant"        element={<ConsultantGuard />} />
        <Route path="*"                  element={<Navigate to="/" />} />
      </Routes>
    </I18nProvider>
  )
}
