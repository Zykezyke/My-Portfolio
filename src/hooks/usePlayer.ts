import { useCallback, useEffect, useState } from 'react'
import { claimName, loadPlayer, type Claim } from '../lib/player'

/**
 * The visitor's username, if they have one. A name that is still unclaimed is claimed now. If someone
 * else has taken it in the meantime, `lost` holds it and the visitor needs a new one.
 */
export function usePlayer() {
  const [player, setPlayer] = useState(loadPlayer)
  const [lost, setLost] = useState<string>()

  useEffect(() => {
    const waiting = loadPlayer()
    if (!waiting || waiting.claimed) return
    let gone = false
    void claimName(waiting.name).then((answer) => {
      if (gone) return
      setPlayer(loadPlayer())
      if (answer === 'taken' || answer === 'invalid') setLost(waiting.name)
    })
    return () => {
      gone = true
    }
  }, [])

  const claim = useCallback(async (name: string): Promise<Claim> => {
    const answer = await claimName(name)
    setPlayer(loadPlayer())
    if (answer === 'ok') setLost(undefined)
    return answer
  }, [])

  return { player, lost, claim }
}
