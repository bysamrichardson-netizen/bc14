import { useEffect, useState } from 'react'
import './App.css'
import { ConsultantCockpit } from './components/ConsultantCockpit'
import { DiagnosticClientView } from './components/DiagnosticClientView'

type AppView = 'consultant' | 'client-diagnostic'

function getViewFromPath(): AppView {
  return window.location.pathname === '/diagnostic-bc14' ? 'client-diagnostic' : 'consultant'
}

function AppFull() {
  const [view, setView] = useState<AppView>(() => getViewFromPath())

  useEffect(() => {
    const handlePopState = () => setView(getViewFromPath())
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  const navigate = (nextView: AppView) => {
    const path = nextView === 'client-diagnostic' ? '/diagnostic-bc14' : '/cockpit'
    window.history.pushState(null, '', path)
    setView(nextView)
  }

  if (view === 'client-diagnostic') {
    return <DiagnosticClientView />
  }

  return <ConsultantCockpit onOpenClientDiagnostic={() => navigate('client-diagnostic')} />
}

export default AppFull
