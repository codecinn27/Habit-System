import { app, BrowserWindow, dialog, ipcMain, session, shell, clipboard } from 'electron'
import { basename, dirname, join } from 'path'
import { promises as fs } from 'fs'
import { is, electronApp } from '@electron-toolkit/utils'
import log from 'electron-log/main'
import { z } from 'zod'
import type { AppInfo } from '../shared/ipc'
import { MIN_H, MIN_W, onScreen, readConfig, writeConfig, type Config } from './config'
import { DataStore } from './store'
import { exists } from './fsutil'

log.initialize()
log.errorHandler.startCatching()

const CSP =
  "default-src 'self'; img-src 'self' data: https://i.ytimg.com; style-src 'self' 'unsafe-inline'; script-src 'self'"

let config: Config
let store: DataStore | null = null
let pendingFolder: string | null = null
let folderMissing = false
let win: BrowserWindow | null = null
let allowClose = false

/** The project folder, even when started as `electron out/main/index.js`. */
function projectRoot(): string {
  const p = app.getAppPath()
  return basename(p) === 'main' && basename(dirname(p)) === 'out' ? dirname(dirname(p)) : p
}
const devDefaultFolder = (): string => join(projectRoot(), '..', 'Quest data')
const suggestedFolder = (): string =>
  app.isPackaged ? join(app.getPath('documents'), 'AI Engineer Quest') : devDefaultFolder()

// ---- single instance (AC-12) ----
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (win) {
      if (win.isMinimized()) win.restore()
      win.focus()
    }
  })
  void boot()
}

async function boot(): Promise<void> {
  await app.whenReady()
  electronApp.setAppUserModelId('com.aiengineerquest.app')
  config = await readConfig()
  await resolveFolder()
  installCsp()
  registerIpc()
  createWindow()
}

/** First run in dev uses the default folder. A saved but missing folder never gets recreated (AC-1). */
async function resolveFolder(): Promise<void> {
  if (config.dataFolder === null) {
    if (!app.isPackaged) {
      await fs.mkdir(devDefaultFolder(), { recursive: true })
      config.dataFolder = devDefaultFolder()
      await writeConfig(config)
    }
  } else if (!(await exists(config.dataFolder))) {
    folderMissing = true
    config.dataFolder = null
  }
  if (config.dataFolder) store = new DataStore(config.dataFolder)
}

function installCsp(): void {
  if (is.dev) return // Vite's dev server needs inline and eval scripts
  session.defaultSession.webRequest.onHeadersReceived((details, cb) => {
    cb({ responseHeaders: { ...details.responseHeaders, 'Content-Security-Policy': [CSP] } })
  })
}

