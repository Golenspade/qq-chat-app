import { contextBridge, ipcRenderer } from 'electron'

// 暴露安全的API给渲染进程
contextBridge.exposeInMainWorld('electronAPI', {
  // 应用信息
  getVersion: () => ipcRenderer.invoke('app:getVersion'),
  getPlatform: () => ipcRenderer.invoke('app:getPlatform'),

  // 窗口控制
  minimize: () => ipcRenderer.invoke('window:minimize'),
  maximize: () => ipcRenderer.invoke('window:maximize'),
  close: () => ipcRenderer.invoke('window:close'),

  // 文件操作
  selectFile: () => ipcRenderer.invoke('file:select'),
  saveFile: (data: any) => ipcRenderer.invoke('file:save', data),

  // 通知
  showNotification: (title: string, body: string) =>
    ipcRenderer.invoke('notification:show', { title, body }),
})

// 类型声明
declare global {
  interface Window {
    electronAPI: {
      getVersion: () => Promise<string>
      getPlatform: () => Promise<string>
      minimize: () => Promise<void>
      maximize: () => Promise<void>
      close: () => Promise<void>
      selectFile: () => Promise<string | null>
      saveFile: (data: any) => Promise<boolean>
      showNotification: (title: string, body: string) => Promise<void>
    }
  }
}
