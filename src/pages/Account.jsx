import { useEffect, useState } from 'react'
import { Navigate } from 'react-router'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import MyOrders from '../components/MyOrders'

const inputClass =
  'w-full rounded-xl border border-white/10 bg-panel px-4 py-3 outline-none focus:border-crimson'

export default function Account() {
  const { user, loading, signOut } = useAuth()
  const [displayName, setDisplayName] = useState('')
  const [phone, setPhone] = useState('')
  const [status, setStatus] = useState('')

  const userId = user?.id

  // Load my profile (RLS only returns MY row)
  useEffect(() => {
    if (!userId) return
    supabase
      .from('profiles')
      .select('display_name, phone')
      .eq('id', userId)
      .single()
      .then(({ data, error }) => {
        if (error) {
          setStatus('Could not load your profile.')
          return
        }
        setDisplayName(data.display_name ?? '')
        setPhone(data.phone ?? '')
      })
  }, [userId])

  if (loading) return <p className="text-silver">Loading...</p>
  if (!user) return <Navigate to="/login" replace />

  async function saveProfile(e) {
    e.preventDefault()
    setStatus('Saving...')
    const { error } = await supabase
      .from('profiles')
      .update({ display_name: displayName.trim(), phone: phone.trim() })
      .eq('id', user.id)
    if (error?.code === '23514') {
      // A database check failed: name too long or phone not a phone number
      setStatus('Check your phone number (digits only, e.g. 0241234567).')
      return
    }
    setStatus(error ? 'Could not save. Please try again.' : 'Saved.')
  }

  return (
    <section className="mx-auto max-w-sm">
      <h1 className="text-2xl font-extrabold">My account</h1>
      <p className="mt-1 text-silver">{user.email}</p>

      <form onSubmit={saveProfile} className="mt-6 space-y-3">
        <input
          className={inputClass}
          placeholder="Your name"
          maxLength={100}
          value={displayName}
          onChange={e => setDisplayName(e.target.value)}
        />
        <input
          className={inputClass}
          placeholder="Phone (for delivery)"
          maxLength={20}
          inputMode="tel"
          value={phone}
          onChange={e => setPhone(e.target.value)}
          autoComplete="tel"
        />
        <button className="w-full rounded-xl bg-crimson py-3 font-bold">Save profile</button>
        {status && <p className="text-sm text-silver">{status}</p>}
      </form>

      <MyOrders userId={user.id} />

      <button
        onClick={signOut}
        className="mt-6 flex min-h-11 w-full items-center justify-center rounded-xl border border-fg/15 bg-panel font-semibold text-silver transition-colors hover:border-accent/60 hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        Log out
      </button>
    </section>
  )
}