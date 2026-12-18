import React, { useState, useEffect } from 'react'

interface CustomerLoginProps {
  onLoginSuccess: (user: any) => void
  onGoToRegister: () => void
}

export default function CustomerLogin({ onLoginSuccess, onGoToRegister }: CustomerLoginProps) {
  const [mode, setMode] = useState<'otp' | 'password'>('otp')
  const [step, setStep] = useState<'identifier' | 'verify'>('identifier')
  const [identifier, setIdentifier] = useState('')
  const [resolvedEmail, setResolvedEmail] = useState('')
  const [challengeId, setChallengeId] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [previewOtp, setPreviewOtp] = useState<string | null>(null)
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [mounted, setMounted] = useState(false)

  useEffect(() => { setMounted(true) }, [])

  const saveSessionAndFinish = (data: any) => {
    sessionStorage.setItem('littx_customer', JSON.stringify(data.user))
    if (data.token) sessionStorage.setItem('littx_customer_token', data.token)
    localStorage.removeItem('littx_customer')
    localStorage.removeItem('littx_customer_token')
    onLoginSuccess(data.user)
  }

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!identifier.trim()) return
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/customer/login/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: identifier.trim() }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        setError(data.message || 'Account not found.')
        return
      }
      setResolvedEmail(data.email)
      setChallengeId(data.challengeId)
      setPreviewOtp(data.previewOtp || null)
      setStep('verify')
    } catch {
      setError('Connection error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanCode = otpCode.replace(/\D/g, '').slice(0, 6)
    if (cleanCode.length !== 6) {
      setError('Enter the 6-digit OTP.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/customer/login/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resolvedEmail, challengeId, code: cleanCode }),
      })
      const data = await res.json()
      if (!res.ok || !data.success || !data.user) {
        setError(data.message || 'Invalid or expired OTP.')
        return
      }
      saveSessionAndFinish(data)
    } catch {
      setError('Connection error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!identifier.trim() || !password) return
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/customer/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      })
      const data = await res.json()
      if (!res.ok || !data.success || !data.user) {
        setError(data.message || 'Invalid email/phone or password.')
        return
      }
      saveSessionAndFinish(data)
    } catch {
      setError('Connection error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '13px 15px',
    borderRadius: 12,
    background: 'rgba(255,255,255,0.04)',
    border: '1px solid rgba(255,255,255,0.12)',
    color: '#F5F4F8',
    fontSize: 14,
    outline: 'none',
    boxSizing: 'border-box',
  }

  return (
    <div style={{
      minHeight: '100vh',
      background: 'radial-gradient(ellipse 80% 80% at 50% -10%, rgba(216,255,63,0.08) 0%, transparent 70%), linear-gradient(160deg, #07060f 0%, #0A0912 45%, #0d0b1a 100%)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px 20px',
      fontFamily: 'Inter, system-ui, sans-serif',
      color: '#F5F4F8',
    }}>
      <div style={{
        width: '100%',
        maxWidth: 440,
        opacity: mounted ? 1 : 0,
        transform: mounted ? 'translateY(0)' : 'translateY(18px)',
        transition: 'opacity 0.4s ease, transform 0.4s ease',
      }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <a href="/" style={{ display: 'inline-block', marginBottom: 16 }}>
            <img src="/logo.png" alt="Stageway" style={{ height: 34, width: 'auto' }} />
          </a>
          <h1 style={{ margin: '0 0 8px', fontSize: '1.85rem', fontWeight: 900, letterSpacing: '-0.03em' }}>
            Welcome Back
          </h1>
          <p style={{ margin: 0, color: '#9896A8', fontSize: 13.5 }}>
            Sign in with your email or phone number to book tickets &amp; view passes.
          </p>
        </div>

        <div style={{
          background: 'rgba(20, 19, 32, 0.9)',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: 20,
          padding: '26px 24px',
          boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
        }}>
          {/* Mode Switch */}
          <div style={{
            display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6,
            padding: 4, borderRadius: 12, background: 'rgba(255,255,255,0.04)',
            marginBottom: 18,
          }}>
            {(['otp', 'password'] as const).map(tab => (
              <button
                key={tab}
                type="button"
                onClick={() => { setMode(tab); setStep('identifier'); setError('') }}
                style={{
                  padding: '8px 10px', borderRadius: 9, border: 0, cursor: 'pointer',
                  fontSize: 12.5, fontWeight: 700,
                  background: mode === tab ? '#D8FF3F' : 'transparent',
                  color: mode === tab ? '#0A0912' : '#9896A8',
                }}
              >
                {tab === 'otp' ? 'OTP Sign In' : 'Password Sign In'}
              </button>
            ))}
          </div>

          {error && (
            <div role="alert" style={{
              marginBottom: 16, padding: '11px 14px', borderRadius: 10,
              background: 'rgba(255, 107, 107, 0.12)', border: '1px solid rgba(255, 107, 107, 0.35)',
              color: '#FF8A8A', fontSize: 13, fontWeight: 600,
            }}>
              {error}
            </div>
          )}

          {mode === 'otp' && step === 'verify' && previewOtp && (
            <div style={{
              marginBottom: 16, padding: '12px 14px', borderRadius: 12,
              background: 'rgba(216, 255, 63, 0.1)', border: '1px dashed rgba(216, 255, 63, 0.45)',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
            }}>
              <div>
                <div style={{ fontSize: 10.5, fontWeight: 800, color: '#D8FF3F', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                  OTP Integration Pending · Test Code
                </div>
                <div style={{ fontSize: 20, fontWeight: 900, letterSpacing: '0.2em', color: '#FFFFFF', marginTop: 2 }}>
                  {previewOtp}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOtpCode(previewOtp)}
                style={{
                  padding: '7px 12px', borderRadius: 8, border: '1px solid rgba(216,255,63,0.4)',
                  background: 'rgba(216,255,63,0.16)', color: '#D8FF3F', fontSize: 12, fontWeight: 700, cursor: 'pointer',
                }}
              >
                Auto-fill
              </button>
            </div>
          )}

          {mode === 'otp' && step === 'identifier' && (
            <form onSubmit={handleRequestOtp} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#B4B2C4', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Email or Phone Number
                </label>
                <input
                  type="text"
                  required
                  placeholder="you@example.com or +91 98765 43210"
                  value={identifier}
                  onChange={e => { setIdentifier(e.target.value); setError('') }}
                  style={inputStyle}
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                style={{
                  padding: '14px 18px', borderRadius: 12, border: 0,
                  background: '#D8FF3F', color: '#0A0912', fontWeight: 800, fontSize: 14.5,
                  cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.7 : 1,
                }}
              >
                {loading ? 'Sending OTP…' : 'Send Login OTP →'}
              </button>
            </form>
          )}

          {mode === 'otp' && step === 'verify' && (
            <form onSubmit={handleVerifyOtp} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ fontSize: 12.5, color: '#9896A8' }}>
                Signing in as <strong style={{ color: '#fff' }}>{resolvedEmail}</strong>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#B4B2C4', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  6-Digit OTP
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  autoFocus
                  placeholder="• • • • • •"
                  value={otpCode}
                  onChange={e => { setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setError('') }}
                  style={{ ...inputStyle, fontSize: 22, fontWeight: 800, letterSpacing: '0.35em', textAlign: 'center' }}
                />
              </div>
              <button
                type="submit"
                disabled={loading || otpCode.length !== 6}
                style={{
                  padding: '14px 18px', borderRadius: 12, border: 0,
                  background: '#D8FF3F', color: '#0A0912', fontWeight: 800, fontSize: 14.5,
                  cursor: loading || otpCode.length !== 6 ? 'not-allowed' : 'pointer',
                  opacity: loading || otpCode.length !== 6 ? 0.65 : 1,
                }}
              >
                {loading ? 'Signing In…' : 'Verify & Sign In ✓'}
              </button>
              <button
                type="button"
                onClick={() => { setStep('identifier'); setOtpCode(''); setError('') }}
                style={{ background: 'none', border: 0, color: '#9896A8', fontSize: 12.5, cursor: 'pointer', textAlign: 'left', padding: 0 }}
              >
                ← Use a different email or phone
              </button>
            </form>
          )}

          {mode === 'password' && (
            <form onSubmit={handlePasswordLogin} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#B4B2C4', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Email or Phone Number
                </label>
                <input
                  type="text"
                  required
                  placeholder="you@example.com or +91 98765 43210"
                  value={identifier}
                  onChange={e => { setIdentifier(e.target.value); setError('') }}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#B4B2C4', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Password
                </label>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={e => { setPassword(e.target.value); setError('') }}
                  style={inputStyle}
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                style={{
                  padding: '14px 18px', borderRadius: 12, border: 0,
                  background: '#D8FF3F', color: '#0A0912', fontWeight: 800, fontSize: 14.5,
                  cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.7 : 1,
                }}
              >
                {loading ? 'Signing In…' : 'Sign In →'}
              </button>
            </form>
          )}

          <div style={{
            marginTop: 22, paddingTop: 18, borderTop: '1px solid rgba(255,255,255,0.08)',
            textAlign: 'center', fontSize: 13, color: '#9896A8',
          }}>
            New to Stageway?{' '}
            <button
              type="button"
              onClick={onGoToRegister}
              style={{ background: 'none', border: 0, color: '#D8FF3F', fontWeight: 700, cursor: 'pointer', padding: 0 }}
            >
              Create Account →
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
