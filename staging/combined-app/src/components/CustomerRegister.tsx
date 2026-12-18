import React, { useState, useEffect } from 'react'

interface CustomerRegisterProps {
  onRegisterSuccess: (user: any) => void
  onGoToLogin: () => void
}

export default function CustomerRegister({ onRegisterSuccess, onGoToLogin }: CustomerRegisterProps) {
  const [step, setStep] = useState<'details' | 'otp'>('details')
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' })
  const [challengeId, setChallengeId] = useState('')
  const [normalizedPhone, setNormalizedPhone] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [previewOtp, setPreviewOtp] = useState<string | null>(null)
  const [resendIn, setResendIn] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [mounted, setMounted] = useState(false)

  useEffect(() => { setMounted(true) }, [])

  useEffect(() => {
    if (resendIn <= 0) return
    const timer = window.setTimeout(() => setResendIn(v => Math.max(0, v - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [resendIn])

  const setField = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm(prev => ({ ...prev, [k]: e.target.value }))
    setError('')
  }

  const requestOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!form.name.trim() || !form.email.trim() || !form.phone.trim()) {
      setError('Please enter your name, email address, and phone number.')
      return
    }
    if (form.password && form.password.length < 6) {
      setError('Password must be at least 6 characters (or leave blank to use OTP only).')
      return
    }
    setLoading(true)
    setError('')
    setInfo('')
    try {
      const res = await fetch('/api/customer/register/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          phone: form.phone.trim(),
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        setError(data.message || 'Could not send OTP. Please check your details.')
        return
      }
      setChallengeId(data.challengeId)
      setNormalizedPhone(data.phone || form.phone.trim())
      setPreviewOtp(data.previewOtp || null)
      setInfo(data.message || 'Verification OTP generated.')
      setResendIn(30)
      setStep('otp')
    } catch {
      setError('Connection error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const verifyAndCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanCode = otpCode.replace(/\D/g, '').slice(0, 6)
    if (cleanCode.length !== 6) {
      setError('Enter the 6-digit OTP code.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/customer/register/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          phone: normalizedPhone || form.phone.trim(),
          challengeId,
          code: cleanCode,
          password: form.password || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success || !data.user) {
        setError(data.message || 'OTP verification failed. Please try again.')
        return
      }
      sessionStorage.setItem('littx_customer', JSON.stringify(data.user))
      if (data.token) sessionStorage.setItem('littx_customer_token', data.token)
      localStorage.removeItem('littx_customer')
      localStorage.removeItem('littx_customer_token')
      onRegisterSuccess(data.user)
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
        maxWidth: 450,
        opacity: mounted ? 1 : 0,
        transform: mounted ? 'translateY(0)' : 'translateY(18px)',
        transition: 'opacity 0.4s ease, transform 0.4s ease',
      }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <a href="/" style={{ display: 'inline-block', marginBottom: 16 }}>
            <img src="/logo.png" alt="Stageway" style={{ height: 34, width: 'auto' }} />
          </a>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.12em', color: '#D8FF3F', textTransform: 'uppercase', marginBottom: 6 }}>
            {step === 'details' ? 'Step 1 of 2 · Account Details' : 'Step 2 of 2 · OTP Verification'}
          </div>
          <h1 style={{ margin: '0 0 8px', fontSize: '1.85rem', fontWeight: 900, letterSpacing: '-0.03em' }}>
            {step === 'details' ? 'Create Your Account' : 'Verify Your OTP'}
          </h1>
          <p style={{ margin: 0, color: '#9896A8', fontSize: 13.5 }}>
            {step === 'details'
              ? 'Enter your email and phone number to get started with Stageway.'
              : `Enter the 6-digit code sent for ${form.email.trim().toLowerCase()} & ${normalizedPhone}`}
          </p>
        </div>

        <div style={{
          background: 'rgba(20, 19, 32, 0.9)',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: 20,
          padding: '28px 24px',
          boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
        }}>
          {error && (
            <div role="alert" style={{
              marginBottom: 16, padding: '11px 14px', borderRadius: 10,
              background: 'rgba(255, 107, 107, 0.12)', border: '1px solid rgba(255, 107, 107, 0.35)',
              color: '#FF8A8A', fontSize: 13, fontWeight: 600,
            }}>
              {error}
            </div>
          )}

          {info && step === 'otp' && (
            <div style={{
              marginBottom: 16, padding: '11px 14px', borderRadius: 10,
              background: 'rgba(61, 220, 132, 0.1)', border: '1px solid rgba(61, 220, 132, 0.3)',
              color: '#7CE8A8', fontSize: 12.5, lineHeight: 1.45,
            }}>
              {info}
            </div>
          )}

          {previewOtp && step === 'otp' && (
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

          {step === 'details' ? (
            <form onSubmit={requestOtp} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#B4B2C4', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Aarav Sharma"
                  value={form.name}
                  onChange={setField('name')}
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#B4B2C4', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={setField('email')}
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#B4B2C4', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  placeholder="+91 98765 43210"
                  value={form.phone}
                  onChange={setField('phone')}
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#B4B2C4', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Password (Optional)
                </label>
                <input
                  type="password"
                  placeholder="Set a password (min 6 chars) or leave blank for OTP login"
                  value={form.password}
                  onChange={setField('password')}
                  style={inputStyle}
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                style={{
                  marginTop: 6, padding: '14px 18px', borderRadius: 12, border: 0,
                  background: '#D8FF3F', color: '#0A0912', fontWeight: 800, fontSize: 14.5,
                  cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.7 : 1,
                }}
              >
                {loading ? 'Sending OTP…' : 'Send OTP & Continue →'}
              </button>
            </form>
          ) : (
            <form onSubmit={verifyAndCreate} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#B4B2C4', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  6-Digit Verification OTP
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
                  style={{
                    ...inputStyle,
                    fontSize: 22,
                    fontWeight: 800,
                    letterSpacing: '0.35em',
                    textAlign: 'center',
                  }}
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
                {loading ? 'Verifying & Creating Account…' : 'Verify OTP & Create Account ✓'}
              </button>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, fontSize: 12.5 }}>
                <button
                  type="button"
                  onClick={() => { setStep('details'); setOtpCode(''); setError('') }}
                  style={{ background: 'none', border: 0, color: '#9896A8', cursor: 'pointer', padding: 0 }}
                >
                  ← Edit email / phone
                </button>
                <button
                  type="button"
                  disabled={resendIn > 0 || loading}
                  onClick={() => void requestOtp()}
                  style={{
                    background: 'none', border: 0, padding: 0,
                    color: resendIn > 0 ? '#646273' : '#D8FF3F',
                    fontWeight: 700, cursor: resendIn > 0 ? 'default' : 'pointer',
                  }}
                >
                  {resendIn > 0 ? `Resend OTP in ${resendIn}s` : 'Resend OTP'}
                </button>
              </div>
            </form>
          )}

          <div style={{
            marginTop: 22, paddingTop: 18, borderTop: '1px solid rgba(255,255,255,0.08)',
            textAlign: 'center', fontSize: 13, color: '#9896A8',
          }}>
            Already have a Stageway account?{' '}
            <button
              type="button"
              onClick={onGoToLogin}
              style={{ background: 'none', border: 0, color: '#D8FF3F', fontWeight: 700, cursor: 'pointer', padding: 0 }}
            >
              Sign in →
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
