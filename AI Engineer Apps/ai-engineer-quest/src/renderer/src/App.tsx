import { useEffect, type ReactNode } from 'react'
import { useQuest } from './store/quest'
import { Sidebar } from './components/Sidebar'
import { LevelUp, SaveWarning, Toasts } from './components/Overlays'
import { DayReview, ReviewSummaryDialog } from './components/DayReview'
import { Recovery } from './components/Recovery'
import { ChooseFolder } from './components/ChooseFolder'
import { Settings } from './components/Settings'
import { Camp, Soon } from './screens/Placeholders'
import { Habits } from './screens/Habits'
import { EditHabit } from './components/EditHabit'
import { RecordDialogs } from './components/RecordDialogs'
import { Records } from './screens/Records'
import { listedHabits } from '@shared/rules'

function Screen(): ReactNode {
  const screen = useQuest((s) => s.screen)
  switch (screen) {
    case 'camp':
      return <Camp />
    case 'habits':
      return <Habits />
    case 'quests':
      return <Soon title="Quest board" feature="Quest board" />
    case 'records':
      return <Records />
    case 'log':
      return <Soon title="Daily log" feature="Daily log" />
  }
}

export default function App(): ReactNode {
  const phase = useQuest((s) => s.phase)
  const reviewOpen = useQuest((s) => s.reviewOpen)
  const settingsOpen = useQuest((s) => s.settingsOpen)
  const summaryOpen = useQuest((s) => s.reviewSummary !== null)
  // only while the habit is still listed, so a day change can never leave the page locked
  const editing = useQuest(
    (s) =>
      listedHabits(s.data?.habits ?? [], s.today).find((h) => h.id === s.editingHabitId) ?? null
  )
  const recordOpen = useQuest(
    (s) => s.data?.records.some((r) => r.id === s.recordDialog?.id) ?? false
  )
  // A dialog only covers the page visually; `inert` also takes what is behind it out of reach
  // of the keyboard. The Day review (and its summary) outranks Settings (AC-10).
  const reviewBlocks = reviewOpen || summaryOpen

  useEffect(() => {
    void useQuest.getState().boot()
    const { rollover, flush } = useQuest.getState()
    const timer = setInterval(rollover, 60_000)
    const onFocus = (): void => rollover()
    window.addEventListener('focus', onFocus)
    const off = window.quest.onFlushRequest(flush)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', onFocus)
      off()
    }
  }, [])

  if (phase === 'booting' || phase === 'loading' || phase === 'locked')
    return <main className="flex h-full items-center justify-center font-pixel">Loading…</main>
  if (phase === 'needsFolder') return <ChooseFolder />
  if (phase === 'broken') return <Recovery />

  return (
    <div className="flex h-full flex-col">
      <SaveWarning />
      <div
        className="flex min-h-0 flex-1"
        inert={reviewBlocks || settingsOpen || editing !== null || recordOpen}
      >
        <Sidebar />
        <Screen />
      </div>
      <Toasts />
      <LevelUp />
      {/* before the review so the review is drawn on top; stays mounted so nothing typed is lost */}
      {settingsOpen && (
        <div inert={reviewBlocks}>
          <Settings />
        </div>
      )}
      {editing && (
        <div inert={reviewBlocks}>
          <EditHabit habit={editing} />
        </div>
      )}
      {recordOpen && (
        <div inert={reviewBlocks}>
          <RecordDialogs />
        </div>
      )}
      {reviewOpen && <DayReview />}
      <ReviewSummaryDialog />
    </div>
  )
}
