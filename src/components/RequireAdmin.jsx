import { Navigate, Outlet } from 'react-router'
import { useAuth } from '../context/AuthContext'

// UX ONLY. This decides what to SHOW. The real protection is the database:
// RLS policies and the is_admin() function. Never rely on this alone.
export default function RequireAdmin() {
  const { user, isAdmin, loading } = useAuth()

  if (loading) return <p className="p-6 text-silver">Checking access...</p>
  if (!user) return <Navigate to="/login" replace />
  if (!isAdmin) return <Navigate to="/" replace />

  return <Outlet />
}
