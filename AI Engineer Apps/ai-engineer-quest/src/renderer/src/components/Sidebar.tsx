import type { ReactNode } from 'react'
import { dayLabel } from '@shared/rules'
import { useProgress, useQuest, useStreak, type Screen } from '../store/quest'
import { XpBar } from './ui'

const NAV: { id: Screen; label: string }[] = [
  { id: 'camp', label: 'Camp' },
  { id: 'habits', label: 'Habits' },
  { id: 'quests', label: 'Quest board' },
  { id: 'records', label: 'Records' },
  { id: 'log', label: 'Daily log' }
]

export function Sidebar(): ReactNode {
  const { level, rank, into, need } = useProgress()
  const streak = useStreak()
  const today = useQuest((s) => s.today)
  const screen = useQuest((s) => s.screen)
  const pulse = useQuest((s) => s.xpPulse)
  const setScreen = useQuest((s) => s.setScreen)
  const setSettingsOpen = useQuest((s) => s.setSettingsOpen)

  return (
    <aside className="flex w-60 shrink-0 flex-col bg-ink p-4 text-page" aria-label="Sidebar">
      <div className="flex flex-col items-center gap-2 border-2 border-line/40 p-3">
        {/* key restarts the hop each time XP is gained */}
        <div
          key={pulse}
          className={`sprite hero ${pulse > 0 ? 'hop' : ''}`}
          role="img"
          aria-label="Your character"
        />
        <p className="font-pixel text-base">LV {level}</p>
        <p className="text-center text-sm">{rank}</p>
        <div className="w-full">
          <XpBar into={into} need={need} />
        </div>
        <p className="font-pixel text-xs" aria-label={`Streak ${streak} days`}>
          🔥 {streak} day streak
        </p>
        <p className="text-sm text-line">{today ? dayLabel(today) : ''}</p>
      </div>

      <nav className="mt-4 flex flex-1 flex-col gap-1" aria-label="Screens">
        {NAV.map((n) => (
          <button
            key={n.id}
            onClick={() => setScreen(n.id)}
            aria-current={screen === n.id ? 'page' : undefined}
            className={`min-h-10 px-3 text-left font-pixel text-sm ${
              screen === n.id ? 'bg-page text-ink' : 'text-page hover:bg-page/10'
            }`}
          >
            {n.label}
          </button>
        ))}
      </nav>

      <button
        onClick={() => setSettingsOpen(true)}
        className="min-h-10 border-2 border-line/40 px-3 text-left font-pixel text-sm text-page hover:bg-page/10"
      >
        Settings
      </button>
    </aside>
  )
}
