import { contextBridge, ipcRenderer } from 'electron'
import type { GaleonApi, LibraryData } from '../shared/types'

const api: GaleonApi = {
  getLibrary: () => ipcRenderer.invoke('library:get'),
  saveLibrary: (data: LibraryData) => ipcRenderer.invoke('library:save', data),
  pickExecutable: () => ipcRenderer.invoke('dialog:executable'),
  pickRom: (extensions) => ipcRenderer.invoke('dialog:rom', extensions),
  pickImage: () => ipcRenderer.invoke('dialog:image'),
  pickFolder: () => ipcRenderer.invoke('dialog:folder'),
  importMedia: (sourcePath, kind) => ipcRenderer.invoke('media:import', sourcePath, kind),
  launchGame: (gameId) => ipcRenderer.invoke('game:launch', gameId),
  stopGame: (gameId) => ipcRenderer.invoke('game:stop', gameId),
  getRunningGames: () => ipcRenderer.invoke('game:running'),
  scanFolder: (folder) => ipcRenderer.invoke('scan:folder', folder),
  openPath: (target) => ipcRenderer.invoke('shell:openPath', target),
  showInFolder: (target) => ipcRenderer.invoke('shell:showInFolder', target),
  uninstallGame: (gameId) => ipcRenderer.invoke('game:uninstall', gameId),
  minimize: () => ipcRenderer.invoke('window:minimize'),
  maximize: () => ipcRenderer.invoke('window:maximize'),
  close: () => ipcRenderer.invoke('window:close'),
  isMaximized: () => ipcRenderer.invoke('window:isMaximized'),
  setOpacity: (value) => ipcRenderer.invoke('window:setOpacity', value),
  onMaximizedChange: (cb) => {
    const listener = (_: Electron.IpcRendererEvent, maximized: boolean) => cb(maximized)
    ipcRenderer.on('window:maximized', listener)
    return () => ipcRenderer.removeListener('window:maximized', listener)
  },
  onPlaytimeTick: (cb) => {
    const listener = (_: Electron.IpcRendererEvent, payload: { gameId: string; minutes: number }) => cb(payload)
    ipcRenderer.on('playtime:tick', listener)
    return () => ipcRenderer.removeListener('playtime:tick', listener)
  },
  onGameExited: (cb) => {
    const listener = (_: Electron.IpcRendererEvent, payload: { gameId: string }) => cb(payload)
    ipcRenderer.on('game:exited', listener)
    return () => ipcRenderer.removeListener('game:exited', listener)
  },
  onLaunchFailed: (cb) => {
    const listener = (
      _: Electron.IpcRendererEvent,
      payload: { gameId: string; error: string }
    ) => cb(payload)
    ipcRenderer.on('game:launch-failed', listener)
    return () => ipcRenderer.removeListener('game:launch-failed', listener)
  }
}

contextBridge.exposeInMainWorld('galeon', api)
