import { useEffect, useState } from 'react'
import './App.css'
import { ClientCockpitView } from './components/ClientCockpitView'
import { ConsultantCockpit } from './components/ConsultantCockpit'
import { DiagnosticClientView } from './components/DiagnosticClientView'

type AppView = 'consultant' | 'client-diagnostic' | 'client-cockpit'

function getViewFromPath(): AppView {
  if (window.location.pathname === '/diagnostic-bc14') return 'client-diagnostic'
  if (window.location.pathname === '/client-bc14') return 'client-cockpit'
  return 'consultant'
}

function AppFull() {
  const [view, setView] = useState<AppView>(() => getViewFromPath())

  useEffect(() => {
    const handlePopState = () => setView(getViewFromPath())
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  const navigate = (nextView: AppView) => {
    const paths: Record<AppView, string> = {
      consultant: '/cockpit',
      'client-diagnostic': '/diagnostic-bc14',
      'client-cockpit': '/client-bc14',
    }
    window.history.pushState(null, '', paths[nextView])
    setView(nextView)
  }

  if (view === 'client-diagnostic') {
    return <DiagnosticClientView onOpenClientCockpit={() => navigate('client-cockpit')} />
  }

  if (view === 'client-cockpit') {
    return <ClientCockpitView onOpenDiagnostic={() => navigate('client-diagnostic')} />
  }

  return <ConsultantCockpit />
}

export default AppFull
