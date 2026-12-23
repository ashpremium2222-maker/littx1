import type { ReactNode } from 'react'

export default function PortalLoginFrame({ portal, description, children }: { portal: string; description: string; children: ReactNode }) {
  return <main className="portal-login-page">
    <section className="portal-login-card" aria-label={`${portal} sign in`}>
      <header className="portal-login-header">
        <img src="/logo.png" alt="Stageway" className="portal-login-logo" />
        <span className="portal-login-eyebrow">SECURE WORKSPACE</span>
        <h1>{portal}</h1>
        <p>{description}</p>
      </header>
      {children}
    </section>
  </main>
}
