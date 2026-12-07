import { useState, type ReactNode } from 'react'
import { gameDay } from '@shared/rules'
import { useQuest } from '../store/quest'
import { Button, Dialog } from './ui'
import { ipcError } from './ipcError'

export function Settings(): ReactNode {
  const info = useQuest((s) => s.info)!
  const data = useQuest((s) => s.data)!
  const close = (): void => useQuest.getState().setSettingsOpen(false)
  const setResetHour = useQuest((s) => s.setResetHour)
  const flush = useQuest((s) => s.flush)
  const loadFolder = useQuest((s) => s.loadFolder)
  const toast = useQuest((s) => s.toast)

  const [hour, setHour] = useState(data.settings.dayResetHour)
  const [backups, setBackups] = useState<string[] | null>(null)
  const [pending, setPending] = useState<{ dataFolder: string; hasData: boolean } | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const endsToday = (h: number): boolean => gameDay(new Date(), h) !== useQuest.getState().today

  const change = async (): Promise<void> => {
    try {
      setErr(null)
      await flush()
      setPending(await window.quest.chooseDataFolder('change'))
    } catch (e) {
      setErr(ipcError(e))
    }
  }
  const switchTo = async (mode: 'move' | 'use-existing'): Promise<void> => {
    try {
      await window.quest.switchDataFolder(mode)
      close()
      await loadFolder()
    } catch (e) {
      setErr(ipcError(e))
    }
  }
  const restore = async (name: string): Promise<void> => {
    try {
      await flush()
      await window.quest.restoreBackup(name)
      close()
      await loadFolder()
      toast(`Restored ${name}`)
    } catch (e) {
      setErr(ipcError(e))
    }
  }

  return (
    <Dialog title="Settings">
      <section className="mb-5">
        <h3 className="font-pixel text-sm">Data folder</h3>
        <p className="my-1 border-2 border-line bg-card p-2 text-sm break-all">{info.dataFolder}</p>
        <div className="flex gap-2">
          <Button onClick={() => void window.quest.openDataFolder()}>Open folder</Button>
          <Button onClick={change}>Change</Button>
        </div>
        {pending && (
          <div className="mt-2 border-2 border-line bg-card p-2 text-sm">
            <p className="mb-2 break-all">{pending.dataFolder}</p>
            {pending.hasData ? (
              <Button variant="primary" onClick={() => switchTo('use-existing')}>
                Use the data in that folder
              </Button>
            ) : (
              <Button variant="primary" onClick={() => switchTo('move')}>
                Move my data
              </Button>
            )}
          </div>
        )}
      </section>

      <section className="mb-5">
        <h3 className="font-pixel text-sm">Day starts at</h3>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 text-sm">
            Hour (0 to 23)
            <input
              type="number"
              min={0}
              max={23}
              value={hour}
              onChange={(e) =>
                setHour(Math.min(23, Math.max(0, Math.floor(Number(e.target.value) || 0))))
              }
              className="h-10 w-20 border-2 border-line bg-card px-2"
            />
          </label>
          <Button
            disabled={hour === data.settings.dayResetHour}
            onClick={() => {
              if (
                endsToday(hour) &&
                !window.confirm('This would end today right away. Change it anyway?')
              )
                return
              setResetHour(hour)
            }}
          >
            Save
          </Button>
        </div>
        <p className="mt-1 text-xs text-muted">Applies at the next day check, within a minute.</p>
      </section>

      <section className="mb-5">
        <h3 className="font-pixel text-sm">Backups</h3>
        {backups === null ? (
          <Button
            onClick={() =>
              window.quest.listBackups().then(setBackups, (e: unknown) => setErr(ipcError(e)))
            }
          >
            Restore a backup
          </Button>
        ) : backups.length === 0 ? (
          <p className="text-sm text-muted">
            No backups yet. The first one appears after your first full day of use.
          </p>
        ) : (
          <ul className="flex flex-col gap-1">
            {backups.map((b) => (
              <li
                key={b}
                className="flex items-center justify-between border-2 border-line bg-card p-2 text-sm"
              >
                {b}
                <Button onClick={() => restore(b)}>Restore</Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {err && (
        <p role="alert" className="mb-3 text-sm text-primary">
          {err}
        </p>
      )}
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted">Version {info.version}</span>
        <Button variant="primary" onClick={close}>
          Close
        </Button>
      </div>
    </Dialog>
  )
}
