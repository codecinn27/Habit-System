import type { QuestData } from './schema'

export interface AppInfo {
  version: string
  isPackaged: boolean
  dataFolder: string | null
  suggestedDataFolder: string
  /** Set when a saved folder could not be found at launch. */
  folderMissing: boolean
}

export type LoadResult =
  | { status: 'ok' | 'new'; data: QuestData; backups: string[] }
  | { status: 'broken'; reason: string; backups: string[] }
  | { status: 'locked' }

export interface SaveResult {
  ok: true
  externalCopy: string | null
  /** The hash of the last `Records.md` written. Main owns it. */
  recordsFile: QuestData['recordsFile']
}

export interface QuestApi {
  getAppInfo(): Promise<AppInfo>
  chooseDataFolder(
    mode: 'first-run' | 'change'
  ): Promise<{ dataFolder: string; hasData: boolean } | null>
  switchDataFolder(mode: 'move' | 'use-existing' | 'first-run'): Promise<{ dataFolder: string }>
  useDefaultDataFolder(): Promise<{ dataFolder: string }>
  loadData(): Promise<LoadResult>
  saveData(data: QuestData): Promise<SaveResult>
  listBackups(): Promise<string[]>
  restoreBackup(name: string): Promise<QuestData>
  startFresh(): Promise<QuestData>
  /** Writes the prompt into `Resume prompts/` under a name main picks. */
  saveResumePrompt(text: string): Promise<{ path: string }>
  openExternal(url: string): Promise<void>
  openDataFolder(): Promise<void>
  copyText(text: string): Promise<void>
  /** Main asks the renderer to save before the window closes; cb resolves true when saved. */
  onFlushRequest(cb: () => Promise<boolean>): () => void
}
