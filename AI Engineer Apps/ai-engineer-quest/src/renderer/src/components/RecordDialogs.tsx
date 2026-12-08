import { useState, type ReactNode } from 'react'
import { draftFrom, type QuestRecord } from '@shared/rules'
import { useQuest } from '../store/quest'
import { RecordFields } from './RecordFields'
import { Button, Dialog } from './ui'

/** Close, then put focus back once the page is no longer inert. */
function useClose(focusId: string): () => void {
  const setDialog = useQuest((s) => s.setRecordDialog)
  return () => {
    setDialog(null)
    requestAnimationFrame(() => document.getElementById(focusId)?.focus())
  }
}

function EditRecord({ record }: { record: QuestRecord }): ReactNode {
  const editRecord = useQuest((s) => s.editRecord)
  const close = useClose(`edit-record-${record.id}`)
  const [draft, setDraft] = useState(() => draftFrom(record))
  const [error, setError] = useState<string | null>(null)

  return (
    <Dialog title="Edit record">
      <form
        noValidate
        className="flex flex-col gap-3"
        onKeyDown={(e) => {
          if (e.key === 'Escape') close()
        }}
        onSubmit={(e) => {
          e.preventDefault()
          const problem = editRecord(record.id, draft)
          if (problem) setError(problem)
          else close()
        }}
      >
        <RecordFields
          draft={draft}
          withXp={record.source === 'quest'}
          onChange={(next) => {
            setDraft(next)
            setError(null)
          }}
        />
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        {record.source === 'quest' && (
          <p className="text-sm text-muted">
            Changing the XP or skill moves the XP you earned. Less XP can lower your level.
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            Save
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

function DeleteRecord({ record }: { record: QuestRecord }): ReactNode {
  const deleteRecord = useQuest((s) => s.deleteRecord)
  const keep = useClose(`delete-record-${record.id}`)
  // the card is gone after deleting, so focus moves to the search box
  const gone = useClose('record-search')

  return (
    <Dialog title="Delete record?">
      <div
        className="flex flex-col gap-3"
        onKeyDown={(e) => {
          if (e.key === 'Escape') keep()
        }}
      >
        <p className="break-words">
          <strong>{record.title}</strong> will be removed for good.
          {record.source === 'quest' &&
            ` Its ${record.xp} XP is taken back and its Done card leaves the quest board.`}
        </p>
        <div className="flex justify-end gap-2">
          <Button type="button" autoFocus onClick={keep}>
            Keep it
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={() => {
              deleteRecord(record.id)
              gone()
            }}
          >
            Delete
          </Button>
        </div>
      </div>
    </Dialog>
  )
}

export function RecordDialogs(): ReactNode {
  const dialog = useQuest((s) => s.recordDialog)
  const record = useQuest((s) => s.data?.records.find((r) => r.id === s.recordDialog?.id))
  if (!dialog || !record) return null
  return dialog.kind === 'edit' ? (
    <EditRecord key={record.id} record={record} />
  ) : (
    <DeleteRecord record={record} />
  )
}
