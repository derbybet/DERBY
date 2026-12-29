import React, { Component, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { AuthProvider } from './context/authContext'
import { LanguageProvider } from './context/languageContext'

class AppErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null } }
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch(error, info) { console.error('DerbyBet render failure:', error, info?.componentStack) }
  render() {
    if (this.state.error) return (
      <main dir="ltr" style={{ minHeight: '100vh', padding: '28px', background: '#071426', color: '#f5f7fb', fontFamily: 'Arial, sans-serif' }}>
        <h1 style={{ color: '#e8b95c', fontSize: '22px', marginBottom: '14px' }}>DerbyBet could not load</h1>
        <p style={{ marginBottom: '12px', color: '#b8c5d5' }}>A page error was detected. Send this error text to support:</p>
        <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', padding: '14px', background: '#10243a', border: '1px solid #38506b', borderRadius: '8px', color: '#ffd58a', fontSize: '13px' }}>{String(this.state.error?.message || this.state.error)}</pre>
        <button onClick={() => window.location.reload()} style={{ marginTop: '18px', padding: '11px 16px', background: '#e8b95c', color: '#071426', border: 0, borderRadius: '5px', fontWeight: 700 }}>Reload page</button>
      </main>
    )
    return this.props.children
  }
}
window.addEventListener('error', (event) => console.error('DerbyBet window error:', event.error || event.message))
window.addEventListener('unhandledrejection', (event) => console.error('DerbyBet unhandled rejection:', event.reason))

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppErrorBoundary>
      <LanguageProvider>
        <AuthProvider><App /></AuthProvider>
      </LanguageProvider>
    </AppErrorBoundary>
  </StrictMode>,
)
