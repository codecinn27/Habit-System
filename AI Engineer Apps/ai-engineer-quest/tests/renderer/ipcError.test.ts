import { describe, expect, it } from 'vitest'
import { ipcError } from '../../src/renderer/src/components/ipcError'

describe('ipcError (AC-15)', () => {
  it("strips Electron's IPC prefix and the inner Error label", () => {
    const e = new Error(
      "Error invoking remote method 'config:use-default-folder': Error: That folder is not writable"
    )
    expect(ipcError(e)).toBe('That folder is not writable')
  })
  it('keeps a message without the prefix as it is', () => {
    expect(ipcError(new Error('Backup not found'))).toBe('Backup not found')
  })
  it('handles a thrown value that is not an Error', () => {
    expect(ipcError('plain text')).toBe('plain text')
  })
})
