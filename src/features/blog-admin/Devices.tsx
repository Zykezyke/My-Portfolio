import { useState } from 'react'
import { useLoad } from '../../hooks/useLoad'
import { supabase } from '../../lib/supabase/client'

const day = new Intl.DateTimeFormat('en', { dateStyle: 'medium' })

/** The devices that get in with the password alone. Removing one signs it out. */
export function Devices() {
  const [problem, setProblem] = useState('')
  const { data, failed, reload } = useLoad('devices', async () => {
    const { data, error } = await supabase.rpc('trusted_devices')
    if (error) throw error
    return data
  })
  const remove = async (id: string, here: boolean) => {
    setProblem('')
    const { error } = await supabase.rpc('forget_device', { device: id })
    if (error) return setProblem('The device wasn’t removed. Try again.')
    // Its session has ended with it
    if (here) await supabase.auth.signOut({ scope: 'local' })
    else reload()
  }

  return (
    <>
      <h2 className="mt-12 text-3xl leading-none">Remembered devices</h2>
      <p className="mt-4">These only need your password. Remove one you lost or no longer use, and it’s signed out.</p>
      {failed && (
        <p role="alert" className="problem mt-4">
          The list couldn’t be loaded.
        </p>
      )}
      {data?.length === 0 && <p className="mt-4 text-muted">None yet.</p>}
      <ul className="mt-4 divide-y divide-divider">
        {data?.map(({ id, name, used_at, here }) => (
          <li key={id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
            <span>
              {name}
              {here && ' (this one)'}
              <span className="hint block">Last signed in {day.format(new Date(used_at))}</span>
            </span>
            <button type="button" className="button ml-auto" aria-label={`Remove ${name}`} onClick={() => void remove(id, here)}>
              Remove
            </button>
          </li>
        ))}
      </ul>
      {problem && (
        <p role="alert" className="problem mt-4">
          {problem}
        </p>
      )}
    </>
  )
}
