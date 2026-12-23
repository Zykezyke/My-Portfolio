/* Posts embed library files in Markdown as ![alt](media:<id> "caption"). The database reads
   the same pattern to decide which files visitors may open. */

const PATTERN = /media:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/g

export const mediaIdsIn = (body: string) => [...new Set([...body.matchAll(PATTERN)].map((match) => match[1]!))]

export const embedCode = ({ id, alt, caption }: { id: string; alt: string; caption: string }) => {
  const plain = (text: string) => text.replace(/[[\]\\\n]/g, ' ').trim()
  const title = plain(caption).replaceAll('"', '”')
  return `![${plain(alt)}](media:${id}${title ? ` "${title}"` : ''})`
}
