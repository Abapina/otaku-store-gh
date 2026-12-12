import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  // The loaded role, tagged with the user it belongs to, so a stale role is never used
  const [loadedRole, setLoadedRole] = useState({ userId: null, role: null })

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
    if (!userId) return
    let cancelled = false
    supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) console.error('Could not load role', error.message)
        // if anything goes wrong, assume NOT admin
        setLoadedRole({ userId, role: data?.role ?? 'customer' })
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  // 'customer' | 'admin' | null (null = logged out, or still loading for this user)
  const role = userId && loadedRole.userId === userId ? loadedRole.role : null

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
    // Sends the browser to Google, then back to /login, which forwards to /account.
    // New Google users get a profile and the 'customer' role from the signup trigger.
    signInWithGoogle: () =>
      supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/login` },
      }),
    // Always "succeeds" from the customer's point of view (see Login), so nobody
    // can use it to find out which emails have accounts.
    requestPasswordReset: email =>
      supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      }),
    updatePassword: password => supabase.auth.updateUser({ password }),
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
