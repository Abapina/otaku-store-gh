import { useEffect, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { useAuth } from '../context/AuthContext'
import { newPasswordProblem } from '../lib/password'

// Where to go after logging in survives the trip to Google and back here
const NEXT_KEY = 'otaku-login-next'

// Only same-site paths like "/checkout". Never "//evil.com" or "https://...",
// so a crafted link cannot send people to another website after they log in.
function safeNext(value) {
  return typeof value === 'string' && /^\/(?![/\\])/.test(value) ? value : null
}

const inputClass =
  'w-full rounded-xl border border-white/10 bg-panel px-4 py-3 outline-none focus:border-crimson'

export default function Login() {
  const { user, loading, signIn, signUp, signInWithGoogle, requestPasswordReset } = useAuth()
  const [mode, setMode] = useState('signin') // 'signin' | 'signup'
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  // If Google sign-in failed, Supabase sends the user back here with the reason in the URL
  const [error, setError] = useState(oauthErrorFromUrl)
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))

  // Once logged in, forget the saved destination (it has been used)
  useEffect(() => {
    if (user) sessionStorage.removeItem(NEXT_KEY)
  }, [user])

  // Already logged in? Go back where you came from, or to the account page.
  if (!loading && user) {
    const destination = next ?? safeNext(sessionStorage.getItem(NEXT_KEY)) ?? '/account'
    return <Navigate to={destination} replace />
  }

  async function handleGoogle() {
    setError('')
    setMessage('')
    setBusy(true)
    if (next) sessionStorage.setItem(NEXT_KEY, next)
    else sessionStorage.removeItem(NEXT_KEY)
    const { error } = await signInWithGoogle() // on success the browser leaves this page
    if (error) {
      setError('Could not start Google sign-in. Please try again.')
      setBusy(false)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setMessage('')
    // Rules apply to NEW passwords only, so older accounts can still log in
    const problem = mode === 'signup' ? newPasswordProblem(password) : ''
    if (problem) {
      setError(problem)
      return
    }
    if (mode === 'signup' && password !== confirmPassword) {
      setError('Passwords do not match.')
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

  async function handleForgot() {
    setError('')
    setMessage('')
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Type your email address above first, then tap "Forgot password?".')
      return
    }
    setBusy(true)
    await requestPasswordReset(email.trim())
    setBusy(false)
    // The same message whether or not the email has an account
    setMessage('If an account uses that email, we have sent it a link to set a new password.')
  }

  return (
    <section className="mx-auto max-w-sm">
      <h1 className="text-2xl font-extrabold">
        {mode === 'signin' ? 'Log in' : 'Create your account'}
      </h1>

      <button
        type="button"
        onClick={handleGoogle}
        disabled={busy}
        className="mt-6 flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-white/10 bg-white py-3 font-semibold text-gray-900 disabled:opacity-50"
      >
        <GoogleLogo />
        Continue with Google
      </button>

      <p className="mt-2 text-center text-xs text-silver">
        See how we use your details in our{' '}
        <Link to="/privacy" className="underline">
          privacy policy
        </Link>
        .
      </p>

      <div className="mt-6 flex items-center gap-3 text-xs uppercase tracking-widest text-silver">
        <span className="h-px flex-1 bg-line" />
        or use email
        <span className="h-px flex-1 bg-line" />
      </div>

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
          placeholder={mode === 'signup' ? 'Password (8+ characters, a letter and a number)' : 'Password'}
          value={password}
          onChange={e => setPassword(e.target.value)}
          autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
          required
        />
        {mode === 'signup' && (
          <input
            className={inputClass}
            type="password"
            placeholder="Confirm password"
            value={confirmPassword}
            onChange={e => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
            required
          />
        )}

        {error && <p className="text-sm text-red-400">{error}</p>}
        {message && <p className="text-sm text-silver">{message}</p>}

        <button
          disabled={busy}
          className="w-full rounded-xl bg-crimson py-3 font-bold disabled:opacity-50"
        >
          {busy ? 'Please wait...' : mode === 'signin' ? 'Log in' : 'Sign up'}
        </button>
      </form>

      {mode === 'signin' && (
        <button
          type="button"
          onClick={handleForgot}
          disabled={busy}
          className="mt-4 block text-sm text-silver underline disabled:opacity-50"
        >
          Forgot password?
        </button>
      )}

      <button
        onClick={() => {
          setMode(mode === 'signin' ? 'signup' : 'signin')
          setError('')
          setMessage('')
          setConfirmPassword('')
        }}
        className="mt-4 text-sm text-silver underline"
      >
        {mode === 'signin' ? 'New here? Create an account' : 'Already have an account? Log in'}
      </button>
    </section>
  )
}

function oauthErrorFromUrl() {
  const query = new URLSearchParams(window.location.search)
  const hash = new URLSearchParams(window.location.hash.slice(1))
  const reason = query.get('error_description') ?? hash.get('error_description')
  return reason ? `Google sign-in failed: ${reason}` : ''
}

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}
