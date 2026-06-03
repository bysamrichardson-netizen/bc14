import { useEffect, useState } from 'react'
import './App.css'
import { ClientCockpitView } from './components/ClientCockpitView'
import { DiagnosticClientView } from './components/DiagnosticClientView'

type ClientOnlyView = 'diagnostic' | 'client-cockpit'

function getClientOnlyView(): ClientOnlyView {
  return window.location.pathname === '/client-bc14' ? 'client-cockpit' : 'diagnostic'
}

function AppClientOnly() {
  const [view, setView] = useState<ClientOnlyView>(() => getClientOnlyView())

  useEffect(() => {
    if (window.location.pathname !== '/diagnostic-bc14' && window.location.pathname !== '/client-bc14') {
      window.history.replaceState(null, '', '/diagnostic-bc14')
    }

    const handlePopState = () => setView(getClientOnlyView())
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  const openDiagnostic = () => {
    window.history.pushState(null, '', '/diagnostic-bc14')
    setView('diagnostic')
  }

  const openClientCockpit = () => {
    window.history.pushState(null, '', '/client-bc14')
    setView('client-cockpit')
  }

  if (view === 'client-cockpit') {
    return <ClientCockpitView onOpenDiagnostic={openDiagnostic} />
  }

  return <DiagnosticClientView onOpenClientCockpit={openClientCockpit} />
}

export default AppClientOnly
