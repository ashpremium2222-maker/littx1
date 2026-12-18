import { lazy, Suspense, useState, useEffect } from 'react'
import { StoreProvider } from './lib/store'

// Keep the initial route small; load each portal only when a visitor opens it.
const LittixApp = lazy(() => import('./littix/App'))
const AdminDashboard = lazy(() => import('./admin-dash/App'))
const DevAdminApp = lazy(() => import('./admin-dash/DevAdminApp'))
const PRApp = lazy(() => import('./pr-portal/PRApp'))
const PublicTicketView = lazy(() => import('./screens/PublicTicketView'))
const SellerPortalApp = lazy(() => import('./seller-portal/SellerPortalApp'))
const ShadowPanelApp = lazy(() => import('./shadow/ShadowPanelApp'))
const LoginPage = lazy(() => import('./components/LoginPage'))
const SolverByDevashtu = lazy(() => import('./admin-dash/pages/SolverByDevashtu'))
const EventMarketplace = lazy(() => import('./components/EventMarketplace'))
const CustomerBookingHistory = lazy(() => import('./components/CustomerBookingHistory'))
const OrganizerPortal = lazy(() => import('./organizer-portal/OrganizerPortal'))
const OrganizerApplicationFlow = lazy(() => import('./components/OrganizerAccountFlows').then(module => ({ default: module.OrganizerApplicationFlow })))
const OrganizerActivationFlow = lazy(() => import('./components/OrganizerAccountFlows').then(module => ({ default: module.OrganizerActivationFlow })))
const InvitationAcceptanceFlow = lazy(() => import('./components/OrganizerAccountFlows').then(module => ({ default: module.InvitationAcceptanceFlow })))
const CustomerRegister = lazy(() => import('./components/CustomerRegister'))
const CustomerLogin = lazy(() => import('./components/CustomerLogin'))

interface UserSession {
  userId: string
  displayName: string
  role: string
  companyId: string
  portalScope?: 'admin' | 'dashboard' | 'organizer'
}

