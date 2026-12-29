const { app, BrowserWindow, ipcMain, shell, dialog } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { autoUpdater } = require('electron-updater');

app.setAppUserModelId('com.cancha.padelmanager');

let mainWindow = null;
let closeDisplay = () => {};
let updateCheckInProgress = false;
let manualUpdateCheck = false;
let updatePollTimer = null;

function storePath() {
  return path.join(app.getPath('userData'), 'cancha-data.json');
}
function readStore() {
  try {
    const file = storePath();
    return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  } catch (error) {
    console.error('No se pudo leer la base local de CANCHA:', error);
    return {};
  }
}
function writeStore(store) {
  const file = storePath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = `${file}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(temp, file);
}

ipcMain.on('cancha-store-get', (event, key) => {
  if (typeof key !== 'string' || !key.startsWith('cancha-padel-manager-')) {
    event.returnValue = null;
    return;
  }
  event.returnValue = readStore()[key] ?? null;
});
ipcMain.on('cancha-store-set', (event, key, value) => {
  if (typeof key !== 'string' || !key.startsWith('cancha-padel-manager-') || typeof value !== 'string') {
    event.returnValue = false;
    return;
  }
  try {
    const store = readStore();
    store[key] = value;
    writeStore(store);
    event.returnValue = true;
  } catch (error) {
    console.error('No se pudo guardar la base local de CANCHA:', error);
    event.returnValue = false;
  }
});
ipcMain.handle('cancha-backup',async(event,serialized)=>{
  if(!mainWindow||event.sender!==mainWindow.webContents||event.senderFrame!==mainWindow.webContents.mainFrame)throw Error('Respaldo no autorizado.');
  return require('./backups.cjs').saveBackup(path.join(app.getPath('userData'),'respaldos'),serialized);
});
ipcMain.on('cancha-check-updates', () => checkForUpdates(true));
ipcMain.on('cancha-app-version', (event) => {
  event.returnValue = app.getVersion();
});

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 940,
    minWidth: 760,
    minHeight: 620,
    title: 'CANCHA Padel Manager',
    icon: path.join(__dirname, 'cancha.ico'),
    autoHideMenuBar: true,
    backgroundColor: '#f4f6f9',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  mainWindow.loadFile(path.join(__dirname, '..', 'app', 'index.html'));
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('did-start-loading', closeDisplay);
  mainWindow.webContents.on('render-process-gone', closeDisplay);
  mainWindow.on('closed', () => { closeDisplay(); mainWindow = null; });
}

function showUpdateDialog(options) {
  if (mainWindow && !mainWindow.isDestroyed()) return dialog.showMessageBox(mainWindow, options);
  return dialog.showMessageBox(options);
}

function configureAutoUpdater() {
  if (!app.isPackaged) return;

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = false;
  autoUpdater.disableWebInstaller = true;
  autoUpdater.crossOriginHeaders = () => [];

  autoUpdater.on('checking-for-update', () => {
    console.log('CANCHA: comprobando actualizaciones…');
  });
  autoUpdater.on('update-available', (info) => {
    console.log(`CANCHA: actualización ${info.version} disponible. Descargando…`);
  });
  autoUpdater.on('update-not-available', async (info) => {
    updateCheckInProgress = false;
    console.log(`CANCHA: ya está instalada la versión ${info.version}.`);
    if (manualUpdateCheck) {
      manualUpdateCheck = false;
      await showUpdateDialog({
        type: 'info',
        title: 'CANCHA está actualizada',
        message: `Ya tenés instalada la última versión (${app.getVersion()}).`,
        buttons: ['Aceptar'],
        defaultId: 0
      });
    }
  });
  autoUpdater.on('download-progress', (progress) => {
    console.log(`CANCHA: descarga ${Math.round(progress.percent)}%`);
  });
  autoUpdater.on('update-downloaded', async (info) => {
    updateCheckInProgress = false;
    manualUpdateCheck = false;
    const answer = await showUpdateDialog({
      type: 'info',
      title: 'Actualización lista',
      message: `CANCHA ${info.version} ya está descargada. ¿Querés reiniciar ahora para instalarla?`,
      detail: 'Tus jugadores, torneos e historial se conservan en este equipo.',
      buttons: ['Reiniciar ahora', 'Más tarde'],
      defaultId: 0,
      cancelId: 1,
      noLink: true
    });
    if (answer.response === 0) autoUpdater.quitAndInstall(false, true);
  });
  autoUpdater.on('error', async (error) => {
    updateCheckInProgress = false;
    console.warn('CANCHA: no se pudo comprobar/descargar la actualización:', error);
    if (manualUpdateCheck) {
      manualUpdateCheck = false;
      await showUpdateDialog({
        type: 'warning',
        title: 'No se pudo buscar actualizaciones',
        message: 'No pudimos conectarnos con GitHub Releases.',
        detail: 'Comprobá tu conexión a Internet e intentá nuevamente. CANCHA seguirá funcionando con la versión instalada.',
        buttons: ['Aceptar'],
        defaultId: 0
      });
    }
  });
}

async function checkForUpdates(manual = false) {
  if (!app.isPackaged) {
    if (manual) await showUpdateDialog({
      type: 'info', title: 'Modo desarrollo',
      message: 'La búsqueda de actualizaciones se activa en la versión instalada de CANCHA.' ,
      buttons: ['Aceptar'], defaultId: 0
    });
    return;
  }
  if (updateCheckInProgress) {
    if (manual) await showUpdateDialog({
      type: 'info', title: 'CANCHA',
      message: 'Ya hay una búsqueda o descarga de actualización en curso.',
      buttons: ['Aceptar'], defaultId: 0
    });
    return;
  }
  updateCheckInProgress = true;
  manualUpdateCheck = manual;
  try {
    await autoUpdater.checkForUpdates();
  } catch (error) {
    updateCheckInProgress = false;
    console.warn('CANCHA: error al comprobar actualizaciones:', error);
    if (manualUpdateCheck) {
      manualUpdateCheck = false;
      await showUpdateDialog({
        type: 'warning', title: 'No se pudo buscar actualizaciones',
        message: 'No pudimos conectarnos con GitHub Releases.',
        detail: 'Comprobá tu conexión a Internet e intentá nuevamente.',
        buttons: ['Aceptar'], defaultId: 0
      });
    }
  }
}

app.whenReady().then(() => {
  closeDisplay = require('./pantalla.cjs')(() => mainWindow);
  configureAutoUpdater();
  createWindow();
  if (app.isPackaged) {
    // Primer control al abrir; luego vuelve a revisar cada cuatro horas.
    setTimeout(() => checkForUpdates(false), 8000);
    updatePollTimer = setInterval(() => checkForUpdates(false), 4 * 60 * 60 * 1000);
  }
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
app.on('before-quit', () => {
  if (updatePollTimer) clearInterval(updatePollTimer);
});
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
