import type { ComponentProps, ReactNode } from 'react'
import Markdown, { defaultUrlTransform, type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { ExternalLink } from '../../components/ExternalLink'
import type { Media } from './api'
import { mediaIdsIn } from './mediaRefs'
import { MediaView } from './MediaView'

/** A block's only child when that child is an embed, which then needs no paragraph around it. */
const isEmbed = (node: { children: { type: string; tagName?: string }[] } | undefined) =>
  node?.children.length === 1 && node.children[0]!.tagName === 'img'

const leavesSite = (href: string) => {
  const { origin, protocol } = new URL(href, window.location.href)
  return protocol.startsWith('http') && origin !== window.location.origin
}

/** Links to other sites open in a new tab. Links within this one don't. */
function PostLink({ href = '', children, ...rest }: ComponentProps<'a'>) {
  if (!URL.canParse(href, window.location.href) || !leavesSite(href))
    return (
      <a {...rest} href={href}>
        {children}
      </a>
    )
  return (
    <ExternalLink {...rest} href={href}>
      {children}
    </ExternalLink>
  )
}

/** A post's Markdown. HTML in it is shown as text, never run. */
export function PostBody({ body, media }: { body: string; media: ReadonlyMap<string, Media> }) {
  const heading = (Tag: 'h2' | 'h3' | 'h4') =>
    function Heading({ children }: { children?: ReactNode }) {
      return <Tag>{children}</Tag>
    }
  const components: Components = {
    // The post's title is the page's only h1
    h1: heading('h2'),
    h2: heading('h2'),
    h3: heading('h3'),
    h4: heading('h4'),
    h5: heading('h4'),
    h6: heading('h4'),
    p: ({ node, children }) => (isEmbed(node) ? <>{children}</> : <p>{children}</p>),
    // `node` is the parser's, not an attribute
    a: (props) => {
      const attributes = { ...props }
      delete attributes.node
      return <PostLink {...attributes} />
    },
    // A checklist's boxes only show what is done. Readers can't tick them
    input: ({ checked }) => <input type="checkbox" checked={checked} disabled aria-label={checked ? 'Done' : 'Not done'} />,
    pre: ({ children }) => <pre tabIndex={0}>{children}</pre>,
    table: ({ children }) => (
      <div className="table-scroll" tabIndex={0}>
        <table>{children}</table>
      </div>
    ),
    img: ({ src, alt, title }) => {
      const [id] = mediaIdsIn(String(src ?? ''))
      const item = id && media.get(id)
      if (item) return <MediaView item={item} alt={alt || item.alt} caption={title || item.caption} />
      if (id) return <span className="missing">A file that was here is no longer available.</span>
      // Pictures on other sites would tell that site who is reading, so they become links
      return src ? <PostLink href={String(src)}>{alt || 'Picture on another site'}</PostLink> : null
    },
  }
  return (
    <div className="prose">
      <Markdown remarkPlugins={[remarkGfm]} urlTransform={(url) => (url.startsWith('media:') ? url : defaultUrlTransform(url))} components={components}>
        {body}
      </Markdown>
    </div>
  )
}