function MainAppShell() {
  const [path, setPath] = useState(window.location.pathname)
  const [userSession, setUserSession] = useState<UserSession | null>(() => {
    try {
      const stored = sessionStorage.getItem('littx_user') || localStorage.getItem('littx_user')
      if (stored) {
        const parsed = JSON.parse(stored)
        // Ensure token is the new signed format (has signature dots)
        if (parsed?.token && typeof parsed.token === 'string' && parsed.token.includes('.')) {
          sessionStorage.setItem('littx_user', stored)
          sessionStorage.setItem('littx_token', parsed.token)
          localStorage.setItem('littx_user', stored)
          localStorage.setItem('littx_token', parsed.token)
          return parsed
        }
      }
      sessionStorage.removeItem('littx_user')
      sessionStorage.removeItem('littx_token')
      localStorage.removeItem('littx_user')
      localStorage.removeItem('littx_token')
      return null
    } catch { return null }
  })

  const navigate = (to: string) => {
    window.history.pushState({}, '', to)
    setPath(window.location.pathname)
  }

  useEffect(() => {
    const handlePopState = () => setPath(window.location.pathname)
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  if (window.location.hostname === 'ashtudev.vercel.app') {
    return <ShadowPanelApp />
  }

  if (path === '/events' || path.startsWith('/events/')) return <EventMarketplace />
  if (path === '/bookings') return <CustomerBookingHistory />
  if (path === '/customer/register') {
    return <CustomerRegister
      onRegisterSuccess={() => {
        const next = new URLSearchParams(window.location.search).get('redirect') || '/events'
        window.location.assign(next)
      }}
      onGoToLogin={() => navigate('/customer/login')}
    />
  }
  if (path === '/customer/login' || path === '/customer') {
    return <CustomerLogin
      onLoginSuccess={() => {
        const next = new URLSearchParams(window.location.search).get('redirect') || '/events'
        window.location.assign(next)
      }}
      onGoToRegister={() => navigate('/customer/register')}
    />
  }
  if (path === '/organizer/apply') return <OrganizerApplicationFlow />
  if (path === '/organizer/activate') return <OrganizerActivationFlow />
  if (path === '/accept-invitation') return <InvitationAcceptanceFlow />

  const handleLoginRedirect = (session: UserSession) => {
    setUserSession(session)
    if (session.role === 'master_admin') {
      navigate(window.location.pathname === '/solverbydevashtu' ? '/solverbydevashtu' : '/admin')
    } else if (session.role === 'seller') {
      navigate('/seller')
    } else if (session.role === 'pr') {
      navigate('/pr')
    } else if (session.role === 'organizer') {
      navigate('/organizer')
    } else {
      navigate('/dashboard')
    }
  }

  // Legacy ticket view for previously distributed /view/:ticketId links.
  if (path.startsWith('/view/')) {
    const ticketId = path.replace('/view/', '').split('/')[0]
    return <PublicTicketView ticketId={ticketId} />
  }

  if (path === '/solverbydevashtu' || path === '/solverbydevashtu/') {
    if (userSession?.role === 'master_admin' && userSession.portalScope === 'admin') return <SolverByDevashtu onSessionExpired={() => {
      sessionStorage.removeItem('littx_user')
      sessionStorage.removeItem('littx_token')
      localStorage.removeItem('littx_user')
      localStorage.removeItem('littx_token')
      setUserSession(null)
    }} />
    return <LoginPage portal="admin" onLoginSuccess={handleLoginRedirect} brandTitle="SOLVER BY DEVASHTU" accessHelpText="Sign in with your existing master admin access key. The generator reveal password is requested inside the panel." />
  }

  // ── MASTER ADMIN (/admin) ─────────────────────────────────────────────────
  if (path.startsWith('/admin')) {
    if (userSession?.role === 'master_admin') {
      return <DevAdminApp isPresentation={false} />
    }
    return <LoginPage portal="admin" onLoginSuccess={handleLoginRedirect} brandTitle="ENTERPRISE ADMIN" accessHelpText="Sign in with your Master Admin account or Access Key." />
  }

  if (path.startsWith('/organizer')) {
    if (userSession?.role === 'organizer' && userSession.portalScope === 'organizer') return <OrganizerPortal onLogout={() => {
      sessionStorage.removeItem('littx_user')
      sessionStorage.removeItem('littx_token')
      localStorage.removeItem('littx_user')
      localStorage.removeItem('littx_token')
      setUserSession(null)
      navigate('/organizer')
    }} />
    return <LoginPage portal="organizer" onLoginSuccess={handleLoginRedirect} brandTitle="STAGEWAY ORGANIZER" accessHelpText="Sign in with the organizer account created by your platform administrator." />
  }

  // ── COMPANY DASHBOARD (/dashboard) ────────────────────────────────────────
  if (path.startsWith('/dashboard')) {
    if (userSession?.role === 'company_admin' && userSession.portalScope === 'dashboard') {
      return <AdminDashboard isPresentation={false} />
    }
    return <LoginPage portal="dashboard" onLoginSuccess={handleLoginRedirect} />
  }

  if (path.startsWith('/scanner')) {
    return <DirectScannerGate />
  }

  if (path.startsWith('/pr')) {
    return <PRApp />
  }

  if (path.startsWith('/seller')) {
    return <SellerPortalApp />
  }

  if (path.startsWith('/shadowbyash')) {
    return <ShadowPanelApp />
  }

  if (path.startsWith('/shadow')) {
    return <ShadowPanelApp
      apiPrefix="/api/shadow-private"
      sessionKey="littx_shadow_private_token"
      panelTitle="PRIVATE SHADOW"
      brandSubtitle=""
    />
  }

  return <PasswordGateApp />
}

function DirectScannerGate() {
  const [auth, setAuth] = useState(() => Boolean(sessionStorage.getItem('littx_scanner_token')))
  const [checking, setChecking] = useState(() => Boolean(sessionStorage.getItem('littx_scanner_token')))
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const expireSession = () => setAuth(false)
    window.addEventListener('littx-scanner-auth-expired', expireSession)
    return () => window.removeEventListener('littx-scanner-auth-expired', expireSession)
  }, [])

  useEffect(() => {
    const token = sessionStorage.getItem('littx_scanner_token')
    if (!token) return
    fetch('/api/scanner-session', { headers: { Authorization: `Bearer ${token}` } })
      .then(response => { if (!response.ok) throw new Error('expired') })
      .catch(() => { sessionStorage.removeItem('littx_scanner_token'); setAuth(false) })
      .finally(() => setChecking(false))
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    try {
      const response = await fetch('/api/scanner-login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      })
      const data = await response.json()
      if (!response.ok || !data.success || !data.token) throw new Error(data.message || 'Unable to log in.')
      sessionStorage.setItem('littx_scanner_token', data.token)
      setAuth(true)
      setPassword('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log in.')
    }
  }

  async function handleLogout() {
    const token = sessionStorage.getItem('littx_scanner_token') || ''
    try {
      await fetch('/api/scanner-logout', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
    } catch {
      // Local access is cleared even when revocation cannot reach the server;
      // the server-side scanner session still expires within 12 hours.
    } finally {
      sessionStorage.removeItem('littx_scanner_token')
      setAuth(false)
    }
  }

  if (checking) return <div style={{ minHeight: '100vh', background: '#0D0D0D' }} />
  if (auth) {
    return <>
      <button type="button" onClick={handleLogout} style={{ position: 'fixed', right: 14, top: 12, zIndex: 1000, padding: '8px 12px', borderRadius: 8, border: '1px solid #444', color: '#fff', background: '#171717', fontWeight: 700 }}>
        Sign out
      </button>
      <LittixApp forceScanner={true} />
    </>
  }

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      minHeight: '100vh', backgroundColor: '#0D0D0D', color: '#ffffff', fontFamily: 'Inter, sans-serif', padding: '20px'
    }}>
      <form onSubmit={handleSubmit} style={{
        backgroundColor: '#1A1A1A', border: '1px solid #2A2A2A', padding: '32px', borderRadius: '24px',
        width: '100%', maxWidth: '380px', textAlign: 'center', boxShadow: '0 8px 32px rgba(0,0,0,0.4)'
      }}>
        <div style={{ fontSize: '24px', fontWeight: 'black', marginBottom: '8px', letterSpacing: '1px' }}>
          <img src="/logo.png" alt="Stageway" style={{ height: 32, width: 'auto', display: 'block', margin: '0 auto' }} />
        </div>
        <div style={{ fontSize: '12px', color: '#A0A0A0', marginBottom: '24px', textTransform: 'uppercase', letterSpacing: '1px' }}>
          Direct Scanner Access
        </div>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter scanner password"
          style={{ width: '100%', backgroundColor: '#0D0D0D', border: '1px solid #2A2A2A', color: '#ffffff', padding: '14px 16px', borderRadius: '14px', outline: 'none', fontSize: '14px', textAlign: 'center', marginBottom: '12px', boxSizing: 'border-box' }}
        />
        {error && <div style={{ color: '#EF4444', fontSize: '12px', fontWeight: '600', marginBottom: '16px' }}>{error}</div>}
        <button type="submit" style={{ width: '100%', backgroundColor: '#31E7C8', color: '#000000', border: 'none', padding: '14px', borderRadius: '14px', fontSize: '14px', fontWeight: 'bold', cursor: 'pointer', boxShadow: '0 4px 20px rgba(49,231,200,0.3)' }}>
          Launch Scanner
        </button>
      </form>
    </div>
  )
}

