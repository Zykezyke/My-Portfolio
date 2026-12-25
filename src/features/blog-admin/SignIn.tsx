import { useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase/client'

export function SignIn() {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ bad: boolean; text: string } | null>(null)
  const [email, setEmail] = useState('')

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const password = String(new FormData(event.currentTarget).get('password'))
    setBusy(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setBusy(false)
    if (error) setMessage({ bad: true, text: error.status === 400 ? 'That email and password don’t match an account.' : error.status === 429 ? 'Too many tries. Wait a few minutes, then try again.' : 'Couldn’t sign in. Check your connection and try again.' })
  }
  const forgot = async () => {
    if (!email) return setMessage({ bad: true, text: 'Enter your email first.' })
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/admin/blog/account` })
    setMessage(error ? { bad: true, text: 'The email couldn’t be sent. Try again in a minute.' } : { bad: false, text: 'If that account exists, a reset link is on its way.' })
  }

  return (
    <main className="wrap grid min-h-svh content-center">
      <form onSubmit={(event) => void submit(event)} className="w-full max-w-sm space-y-6">
        <h1 className="font-display text-6xl leading-none font-extrabold">Sign in to the blog</h1>
        <label className="field">
          Email
          <input type="email" name="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label className="field">
          Password
          <input type="password" name="password" autoComplete="current-password" required />
        </label>
        {message && (
          <p role={message.bad ? 'alert' : 'status'} className={message.bad ? 'problem' : ''}>
            {message.text}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <button type="submit" className="button button-primary" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
          <button type="button" className="text-link min-h-11" onClick={() => void forgot()}>
            Forgot your password?
          </button>
        </div>
        <p>
          <a href="/blog" className="text-link">
            Back to the blog
          </a>
        </p>
      </form>
    </main>
  )
}
