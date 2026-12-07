/** The reason main gave for refusing a `window.quest` call, without Electron's IPC prefix. */
export function ipcError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e)
  return msg.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')
}
