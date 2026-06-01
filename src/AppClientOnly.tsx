import { useEffect } from 'react'
import './App.css'
import { DiagnosticClientView } from './components/DiagnosticClientView'

function AppClientOnly() {
  useEffect(() => {
    if (window.location.pathname !== '/diagnostic-bc14') {
      window.history.replaceState(null, '', '/diagnostic-bc14')
    }
  }, [])

  return <DiagnosticClientView />
}

export default AppClientOnly
