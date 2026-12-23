import { useState, type FormEvent } from 'react'
import { useLoad } from '../../hooks/useLoad'
import { supabase } from '../../lib/supabase/client'
import { Field } from './Field'

export function Account() {
  const [message, setMessage] = useState<{ bad: boolean; text: string } | null>(null)
  const { data: email } = useLoad('email', async () => (await supabase.auth.getSession()).data.session?.user.email)

  const changePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    if (data.get('password') !== data.get('again')) return setMessage({ bad: true, text: 'The two passwords don’t match.' })
    const { error } = await supabase.auth.updateUser({ password: String(data.get('password')) })
    if (error) return setMessage({ bad: true, text: error.code === 'same_password' ? 'That’s already your password.' : error.code === 'weak_password' ? 'Use at least 12 characters.' : 'The password wasn’t changed. Sign out, sign in again, then try once more.' })
    form.reset()
    setMessage({ bad: false, text: 'Password changed.' })
  }

  return (
    <div className="max-w-md">
      <h1 className="admin-title">Account</h1>
      <p className="mt-4 text-muted">Signed in{email && ` as ${email}`}.</p>
      <form onSubmit={(event) => void changePassword(event)} className="mt-8 space-y-5">
        <h2 className="text-3xl leading-none">Change your password</h2>
        <Field label="New password" hint="At least 12 characters.">{(props) => <input {...props} type="password" name="password" autoComplete="new-password" minLength={12} required />}</Field>
        <label className="field">
          New password again
          <input type="password" name="again" autoComplete="new-password" minLength={12} required />
        </label>
        {message && (
          <p role={message.bad ? 'alert' : 'status'} className={message.bad ? 'problem' : ''}>
            {message.text}
          </p>
        )}
        <button type="submit" className="button">
          Change password
        </button>
      </form>
      <h2 className="mt-12 text-3xl leading-none">Sign out</h2>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" className="button" onClick={() => void supabase.auth.signOut({ scope: 'local' })}>
          Sign out here
        </button>
        <button type="button" className="button" onClick={() => void supabase.auth.signOut({ scope: 'global' })}>
          Sign out on every device
        </button>
      </div>
    </div>
  )
}
