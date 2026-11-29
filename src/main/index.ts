import { app, BrowserWindow, dialog, ipcMain, protocol, shell } from 'electron'
import { existsSync } from 'fs'
import { join } from 'path'
import type { LibraryData } from '../shared/types'
import { importMediaFile, loadLibrary, saveLibrary } from './store'
import { getRunningGameIds, launchGame, stopGame } from './launcher'
import { scanFolderForGames } from './scan'
import { uninstallGameFiles } from './uninstall'

const isDev = !app.isPackaged

// Antes de ready: sin esto Windows ancla como “Electron”
app.setAppUserModelId('com.galeon.launcher')

// Evita cierres silenciosos por GPU en algunos Windows
app.disableHardwareAcceleration()

process.on('uncaughtException', (err) => {
  console.error('[galeon] uncaughtException', err)
})
process.on('unhandledRejection', (err) => {
  console.error('[galeon] unhandledRejection', err)
})

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'galeon-media',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      bypassCSP: true,
      stream: true
    }
  }
])

function resolveIcon(): string {
  const candidates = [
    join(process.resourcesPath, 'resources', 'icon.ico'),
    join(process.resourcesPath, 'icon.ico'),
    join(__dirname, '../../resources/icon.ico'),
    join(__dirname, '../../resources/icon.png')
  ]
  return candidates.find((p) => existsSync(p)) || ''
}

function createWindow(): void {
  const iconPath = resolveIcon()
  const win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    show: true,
    title: 'GALEON',
    backgroundColor: '#050505',
    autoHideMenuBar: true,
    frame: false,
    icon: iconPath || undefined,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false
    }
  })

  // Clave para el icono al anclar en la barra de Windows
  if (process.platform === 'win32') {
    win.setAppDetails({
      appId: 'com.galeon.launcher',
      appIconPath: iconPath || undefined,
      appIconIndex: 0,
      relaunchDisplayName: 'Galeon',
      relaunchCommand: process.execPath
    })
  }

  win.webContents.on('render-process-gone', (_e, details) => {
    console.error('[galeon] renderer gone', details)
  })
  win.webContents.on('did-fail-load', (_e, code, desc, url) => {
    console.error('[galeon] fail load', code, desc, url)
  })

  win.on('maximize', () => win.webContents.send('window:maximized', true))
  win.on('unmaximize', () => win.webContents.send('window:maximized', false))

  try {
    const opacity = Math.min(1, Math.max(0.4, loadLibrary().settings.windowOpacity ?? 1))
    win.setOpacity(opacity)
  } catch {
    /* ignore */
  }

  win.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (isDev && process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function registerIpc(): void {
  ipcMain.handle('library:get', () => loadLibrary())
  ipcMain.handle('library:save', (_e, data: LibraryData) => saveLibrary(data))

  ipcMain.handle('dialog:executable', async () => {
    const res = await dialog.showOpenDialog({
      title: 'Seleccionar ejecutable',
      properties: ['openFile'],
      filters: [
        { name: 'Ejecutables', extensions: ['exe', 'bat', 'cmd', 'lnk'] },
        { name: 'Todos', extensions: ['*'] }
      ]
    })
    return res.canceled ? null : res.filePaths[0]
  })

  ipcMain.handle('dialog:rom', async (_e, extensions?: string[]) => {
    const exts =
      extensions?.map((x) => x.replace('.', '')) ??
      ['iso', 'chd', 'bin', 'cue', 'n64', 'z64', 'gba', 'nes', 'sfc', 'smc', 'nds', 'cso', 'pbp', 'rvz', 'wbfs', 'gcm']
    const res = await dialog.showOpenDialog({
      title: 'Seleccionar ROM / imagen',
      properties: ['openFile'],
      filters: [
        { name: 'ROMs', extensions: exts },
        { name: 'Todos', extensions: ['*'] }
      ]
    })
    return res.canceled ? null : res.filePaths[0]
  })

  ipcMain.handle('dialog:image', async () => {
    const res = await dialog.showOpenDialog({
      title: 'Seleccionar imagen',
      properties: ['openFile'],
      filters: [
        { name: 'Imágenes', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] },
        { name: 'Todos', extensions: ['*'] }
      ]
    })
    return res.canceled ? null : res.filePaths[0]
  })

  ipcMain.handle('dialog:folder', async () => {
    const res = await dialog.showOpenDialog({
      title: 'Seleccionar carpeta',
      properties: ['openDirectory']
    })
    return res.canceled ? null : res.filePaths[0]
  })

  ipcMain.handle(
    'media:import',
    async (_e, sourcePath: string, kind: 'cover' | 'hero' | 'logo' | 'avatar' | 'theme') => {
      return importMediaFile(sourcePath, kind)
    }
  )

  ipcMain.handle('game:launch', (_e, gameId: string) => launchGame(gameId))
  ipcMain.handle('game:stop', (_e, gameId: string) => stopGame(gameId))
  ipcMain.handle('game:running', () => getRunningGameIds())
  ipcMain.handle('game:uninstall', (_e, gameId: string) => uninstallGameFiles(gameId))
  ipcMain.handle('scan:folder', (_e, folder: string) => scanFolderForGames(folder, loadLibrary()))

  ipcMain.handle('shell:openPath', async (_e, target: string) => {
    if (target) await shell.openPath(target)
  })

  ipcMain.handle('shell:showInFolder', (_e, target: string) => {
    if (target) shell.showItemInFolder(target)
  })

  ipcMain.handle('window:minimize', (e) => {
    BrowserWindow.fromWebContents(e.sender)?.minimize()
  })
  ipcMain.handle('window:maximize', (e) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    if (!win) return false
    if (win.isMaximized()) win.unmaximize()
    else win.maximize()
    return win.isMaximized()
  })
  ipcMain.handle('window:close', (e) => {
    BrowserWindow.fromWebContents(e.sender)?.close()
  })
  ipcMain.handle('window:isMaximized', (e) => {
    return BrowserWindow.fromWebContents(e.sender)?.isMaximized() ?? false
  })
  ipcMain.handle('window:setOpacity', (e, value: number) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    if (!win) return
    const opacity = Math.min(1, Math.max(0.4, Number(value) || 1))
    win.setOpacity(opacity)
  })
}

app.whenReady().then(() => {
  protocol.registerFileProtocol('galeon-media', (request, callback) => {
    try {
      const raw = decodeURIComponent(request.url.replace('galeon-media://local/', '').replace('galeon-media://', ''))
      const filePath = process.platform === 'win32' ? raw.replace(/\//g, '\\') : raw
      callback({ path: filePath })
    } catch {
      callback({ error: -2 })
    }
  })

  registerIpc()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
}).catch((err) => {
  console.error('[galeon] ready failed', err)
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('child-process-gone', (_e, details) => {
  console.error('[galeon] child-process-gone', details)
})

