// The password rules for NEW passwords (sign up and reset). Supabase enforces
// the same rules on its side (Authentication settings), so this check only
// gives a friendly message sooner; it is not the protection itself.
// Existing passwords are never checked here, so older accounts can still log in.
export function newPasswordProblem(password) {
  if (password.length < 8) return 'Password must be at least 8 characters.'
  if (!/[a-z]/i.test(password) || !/[0-9]/.test(password)) {
    return 'Password must include at least one letter and one number.'
  }
  return ''
}
