import { useId, type ReactNode } from 'react'

/** A labelled control with help text, kept out of the label so screen readers say them apart. */
export function Field({ label, hint, className = '', children }: { label: ReactNode; hint: ReactNode; className?: string; children: (props: { id: string; 'aria-describedby': string }) => ReactNode }) {
  const id = useId()
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-describedby': `${id}hint` })}
      <p id={`${id}hint`} className="hint">
        {hint}
      </p>
    </div>
  )
}
