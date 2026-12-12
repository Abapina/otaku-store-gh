import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../context/AuthContext'
import { newPasswordProblem } from '../lib/password'

const inputClass =
  'w-full rounded-xl border border-white/10 bg-panel px-4 py-3 outline-none focus:border-crimson'

// The "set a new password" link in the reset email opens this page. Supabase
// reads the one-time code in the link and signs the person in for this purpose
// only; without a valid link there is no session and nothing can be changed.
export default function ResetPassword() {
  const { user, loading, updatePassword } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (loading) return <p className="text-silver">Loading...</p>

  if (!user) {
    return (
      <section className="mx-auto max-w-sm">
        <h1 className="text-2xl font-extrabold">Link expired</h1>
        <p className="mt-2 text-silver">
          This password link has expired or was already used. Ask for a new one on the log in page.
        </p>
        <Link to="/login" className="mt-6 inline-block text-accent underline">
          Go to log in
        </Link>
      </section>
    )
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    const problem = newPasswordProblem(password)
    if (problem) return setError(problem)
    if (password !== confirm) return setError('Passwords do not match.')
    setBusy(true)
    const { error } = await updatePassword(password)
    setBusy(false)
    if (error) {
      setError(
        error.code === 'weak_password'
          ? 'That password is too weak or has appeared in a data leak. Choose another.'
          : 'Could not change your password. Ask for a new link and try again.',
      )
      return
    }
    navigate('/account', { replace: true })
  }

  return (
    <section className="mx-auto max-w-sm">
      <h1 className="text-2xl font-extrabold">Set a new password</h1>
      <p className="mt-1 text-silver">{user.email}</p>
      <form onSubmit={handleSubmit} className="mt-6 space-y-3">
        <input
          className={inputClass}
          type="password"
          placeholder="New password (8+ characters, a letter and a number)"
          value={password}
          onChange={e => setPassword(e.target.value)}
          autoComplete="new-password"
          required
        />
        <input
          className={inputClass}
          type="password"
          placeholder="Confirm new password"
          value={confirm}
          onChange={e => setConfirm(e.target.value)}
          autoComplete="new-password"
          required
        />
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button disabled={busy} className="w-full rounded-xl bg-crimson py-3 font-bold disabled:opacity-50">
          {busy ? 'Please wait...' : 'Save new password'}
        </button>
      </form>
    </section>
  )
}
