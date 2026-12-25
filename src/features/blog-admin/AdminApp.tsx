import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { createBrowserRouter, NavLink, Outlet, RouterProvider } from 'react-router'
import { useLoad } from '../../hooks/useLoad'
import { supabase } from '../../lib/supabase/client'
import { blogEnabled } from '../../lib/supabase/config'
import '../../styles/blog.css'
import '../../styles/admin.css'
import { Account } from './Account'
import { loadAccess } from './device'
import { Editor } from './Editor'
import { Library } from './Library'
import { Organize } from './Organize'
import { PostList } from './PostList'
import { SecondStep } from './SecondStep'
import { SignIn } from './SignIn'

/** Undefined until the browser's stored session has been read. */
function useSession() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => data.subscription.unsubscribe()
  }, [])
  return session
}

const Message = ({ title, children }: { title: string; children?: React.ReactNode }) => (
  <main className="wrap grid min-h-svh content-center justify-items-start gap-6">
    <h1 className="font-display text-6xl leading-none font-extrabold">{title}</h1>
    {children}
  </main>
)

/** Hides the admin from everyone else. A convenience: the database is what refuses them. */
function Gate() {
  const session = useSession()
  const user = session?.user.id
  const access = useLoad(`access ${user}`, async () => (user ? loadAccess() : 'none'))

  if (session === undefined) return null
  if (!session) return <SignIn />
  if (access.failed)
    return (
      <Message title="Couldn’t check your account">
        <button type="button" className="button button-primary" onClick={access.reload}>
          Try again
        </button>
      </Message>
    )
  if (access.loading) return <Message title="Checking your account…" />
  if (access.data === 'code') return <SecondStep onDone={access.reload} />
  if (access.data !== 'owner')
    return (
      <Message title="This account can’t manage the blog">
        <p>You’re signed in as {session.user.email}, which isn’t the owner’s account.</p>
        <button type="button" className="button button-primary" onClick={() => void supabase.auth.signOut()}>
          Sign out
        </button>
      </Message>
    )
  return (
    <>
      <a href="#main" className="button button-primary fixed top-2 left-2 z-30 not-focus:sr-only">
        Skip to content
      </a>
      <header className="border-b border-divider">
        <div className="wrap flex flex-wrap items-center gap-x-8">
          <span className="py-3 font-display text-2xl font-extrabold">Blog admin</span>
          <nav aria-label="Admin" className="-mx-2 flex flex-wrap">
            {(
              [
                ['/admin/blog', 'Posts'],
                ['/admin/blog/media', 'Media'],
                ['/admin/blog/organize', 'Organize'],
                ['/admin/blog/account', 'Account'],
              ] as const
            ).map(([to, text]) => (
              <NavLink key={to} to={to} end className="admin-tab">
                {text}
              </NavLink>
            ))}
          </nav>
          <a href="/blog" className="text-link py-3 text-base sm:ml-auto">
            See the blog
          </a>
          <a href="/" className="text-link py-3 text-base">
            Portfolio
          </a>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="wrap py-10 pb-24 outline-none">
        <Outlet />
      </main>
    </>
  )
}

const router = createBrowserRouter([
  {
    path: '/admin/blog',
    element: <Gate />,
    children: [
      { index: true, element: <PostList /> },
      { path: 'posts/:id', element: <Editor /> },
      { path: 'media', element: <Library /> },
      { path: 'organize', element: <Organize /> },
      { path: 'account', element: <Account /> },
      { path: '*', element: <p>There’s no page here.</p> },
    ],
  },
])

export default function AdminApp() {
  useEffect(() => {
    document.documentElement.dataset.blade = 'kuregumo'
    document.title = 'Blog admin | Zyke R. Victoria'
  }, [])
  if (!blogEnabled) return <Message title="The blog has no database yet">{<p>Add the Supabase settings described in README.md, then build the site again.</p>}</Message>
  return <RouterProvider router={router} />
}
