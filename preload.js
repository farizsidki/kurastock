const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('sqlite', {
  run:  (sql, p) => ipcRenderer.invoke('db:run',  sql, p),
  all:  (sql, p) => ipcRenderer.invoke('db:all',  sql, p),
  get:  (sql, p) => ipcRenderer.invoke('db:get',  sql, p),
  exec: (sql)    => ipcRenderer.invoke('db:exec', sql),
});