import { useState, type FormEvent } from 'react'
import { useLoad } from '../../hooks/useLoad'
import { supabase } from '../../lib/supabase/client'
import { enterCode, rememberDevice, wrongCode } from './device'
import { Field } from './Field'

/** The input for a code, which phones and password managers can fill in. */
export const CodeField = ({ hint }: { hint: string }) => (
  <Field label="Code from your authenticator app" hint={hint}>
    {(props) => <input {...props} type="text" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" title="Six digits" required />}
  </Field>
)

/** Between the password and the admin, on a device that isn't remembered. The first time, it sets up the authenticator app. */
export function SecondStep({ onDone }: { onDone: () => void }) {
  const factors = useLoad('factors', async () => {
    const { data, error } = await supabase.auth.mfa.listFactors()
    if (error) throw error
    return data
  })
  const [app, setApp] = useState<{ id: string; qr: string; secret: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  const setUp = async () => {
    setBusy(true)
    setProblem('')
    // Left over from a set-up that wasn't finished
    for (const old of factors.data?.all.filter(({ status }) => status === 'unverified') ?? []) await supabase.auth.mfa.unenroll({ factorId: old.id })
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', issuer: 'Zyke’s blog admin' })
    setBusy(false)
    if (error) return setProblem('The set-up couldn’t start. Reload the page and try again.')
    setApp({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret })
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const code = String(form.get('code'))
    setBusy(true)
    setProblem('')
    try {
      const { error } = app ? await supabase.auth.mfa.challengeAndVerify({ factorId: app.id, code: code.replace(/\s/g, '') }) : await enterCode(code)
      if (error) return setProblem(wrongCode(error))
      // Being let in matters more than being remembered
      if (form.get('remember')) await rememberDevice().catch(console.error)
      onDone()
    } catch {
      setProblem('Couldn’t check the code. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  const ready = Boolean(factors.data?.totp.length)
  return (
    <main className="wrap grid min-h-svh content-center py-10">
      <div className="w-full max-w-md space-y-6">
        <h1 className="font-display text-6xl leading-none font-extrabold">{ready || factors.loading ? 'One more step' : 'Protect your login'}</h1>
        {factors.failed && (
          <>
            <p role="alert" className="problem">
              Couldn’t check your account.
            </p>
            <button type="button" className="button button-primary" onClick={factors.reload}>
              Try again
            </button>
          </>
        )}
        {factors.data && !ready && !app && (
          <>
            <p>From now on, a new device needs a code from an authenticator app, such as Google Authenticator, after your password. You enter it once, and the device is remembered.</p>
            <button type="button" className="button button-primary" disabled={busy} onClick={() => void setUp()}>
              Set it up
            </button>
          </>
        )}
        {app && (
          <>
            <p>Scan this with the app. On the same phone, copy the key into the app instead.</p>
            <img src={app.qr} alt="QR code for the authenticator app" width={200} height={200} className="rounded bg-[#fff] p-3" />
            <p>
              Key: <code className="break-all select-all">{app.secret}</code>
            </p>
          </>
        )}
        {(ready || app) && (
          <form onSubmit={(event) => void submit(event)} className="space-y-5">
            <CodeField hint="Six digits. They change every 30 seconds." />
            <label className="flex min-h-11 items-center gap-3">
              <input type="checkbox" name="remember" defaultChecked className="size-5" />
              Remember this device
            </label>
            <button type="submit" className="button button-primary" disabled={busy}>
              {busy ? 'Checking…' : 'Continue'}
            </button>
          </form>
        )}
        {problem && (
          <p role="alert" className="problem">
            {problem}
          </p>
        )}
        <button type="button" className="text-link min-h-11" onClick={() => void supabase.auth.signOut({ scope: 'local' })}>
          Sign out
        </button>
      </div>
    </main>
  )
}
