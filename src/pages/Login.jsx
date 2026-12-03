import { useState } from 'react'
import { Navigate } from 'react-router'
import { useAuth } from '../context/AuthContext'

const inputClass =
  'w-full rounded-xl border border-white/10 bg-panel px-4 py-3 outline-none focus:border-crimson'

export default function Login() {
  const { user, loading, signIn, signUp } = useAuth()
  const [mode, setMode] = useState('signin') // 'signin' | 'signup'
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  // Already logged in? Go to the account page.
  if (!loading && user) return <Navigate to="/account" replace />

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setMessage('')
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    setBusy(true)
    if (mode === 'signup') {
      const { data, error } = await signUp(email.trim(), password, displayName.trim())
      if (error) setError(error.message)
      else if (!data.session) setMessage('Check your email to confirm your account, then log in.')
    } else {
      const { error } = await signIn(email.trim(), password)
      // Same message for a wrong email or wrong password, so attackers learn nothing
      if (error) setError('Incorrect email or password.')
    }
    setBusy(false)
  }

  return (
    <section className="mx-auto max-w-sm">
      <h1 className="text-2xl font-extrabold">
        {mode === 'signin' ? 'Log in' : 'Create your account'}
      </h1>

      <form onSubmit={handleSubmit} className="mt-6 space-y-3">
        {mode === 'signup' && (
          <input
            className={inputClass}
            placeholder="Your name"
            value={displayName}
            onChange={e => setDisplayName(e.target.value)}
            autoComplete="name"
          />
        )}
        <input
          className={inputClass}
          type="email"
          placeholder="Email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          autoComplete="email"
          required
        />
        <input
          className={inputClass}
          type="password"
          placeholder="Password (8+ characters)"
          value={password}
          onChange={e => setPassword(e.target.value)}
          autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
          required
        />

        {error && <p className="text-sm text-red-400">{error}</p>}
        {message && <p className="text-sm text-silver">{message}</p>}

        <button
          disabled={busy}
          className="w-full rounded-xl bg-crimson py-3 font-bold disabled:opacity-50"
        >
          {busy ? 'Please wait...' : mode === 'signin' ? 'Log in' : 'Sign up'}
        </button>
      </form>

      <button
        onClick={() => {
          setMode(mode === 'signin' ? 'signup' : 'signin')
          setError('')
          setMessage('')
        }}
        className="mt-4 text-sm text-silver underline"
      >
        {mode === 'signin' ? 'New here? Create an account' : 'Already have an account? Log in'}
      </button>
    </section>
  )
}