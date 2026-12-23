import { useEffect, useState } from 'react'
import { api } from '../../lib/api.js'

// Keys of the games an administrator switched off. undefined while loading. If it cannot be loaded, every game
// is shown: playing matters more than this list.
export function useGamesOff() {
  const [off, setOff] = useState(undefined)
  useEffect(() => {
    let cancelled = false
    api('/games')
      .then((d) => !cancelled && setOff(d.off))
      .catch(() => !cancelled && setOff([]))
    return () => { cancelled = true }
  }, [])
  return off
}
