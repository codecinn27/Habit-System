import { useState, type ReactNode } from 'react'
import { useQuest } from '../store/quest'
import { Button, Dialog } from './ui'
import { ipcError } from './ipcError'

/** Recovery dialog (AC-6): nothing is overwritten until you choose. */
export function Recovery(): ReactNode {
  const broken = useQuest((s) => s.broken)!
  const recover = useQuest((s) => s.recover)
  const [err, setErr] = useState<string | null>(null)
  const run = (how: Parameters<typeof recover>[0]): void => {
    recover(how).catch((e: unknown) => setErr(ipcError(e)))
  }
  return (
    <Dialog title="Your data file needs attention">
      <p className="mb-3 text-sm">{broken.reason}</p>
      <p className="mb-3 text-sm text-muted">
        Nothing has been overwritten. Pick a backup to restore (newest first), or start fresh. The
        broken file is kept beside your data first.
      </p>
      <ul className="mb-4 flex flex-col gap-2">
        {broken.backups.map((b) => (
          <li
            key={b}
            className="flex items-center justify-between border-2 border-line bg-card p-2"
          >
            <span className="text-sm">{b}</span>
            <Button onClick={() => run({ restore: b })}>Restore</Button>
          </li>
        ))}
        {broken.backups.length === 0 && <li className="text-sm text-muted">No backups found.</li>}
      </ul>
      {err && (
        <p role="alert" className="mb-3 text-sm text-primary">
          {err}
        </p>
      )}
      <div className="flex justify-between">
        <Button onClick={() => window.close()}>Quit</Button>
        <Button variant="primary" onClick={() => run({ fresh: true })}>
          Start fresh
        </Button>
      </div>
    </Dialog>
  )
}
