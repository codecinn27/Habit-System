import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'gold'

const styles: Record<Variant, string> = {
  primary: 'bg-primary text-card border-ink',
  secondary: 'bg-card text-ink border-line',
  gold: 'bg-gold text-ink border-ink'
}

export function Button({
  variant = 'secondary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }): ReactNode {
  return (
    <button
      {...props}
      className={`min-h-10 border-2 px-4 font-pixel text-sm disabled:opacity-50 ${styles[variant]} ${className}`}
    />
  )
}

export function Dialog({
  title,
  children,
  label
}: {
  title: string
  children: ReactNode
  label?: string
}): ReactNode {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-ink/60 p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label ?? title}
        className="max-h-full w-full max-w-xl overflow-auto border-4 border-ink bg-panel p-6"
      >
        <h2 className="mb-4 font-pixel text-lg">{title}</h2>
        {children}
      </div>
    </div>
  )
}

export function XpBar({ into, need }: { into: number; need: number }): ReactNode {
  const pct = Math.min(100, Math.round((into / need) * 100))
  return (
    <div>
      <div
        className="h-3 border-2 border-line bg-ink"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={need}
        aria-valuenow={into}
        aria-label="XP into this level"
      >
        <div className="h-full bg-gold" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1 font-pixel text-xs text-gold">
        {into} / {need} XP
      </p>
    </div>
  )
}
