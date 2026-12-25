import { useState, type FormEvent } from 'react'
import { useLoad } from '../../hooks/useLoad'
import { supabase } from '../../lib/supabase/client'
import { enterCode, wrongCode } from './device'
import { Devices } from './Devices'
import { Field } from './Field'
import { CodeField } from './SecondStep'

export function Account() {
  const [message, setMessage] = useState<{ bad: boolean; text: string } | null>(null)
  // A remembered device gets in without a code, but a new password always takes one
  const [askCode, setAskCode] = useState(false)
  const { data: email } = useLoad('email', async () => (await supabase.auth.getSession()).data.session?.user.email)

  const changePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    if (data.get('password') !== data.get('again')) return setMessage({ bad: true, text: 'The two passwords don’t match.' })
    if (askCode) {
      const answer = await enterCode(String(data.get('code'))).catch((error: Error) => ({ error }))
      if (answer.error) return setMessage({ bad: true, text: wrongCode(answer.error) })
    }
    const { error } = await supabase.auth.updateUser({ password: String(data.get('password')) })
    if (error?.code === 'insufficient_aal') {
      setAskCode(true)
      return setMessage({ bad: true, text: 'Enter a code from your authenticator app too, then try again.' })
    }
    if (error) return setMessage({ bad: true, text: error.code === 'same_password' ? 'That’s already your password.' : error.code === 'weak_password' ? 'Use at least 12 characters.' : 'The password wasn’t changed. Sign out, sign in again, then try once more.' })
    form.reset()
    setAskCode(false)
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
        {askCode && <CodeField hint="Six digits." />}
        {message && (
          <p role={message.bad ? 'alert' : 'status'} className={message.bad ? 'problem' : ''}>
            {message.text}
          </p>
        )}
        <button type="submit" className="button">
          Change password
        </button>
      </form>
      <Devices />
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
