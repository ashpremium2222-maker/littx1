import React, { useState, useEffect } from 'react'

interface CustomerRegisterProps {
  onRegisterSuccess: (user: any) => void
  onGoToLogin: () => void
}

export default function CustomerRegister({ onRegisterSuccess, onGoToLogin }: CustomerRegisterProps) {
  const [step, setStep] = useState<'details' | 'otp'>('details')
  const [form, setForm] = useState({ name: '', email: '', phone: '' })
  const [challengeId, setChallengeId] = useState('')
  const [normalizedPhone, setNormalizedPhone] = useState('')
  const [otpCode, setOtpCode] = useState('')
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
    background: 'rgba(5, 17, 12, 0.68)',
    border: '1px solid rgba(218, 207, 177, 0.19)',
    color: '#F7F1E4',
    fontSize: 14,
    outline: 'none',
    boxSizing: 'border-box',
  }

  return (
    <div style={{
      minHeight: '100vh',
      background: 'radial-gradient(circle at 12% 14%, rgba(192, 56, 76, 0.18), transparent 28%), radial-gradient(circle at 88% 10%, rgba(53, 147, 105, 0.2), transparent 30%), radial-gradient(ellipse at 50% 100%, rgba(214, 177, 91, 0.11), transparent 52%), linear-gradient(155deg, #07130f 0%, #0a1913 48%, #10100f 100%)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px 20px',
      fontFamily: 'Inter, system-ui, sans-serif',
      color: '#F5F4F8',
    }}>
      <div style={{
        width: '100%',
        maxWidth: 470,
        opacity: mounted ? 1 : 0,
        transform: mounted ? 'translateY(0)' : 'translateY(18px)',
        transition: 'opacity 0.4s ease, transform 0.4s ease',
      }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 9, marginBottom: 17, padding: '7px 13px', border: '1px solid rgba(238, 203, 126, 0.25)', borderRadius: 999, background: 'rgba(15, 39, 29, 0.72)', color: '#EBCB83', fontSize: 10, fontWeight: 800, letterSpacing: '0.16em', textTransform: 'uppercase' }}>
            <span aria-hidden="true" style={{ color: '#D76568' }}>✦</span> Holiday ticket club <span aria-hidden="true" style={{ color: '#67B58B' }}>✦</span>
          </div>
          <br />
          <a href="/" style={{ display: 'inline-block', marginBottom: 16 }}>
            <img src="/logo.png" alt="Stageway" style={{ height: 34, width: 'auto' }} />
          </a>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.12em', color: '#D8FF3F', textTransform: 'uppercase', marginBottom: 6 }}>
            {step === 'details' ? 'Step 1 of 2 · Account Details' : 'Step 2 of 2 · OTP Verification'}
          </div>
          <h1 style={{ margin: '0 0 8px', fontSize: '1.95rem', fontWeight: 900, letterSpacing: '-0.04em', color: '#F7F1E4' }}>
            {step === 'details' ? 'Create Your Account' : 'Verify Your OTP'}
          </h1>
          <p style={{ margin: 0, color: '#B3C0B7', fontSize: 13.5 }}>
            {step === 'details'
              ? 'Enter your email and phone number to get started with Stageway.'
              : `Enter the 6-digit code sent to ${form.email.trim().toLowerCase()}`}
          </p>
        </div>

        <div style={{
          position: 'relative',
          overflow: 'hidden',
          background: 'linear-gradient(145deg, rgba(17, 38, 29, 0.97), rgba(12, 22, 18, 0.98) 62%, rgba(34, 20, 23, 0.96))',
          border: '1px solid rgba(222, 193, 126, 0.24)',
          borderRadius: 24,
          padding: '30px 27px',
          boxShadow: '0 28px 80px rgba(0,0,0,0.48), inset 0 1px rgba(255,255,255,0.04)',
        }}>
          <div aria-hidden="true" style={{ height: 3, margin: '-30px -27px 24px', background: 'linear-gradient(90deg, #A93D4C, #E7C579, #2F895B, #E7C579, #A93D4C)' }} />
          <div aria-hidden="true" style={{ position: 'absolute', top: 24, right: 25, color: 'rgba(235, 203, 131, 0.55)', fontSize: 20 }}>✧</div>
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

          {step === 'details' ? (
            <form onSubmit={requestOtp} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                  <label style={{ display: 'block', fontSize: 11.5, fontWeight: 750, color: '#D2C7AC', marginBottom: 7, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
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
                <label style={{ display: 'block', fontSize: 11.5, fontWeight: 750, color: '#D2C7AC', marginBottom: 7, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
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
                <label style={{ display: 'block', fontSize: 11.5, fontWeight: 750, color: '#D2C7AC', marginBottom: 7, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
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

              <button
                type="submit"
                disabled={loading}
                style={{
                  marginTop: 6, padding: '15px 18px', borderRadius: 13, border: '1px solid rgba(255,255,255,0.12)',
                  background: 'linear-gradient(105deg, #2C865B, #4BA878 55%, #286E4C)', color: '#FFFDF6', fontWeight: 800, fontSize: 14.5,
                  boxShadow: '0 10px 24px rgba(27, 116, 74, 0.25)',
                  cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.7 : 1,
                }}
              >
                {loading ? 'Sending OTP…' : 'Send OTP & Continue →'}
              </button>
            </form>
          ) : (
            <form onSubmit={verifyAndCreate} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 11.5, fontWeight: 750, color: '#D2C7AC', marginBottom: 7, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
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
                  background: 'linear-gradient(105deg, #2C865B, #4BA878 55%, #286E4C)', color: '#FFFDF6', fontWeight: 800, fontSize: 14.5,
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
                    color: resendIn > 0 ? '#77847B' : '#E7C579',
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
            textAlign: 'center', fontSize: 13, color: '#AAB8AE',
          }}>
            Already have a Stageway account?{' '}
            <button
              type="button"
              onClick={onGoToLogin}
              style={{ background: 'none', border: 0, color: '#E7C579', fontWeight: 750, cursor: 'pointer', padding: 0 }}
            >
              Sign in →
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
