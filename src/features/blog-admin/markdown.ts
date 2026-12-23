/** Text with its selection, before and after a formatting button is pressed. */
export interface Selection {
  text: string
  from: number
  to: number
}

/** Puts marks around the selection, or takes them off if they are already there. */
export const wrap = ({ text, from, to }: Selection, mark: string, end = mark, sample = 'text'): Selection => {
  const n = mark.length
  if (from >= n && text.slice(from - n, from) === mark && text.slice(to, to + end.length) === end)
    return { text: text.slice(0, from - n) + text.slice(from, to) + text.slice(to + end.length), from: from - n, to: to - n }
  const inner = text.slice(from, to) || sample
  return { text: text.slice(0, from) + mark + inner + end + text.slice(to), from: from + n, to: from + n + inner.length }
}

/** Starts every selected line with a mark, or takes it off if they all have it. */
export const prefix = ({ text, from, to }: Selection, mark: string | ((line: number) => string)): Selection => {
  const start = text.lastIndexOf('\n', from - 1) + 1
  const stop = text.indexOf('\n', to)
  const end = stop < 0 ? text.length : stop
  const markFor = typeof mark === 'string' ? () => mark : mark
  const lines = text.slice(start, end).split('\n')
  const has = lines.every((line, i) => line.startsWith(markFor(i)))
  const next = lines.map((line, i) => (has ? line.slice(markFor(i).length) : markFor(i) + line)).join('\n')
  return { text: text.slice(0, start) + next + text.slice(end), from: start, to: start + next.length }
}

/** Inserts a block on lines of its own, with a blank line either side. */
export const block = ({ text, from, to }: Selection, content: string): Selection => {
  const before = text.slice(0, from).replace(/\n*$/, '')
  const after = text.slice(to).replace(/^\n*/, '')
  const head = before ? `${before}\n\n` : ''
  const at = head.length + content.length
  return { text: `${head}${content}\n\n${after}`, from: at + 2, to: at + 2 }
}
