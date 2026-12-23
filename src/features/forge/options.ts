/* The two switches on the question screen, remembered in the visitor's browser. */

export const optionNames = ['hints', 'live'] as const
export type Option = (typeof optionNames)[number]
export type Options = Record<Option, boolean>

const key = (option: Option) => `forge-${option}`

export const loadOptions = (): Options => {
  const on = (option: Option) => {
    try {
      return localStorage.getItem(key(option)) === 'on'
    } catch {
      return false
    }
  }
  return { hints: on('hints'), live: on('live') }
}

export const saveOption = (option: Option, on: boolean) => {
  try {
    localStorage.setItem(key(option), on ? 'on' : 'off')
  } catch {
    // It still applies until the page is closed
  }
}
