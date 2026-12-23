import React, { useState } from 'react'
import PortalLoginFrame from './PortalLoginFrame'

interface UserSession {
  userId: string
  displayName: string
  role: string
  companyId: string
  portalScope: 'admin' | 'dashboard' | 'organizer'
  token?: string
}

interface LoginPageProps {
  portal: 'admin' | 'dashboard' | 'organizer'
  onLoginSuccess: (session: UserSession) => void
  brandTitle?: string
  accessHelpText?: string
}

export default function LoginPage({ portal, onLoginSuccess, brandTitle, accessHelpText }: LoginPageProps) {
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  
  const isMasterAdmin = portal === 'admin'
  const isOrganizer = portal === 'organizer'
  const portalTitle = isMasterAdmin ? 'Enterprise Admin' : isOrganizer ? 'Organizer Portal' : 'Dashboard'

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!password) return
    setLoading(true)
    setError('')

    try {
      let data: any = null
      let ok = false

      // If username provided (organizer or admin with email/username), try /api/auth/login first
      if (username.trim()) {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: username.trim(), password }),
        })
        data = await res.json().catch(() => ({}))
        ok = res.ok && data.success
      }

      // If not successful or no username provided, try /api/portal-auth/login
      if (!ok) {
        const res = await fetch('/api/portal-auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ portal, password }),
        })
        const portalData = await res.json().catch(() => ({}))
        if (res.ok && portalData.success) {
          data = portalData
          ok = true
        } else if (!data?.message) {
          data = portalData
        }
      }

      if (!ok || !data?.success || !data?.user || !data?.token) {
        setError(data?.message || 'Invalid access credentials. Please verify your credentials and try again.')
        return
      }

      const session = {
        ...data.user,
        portalScope: isMasterAdmin ? 'admin' : isOrganizer ? 'organizer' : 'dashboard',
        token: data.token
      } as UserSession

      sessionStorage.setItem('littx_user', JSON.stringify(session))
      sessionStorage.setItem('littx_token', data.token)
      localStorage.setItem('littx_user', JSON.stringify(session))
      localStorage.setItem('littx_token', data.token)
      if (data.cookieSession) {
        sessionStorage.removeItem('ft_admin_key')
        localStorage.removeItem('ft_admin_key')
      }
      setPassword('')
      onLoginSuccess(session)
    } catch (err: any) {
      setError(err.message || 'Server connection error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <PortalLoginFrame portal={brandTitle || `Stageway ${portalTitle}`} description={accessHelpText || (isMasterAdmin ? 'Sign in to manage the platform.' : 'Sign in to your authorized workspace.')}>
      <form className="portal-login-form" onSubmit={handleLogin}>
        {(isOrganizer || isMasterAdmin) && <label className="portal-login-field">
          <span>{isMasterAdmin ? 'Admin account email / ID' : 'Account email / ID'}</span>
          <input name="account-username" autoComplete="username" autoFocus value={username} onChange={e => setUsername(e.target.value)} placeholder="Enter your account email or ID" />
        </label>}
        <label className="portal-login-field">
          <span>{isMasterAdmin ? 'Password or access key' : isOrganizer ? 'Password' : 'Access key'}</span>
          <input type="password" name="account-password" autoComplete="current-password" autoFocus={!isOrganizer && !isMasterAdmin} required value={password} onChange={e => setPassword(e.target.value)} placeholder={isMasterAdmin ? 'Enter password or access key' : 'Enter your password'} />
        </label>
        {error && <div className="portal-login-error" role="alert">{error}</div>}
        <button className="portal-login-submit" type="submit" disabled={loading}>{loading ? 'Authenticating…' : 'Sign in to portal'}</button>
      </form>
      {isOrganizer && <div className="portal-login-links"><a href="/organizer/apply">Apply as organizer</a><a href="/organizer/activate">Activate account</a></div>}
    </PortalLoginFrame>
  )
}