function createWindow(): void {
  const w = config.window
  const placed = onScreen(w)
  win = new BrowserWindow({
    width: w.width,
    height: w.height,
    ...(placed ? { x: w.x, y: w.y } : {}),
    minWidth: MIN_W,
    minHeight: MIN_H,
    center: !placed,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#f4e9d4',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true
    }
  })
  if (w.maximized) win.maximize()
  win.on('ready-to-show', () => win?.show())

  const open = (url: string): void => {
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url)
  }
  win.webContents.setWindowOpenHandler(({ url }) => {
    open(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (e, url) => {
    if (url !== win?.webContents.getURL()) {
      e.preventDefault()
      open(url)
    }
  })

  let boundsTimer: NodeJS.Timeout | undefined
  const saveBounds = (): void => {
    clearTimeout(boundsTimer)
    boundsTimer = setTimeout(() => {
      if (!win || win.isDestroyed() || win.isMinimized()) return
      const maximized = win.isMaximized()
      const b = maximized ? config.window : win.getBounds()
      config.window = { x: b.x, y: b.y, width: b.width, height: b.height, maximized }
      void writeConfig(config)
    }, 500)
  }
  win.on('resize', saveBounds)
  win.on('move', saveBounds)

  win.on('close', (e) => {
    if (allowClose) return
    e.preventDefault()
    void flushThenClose()
  })
  win.on('closed', () => {
    win = null
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL'])
    void win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  else void win.loadFile(join(__dirname, '../renderer/index.html'))
}

/** Ask the renderer to save; if that fails or times out, offer Retry or Quit (AC-19). */
async function flushThenClose(): Promise<void> {
  for (;;) {
    const ok = await requestFlush()
    if (ok) break
    const r = await dialog.showMessageBox(win!, {
      type: 'warning',
      buttons: ['Retry', 'Quit without saving'],
      defaultId: 0,
      cancelId: 1,
      title: 'Not saved',
      message: 'Your latest changes are not saved yet.'
    })
    if (r.response === 1) break
  }
  allowClose = true
  await store?.releaseLock()
  win?.close()
}

function requestFlush(): Promise<boolean> {
  return new Promise((resolve) => {
    if (!win || win.isDestroyed() || win.webContents.isLoading()) return resolve(true)
    const timer = setTimeout(() => {
      ipcMain.removeAllListeners('app:flushed')
      resolve(false)
    }, 2000)
    ipcMain.once('app:flushed', (_e, ok: boolean) => {
      clearTimeout(timer)
      resolve(ok === true)
    })
    win.webContents.send('app:flush')
  })
}

app.on('window-all-closed', () => app.quit())
app.on('will-quit', () => {
  void store?.releaseLock()
})

// ---- IPC (AC-15): every handler validates its arguments ----

const modeSchema = z.enum(['first-run', 'change'])
const switchSchema = z.enum(['move', 'use-existing', 'first-run'])
const nameSchema = z.string().regex(/^quest-data-\d{4}-\d{2}-\d{2}\.json$/)
const urlSchema = z
  .string()
  .max(2000)
  .refine((u) => /^https?:\/\//i.test(u), 'Only http and https links')
const textSchema = z.string().max(200_000)

function needStore(): DataStore {
  if (!store) throw new Error('No data folder chosen yet')
  return store
}

async function copyFolder(from: string, to: string): Promise<void> {
  await fs.mkdir(to, { recursive: true })
  for (const entry of await fs.readdir(from, { withFileTypes: true })) {
    if (entry.name === 'quest-data.lock') continue
    const src = join(from, entry.name)
    const dst = join(to, entry.name)
    if (entry.isDirectory()) await copyFolder(src, dst)
    else await fs.copyFile(src, dst)
  }
}

function registerIpc(): void {
  ipcMain.handle('app:info', (): AppInfo => ({
    version: app.getVersion(),
    isPackaged: app.isPackaged,
    dataFolder: config.dataFolder,
    suggestedDataFolder: suggestedFolder(),
    folderMissing
  }))

  ipcMain.handle('config:choose-folder', async (_e, modeIn: unknown) => {
    modeSchema.parse(modeIn)
    const r = await dialog.showOpenDialog(win!, {
      title: 'Choose your data folder',
      defaultPath: suggestedFolder(),
      properties: ['openDirectory', 'createDirectory']
    })
    if (r.canceled || r.filePaths.length === 0) return null
    const folder = r.filePaths[0]
    try {
      await fs.mkdir(folder, { recursive: true })
      await fs.access(folder, (await import('fs')).constants.W_OK)
    } catch {
      throw new Error('That folder is not writable')
    }
    pendingFolder = folder
    return { dataFolder: folder, hasData: await exists(join(folder, 'quest-data.json')) }
  })

  ipcMain.handle('config:use-default-folder', async () => {
    pendingFolder = suggestedFolder()
    await fs.mkdir(pendingFolder, { recursive: true })
    return switchTo(pendingFolder, 'first-run')
  })

  ipcMain.handle('config:switch-folder', async (_e, modeIn: unknown) => {
    const mode = switchSchema.parse(modeIn)
    if (!pendingFolder) throw new Error('Choose a folder first')
    return switchTo(pendingFolder, mode)
  })

  ipcMain.handle('data:load', async () => {
    const s = needStore()
    if (!(await s.acquireLock())) {
      await dialog.showMessageBox(win!, {
        type: 'info',
        title: 'Already open',
        message: 'Already open in another copy',
        detail: 'Close the other copy of AI Engineer Quest, then start this one again.'
      })
      allowClose = true
      app.quit()
      return { status: 'locked' }
    }
    return s.load()
  })

  ipcMain.handle('data:save', (_e, data: unknown) => needStore().save(data))
  ipcMain.handle('data:list-backups', () => needStore().listBackups())
  ipcMain.handle('data:restore', (_e, name: unknown) => needStore().restore(nameSchema.parse(name)))
  ipcMain.handle('data:start-fresh', () => needStore().startFresh())

  ipcMain.handle('files:save-resume', (_e, text: unknown) =>
    needStore().saveResumePrompt(textSchema.parse(text))
  )

  ipcMain.handle('shell:open-external', (_e, url: unknown) =>
    shell.openExternal(urlSchema.parse(url))
  )
  ipcMain.handle('shell:open-data-folder', async () => {
    if (config.dataFolder) await shell.openPath(config.dataFolder)
  })
  ipcMain.handle('clipboard:write', (_e, text: unknown) =>
    clipboard.writeText(textSchema.parse(text))
  )
}

/** Switch to a folder: move copies everything first; the new folder is then loaded from the start (AC-14). */
async function switchTo(
  folder: string,
  mode: 'move' | 'use-existing' | 'first-run'
): Promise<{ dataFolder: string }> {
  await fs.mkdir(folder, { recursive: true })
  if (mode === 'move' && config.dataFolder) {
    if (await exists(join(folder, 'quest-data.json')))
      throw new Error('That folder already has data')
    await copyFolder(config.dataFolder, folder)
  }
  await store?.releaseLock()
  config.dataFolder = folder
  folderMissing = false
  pendingFolder = null
  await writeConfig(config)
  store = new DataStore(folder)
  return { dataFolder: folder }
}
