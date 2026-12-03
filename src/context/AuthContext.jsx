import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [role, setRole] = useState(null) // 'customer' | 'admin' | null

  // 1. Track the login session
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setAuthLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession) // keep this callback simple: no Supabase calls inside it
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  // 2. Load this user's own role (RLS only lets them read their own row)
  const userId = session?.user?.id ?? null
  useEffect(() => {
    if (!userId) {
      setRole(null)
      return
    }
    let cancelled = false
    supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) console.error('Could not load role', error.message)
        setRole(data?.role ?? 'customer') // if anything goes wrong, assume NOT admin
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  const ready = !authLoading && (!userId || role !== null)

  const value = {
    session,
    user: session?.user ?? null,
    role,
    isAdmin: role === 'admin',
    loading: !ready,
    signUp: (email, password, displayName) =>
      supabase.auth.signUp({
        email,
        password,
        options: { data: { display_name: displayName } }, // display name only, never a role
      }),
    signIn: (email, password) => supabase.auth.signInWithPassword({ email, password }),
    signOut: () => supabase.auth.signOut(),
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
