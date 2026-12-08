import type { QuestData, Skill } from '../schema'
import {
  RECORD_TYPES,
  recordDateLabel,
  skillName,
  sortRecords,
  type QuestRecord
} from '../rules/records'

export type ResumeOutput = QuestData['settings']['resumeOutput']

export const DEFAULT_ROLE = 'AI Engineer at an SME'

export const RESUME_OUTPUTS: Record<ResumeOutput, { chip: string; ask: string }> = {
  bullets: { chip: 'Resume bullets', ask: '3 resume bullets' },
  case: { chip: 'Case study', ask: 'a one page portfolio case study of my strongest project' },
  cover: { chip: 'Cover letter', ask: 'a short cover letter (about 150 words)' },
  linkedin: { chip: 'LinkedIn About', ask: 'a LinkedIn About section (about 120 words)' }
}

const indent = (text: string): string => text.replace(/\r\n?/g, '\n').replaceAll('\n', '\n   ')

/** The prompt to paste into Claude, built from the starred records, newest first. */
export function renderResumePrompt(
  records: readonly QuestRecord[],
  skills: readonly Skill[],
  role: string,
  output: ResumeOutput
): string {
  const { ask } = RESUME_OUTPUTS[output]
  const items = sortRecords(records.filter((r) => r.starred)).map((r, i) =>
    [
      `${i + 1}. ${r.title} (${RECORD_TYPES[r.type]}, ${skillName(skills, r.skillId) ?? 'general'}, ${recordDateLabel(r)})`,
      `   Learned: ${indent(r.learned)}`,
      `   Built: ${indent(r.built || 'Not recorded')}`,
      `   Value: ${indent(r.value || 'Not recorded')}`,
      ...(r.link ? [`   Link: ${r.link}`] : [])
    ].join('\n')
  )
  return [
    `Target role: ${role.trim() || DEFAULT_ROLE}`,
    `Write: ${ask}`,
    '',
    'My records:',
    ...items,
    '',
    `Claude: write ${ask} for the target role from these records. Lead with the business result, then the tools. Do not invent numbers.`
  ].join('\n')
}
