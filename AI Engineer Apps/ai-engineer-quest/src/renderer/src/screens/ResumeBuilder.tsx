import { useEffect, useRef, useState, type ReactNode } from 'react'
import { renderResumePrompt, RESUME_OUTPUTS, type ResumeOutput } from '@shared/markdown/resume'
import { useQuest } from '../store/quest'
import { Button } from '../components/ui'
import { ipcError } from '../components/ipcError'

export function ResumeBuilder(): ReactNode {
  const records = useQuest((s) => s.data!.records)
  const skills = useQuest((s) => s.data!.skills)
  const role = useQuest((s) => s.data!.settings.resumeRole)
  const output = useQuest((s) => s.data!.settings.resumeOutput)
  const setRole = useQuest((s) => s.setResumeRole)
  const setOutput = useQuest((s) => s.setResumeOutput)
  const toast = useQuest((s) => s.toast)
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const starred = records.filter((r) => r.starred).length
  const prompt = starred > 0 ? renderResumePrompt(records, skills, role, output) : ''

  async function copy(): Promise<void> {
    try {
      await window.quest.copyText(prompt)
      setCopied(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(false), 2000)
    } catch (e) {
      toast(`Not copied: ${ipcError(e)}`)
    }
  }

  async function save(): Promise<void> {
    try {
      const { path } = await window.quest.saveResumePrompt(prompt)
      toast(`Saved ${path.split(/[\\/]/).pop()}`)
    } catch (e) {
      toast(`Not saved: ${ipcError(e)}`)
    }
  }

  return (
    <aside
      aria-labelledby="resume-title"
      className="flex min-w-0 flex-[1_1_340px] flex-col gap-3 border-[3px] border-ink bg-panel p-4"
    >
      <h2 id="resume-title" className="font-pixel text-lg">
        Resume builder
      </h2>
      <p className="text-sm text-muted">
        Uses your {starred} starred {starred === 1 ? 'record' : 'records'}. Copy the block and paste
        it into Claude.
      </p>
      <label className="flex flex-col gap-1 text-sm text-muted">
        Target role
        <input
          value={role}
          maxLength={200}
          onChange={(e) => setRole(e.target.value)}
          className="h-11 border-2 border-ink bg-card px-2.5 text-base text-ink"
        />
      </label>
      <div role="group" aria-label="What Claude should write" className="flex flex-wrap gap-1.5">
        {(Object.keys(RESUME_OUTPUTS) as ResumeOutput[]).map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={output === id}
            onClick={() => setOutput(id)}
            className={`min-h-10 border-2 border-ink px-3 text-sm ${
              output === id ? 'bg-ink text-page' : 'bg-card text-ink'
            }`}
          >
            {RESUME_OUTPUTS[id].chip}
          </button>
        ))}
      </div>
      {prompt ? (
        <pre
          tabIndex={0}
          aria-label="Prompt preview"
          className="max-h-96 overflow-auto bg-ink p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-page"
        >
          {prompt}
        </pre>
      ) : (
        <p className="border-2 border-dashed border-line p-6 text-center text-muted">
          Star a few records first.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="primary"
          className="flex-[1_1_160px]"
          disabled={!prompt}
          onClick={() => void copy()}
        >
          <span aria-live="polite">{copied ? 'Copied!' : 'Copy for Claude'}</span>
        </Button>
        <Button className="flex-[1_1_120px]" disabled={!prompt} onClick={() => void save()}>
          Save as .md
        </Button>
      </div>
    </aside>
  )
}
