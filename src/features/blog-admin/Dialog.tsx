import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { explain } from './api'

/** A modal box. The browser keeps focus inside it and closes it on Escape. */
export function Dialog({ title, onClose, wide = false, children }: { title: string; onClose: () => void; wide?: boolean; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const dialog = box.current!
    const before = document.activeElement as HTMLElement | null
    dialog.showModal()
    return () => {
      dialog.close()
      before?.focus?.()
    }
  }, [])
  return (
    <dialog
      ref={box}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      className={`dialog ${wide ? 'dialog-wide' : ''}`}
    >
      <h2 id={id} className="text-4xl leading-none">
        {title}
      </h2>
      {children}
    </dialog>
  )
}

/** Asks before something that visitors will notice or that can't be undone. */
export function Confirm({ title, action, onConfirm, onClose, children }: { title: string; action: string; onConfirm: () => Promise<void> | void; onClose: () => void; children: ReactNode }) {
  const [state, setState] = useState<{ busy: boolean; problem?: string }>({ busy: false })
  const confirm = async () => {
    setState({ busy: true })
    try {
      await onConfirm()
      onClose()
    } catch (error) {
      console.error(error)
      setState({ busy: false, problem: explain(error) })
    }
  }
  return (
    <Dialog title={title} onClose={onClose}>
      <div className="mt-4 space-y-3">{children}</div>
      {state.problem && (
        <p role="alert" className="problem mt-4">
          {state.problem}
        </p>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" className="button button-primary" disabled={state.busy} onClick={() => void confirm()}>
          {action}
        </button>
        <button type="button" className="button" onClick={onClose}>
          Cancel
        </button>
      </div>
    </Dialog>
  )
}
