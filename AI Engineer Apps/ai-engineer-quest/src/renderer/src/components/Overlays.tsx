import type { ReactNode } from 'react'
import { useQuest } from '../store/quest'

export function Toasts(): ReactNode {
  const toasts = useQuest((s) => s.toasts)
  return (
    <div
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex flex-col gap-2"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="toast border-2 border-ink bg-card px-4 py-2 text-sm shadow-[4px_4px_0_#2a1b14]"
        >
          {t.text}
        </div>
      ))}
    </div>
  )
}

export function LevelUp(): ReactNode {
  const level = useQuest((s) => s.levelUp)
  if (level === null) return null
  return (
    <div
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center"
      role="status"
    >
      <div className="levelup border-4 border-ink bg-gold px-10 py-6 text-center">
        <p className="font-pixel text-3xl">LEVEL UP!</p>
        <p className="font-pixel text-lg">Level {level}</p>
      </div>
    </div>
  )
}

export function SaveWarning(): ReactNode {
  const save = useQuest((s) => s.save)
  if (save.kind === 'ok') return null
  const text =
    save.kind === 'retrying'
      ? `Not saved: ${save.reason}. Retrying`
      : `Not saved: the data was rejected (${save.reason}). Your changes stay on screen, but nothing more will be saved until you restart.`
  return (
    <div role="alert" className="bg-primary px-4 py-2 text-center text-sm text-card">
      {text}
    </div>
  )
}
