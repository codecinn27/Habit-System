import { useState, type ReactNode } from 'react'
import { useQuest } from '../store/quest'
import { Button } from './ui'
import { ipcError } from './ipcError'

/** First run of a packaged build, or a saved folder that is gone (AC-1). */
export function ChooseFolder(): ReactNode {
  const info = useQuest((s) => s.info)!
  const loadFolder = useQuest((s) => s.loadFolder)
  const [err, setErr] = useState<string | null>(null)
  const [picked, setPicked] = useState<{ dataFolder: string; hasData: boolean } | null>(null)

  // Main can refuse any of these (AC-15): always show why instead of failing silently.
  const run = async (fn: () => Promise<void>): Promise<void> => {
    try {
      setErr(null)
      await fn()
    } catch (e) {
      setErr(ipcError(e))
    }
  }
  const pick = (): Promise<void> =>
    run(async () => setPicked(await window.quest.chooseDataFolder('first-run')))
  const useIt = (): Promise<void> =>
    run(async () => {
      await window.quest.switchDataFolder('first-run')
      await loadFolder()
    })
  const useSuggested = (): Promise<void> =>
    run(async () => {
      await window.quest.useDefaultDataFolder()
      await loadFolder()
    })

  return (
    <main className="flex h-full items-center justify-center p-8">
      <div className="max-w-xl border-4 border-ink bg-panel p-8">
        <h1 className="mb-3 font-pixel text-xl">Choose your data folder</h1>
        {info.folderMissing && (
          <p role="alert" className="mb-3 text-primary">
            Data folder not found. If you renamed it or the drive is offline, pick it again.
          </p>
        )}
        <p className="mb-4 text-muted">
          Your habits, quests and logs are saved here as plain files, so Obsidian can read them too.
        </p>
        {picked && (
          <p className="mb-4 border-2 border-line bg-card p-2 text-sm">
            {picked.dataFolder} {picked.hasData ? '(already has your data)' : ''}
          </p>
        )}
        {err && (
          <p role="alert" className="mb-3 text-primary">
            {err}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          {picked ? (
            <Button variant="primary" onClick={useIt}>
              Use this folder
            </Button>
          ) : (
            <Button variant="primary" onClick={useSuggested}>
              Use {info.suggestedDataFolder}
            </Button>
          )}
          <Button onClick={pick}>Pick another folder</Button>
        </div>
      </div>
    </main>
  )
}
