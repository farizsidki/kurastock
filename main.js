const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const Database = require('better-sqlite3');

let db;
function initDB() {
  const dbPath = path.join(app.getPath('userData'), 'kurastock.db');
  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.exec(`
    CREATE TABLE IF NOT EXISTS stock_in (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item TEXT, vendor TEXT, unit TEXT,
      qty REAL, qty_remaining REAL, price_per_unit REAL,
      created_at TEXT
    );
    CREATE TABLE IF NOT EXISTS stock_out (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item TEXT, vendor TEXT, unit TEXT,
      qty REAL, value REAL, revenue REAL, created_at TEXT
    );
    CREATE TABLE IF NOT EXISTS stock_out_allocations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      stock_out_id INTEGER, stock_in_id INTEGER,
      qty_consumed REAL, price_per_unit REAL, subtotal REAL
    );
    CREATE TABLE IF NOT EXISTS losses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT, item TEXT, qty REAL, value REAL, created_at TEXT
    );
  `);
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280, height: 820, minWidth: 1024, minHeight: 700,
    backgroundColor: '#16142A',
    icon: path.join(__dirname, 'build/icon.ico'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.loadFile('renderer/index.html');
}

ipcMain.handle('db:run',  (_e, sql, params) => db.prepare(sql).run(params || []));
ipcMain.handle('db:all',  (_e, sql, params) => db.prepare(sql).all(params || []));
ipcMain.handle('db:get',  (_e, sql, params) => db.prepare(sql).get(params || []));
ipcMain.handle('db:exec', (_e, sql)         => db.exec(sql));

app.whenReady().then(() => { initDB(); createWindow(); });
app.on('window-all-closed', () => app.quit());