function PasswordGateApp() {
  const [auth, setAuth] = useState(() => {
    return sessionStorage.getItem('tickets_auth') === 'true'
  })
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    try {
      const response = await fetch('/api/portal-auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ portal: 'admin', password }),
      })
      const data = await response.json()
      if (!response.ok || !data.success || !data.token) throw new Error(data.message || 'Invalid authorization key')
      sessionStorage.setItem('littx_token', data.token)
      sessionStorage.setItem('littx_user', JSON.stringify(data.user))
      sessionStorage.setItem('tickets_auth', 'true')
      if (data.cookieSession) {
        sessionStorage.removeItem('ft_admin_key')
        localStorage.removeItem('ft_admin_key')
      }
      setAuth(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.')
    }
  }

  if (auth) {
    return <LittixApp />
  }

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '100vh',
      backgroundColor: '#0D0D0D',
      color: '#ffffff',
      fontFamily: 'Inter, sans-serif',
      padding: '20px'
    }}>
      <form onSubmit={handleSubmit} style={{
        backgroundColor: '#1A1A1A',
        border: '1px solid #2A2A2A',
        padding: '32px',
        borderRadius: '24px',
        width: '100%',
        maxWidth: '380px',
        textAlign: 'center',
        boxShadow: '0 8px 32px rgba(0,0,0,0.4)'
      }}>
        <div style={{
          fontSize: '24px',
          fontWeight: 'black',
          marginBottom: '8px',
          letterSpacing: '1px'
        }}>
          <img src="/logo.png" alt="Stageway" style={{ height: 32, width: 'auto', display: 'block', margin: '0 auto' }} />
        </div>
        <div style={{
          fontSize: '12px',
          color: '#A0A0A0',
          marginBottom: '24px',
          textTransform: 'uppercase',
          letterSpacing: '1px'
        }}>
          Gate Staff Access Protection
        </div>
        
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter access code"
          style={{
            width: '100%',
            backgroundColor: '#0D0D0D',
            border: '1px solid #2A2A2A',
            color: '#ffffff',
            padding: '14px 16px',
            borderRadius: '14px',
            outline: 'none',
            fontSize: '14px',
            textAlign: 'center',
            marginBottom: '12px',
            boxSizing: 'border-box'
          }}
        />

        {error && (
          <div style={{
            color: '#EF4444',
            fontSize: '12px',
            fontWeight: '600',
            marginBottom: '16px'
          }}>
            {error}
          </div>
        )}

        <button
          type="submit"
          style={{
            width: '100%',
            backgroundColor: '#A855F7',
            color: '#ffffff',
            border: 'none',
            padding: '14px',
            borderRadius: '14px',
            fontSize: '14px',
            fontWeight: 'bold',
            cursor: 'pointer',
            boxShadow: '0 4px 20px rgba(168,85,247,0.3)'
          }}
        >
          Verify Code
        </button>
      </form>
    </div>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <Suspense fallback={<div role="status" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#0A0912', color: '#D8FF3F', fontFamily: 'Inter, system-ui, sans-serif' }}>Loading your space…</div>}>
        <MainAppShell />
      </Suspense>
    </StoreProvider>
  )
}
