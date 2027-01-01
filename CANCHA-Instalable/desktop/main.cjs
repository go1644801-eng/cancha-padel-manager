const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { autoUpdater } = require('electron-updater');

app.setAppUserModelId('com.cancha.padelmanager');

let mainWindow = null;
let closeDisplay = () => {};
let updates = null;
let preparation = null;
let preparationId = 0;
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
function fromMain(event){
  return !!mainWindow&&!mainWindow.isDestroyed()&&event.sender===mainWindow.webContents&&event.senderFrame===mainWindow.webContents.mainFrame;
}
ipcMain.on('cancha-check-updates',event=>{if(fromMain(event))void updates?.check(true)});
ipcMain.handle('cancha-update-state',event=>fromMain(event)?updates?.snapshot():null);
ipcMain.on('cancha-update-install',event=>{if(fromMain(event))void updates?.install(true)});
ipcMain.on('cancha-update-prepared',(event,id,ok)=>{
  if(!fromMain(event)||!preparation||preparation.id!==id)return;
  const p=preparation;preparation=null;clearTimeout(p.timer);
  if(ok===true)p.resolve();else p.reject(Error('Hay cambios pendientes.'));
});
function requestPreparation(){
  return new Promise((resolve,reject)=>{
    if(!mainWindow||mainWindow.isDestroyed()||preparation){reject(Error('CANCHA no está disponible.'));return}
    const id=++preparationId;
    const timer=setTimeout(()=>{preparation=null;reject(Error('No se confirmó el guardado.'))},12000);
    preparation={id,resolve,reject,timer};
    mainWindow.webContents.send('cancha-update-prepare',id);
  });
}
async function backupForInstall(){
  const file=storePath();
  if(!fs.existsSync(file))return;
  // Read strictly: an invalid store must never be mistaken for an empty store.
  const store=JSON.parse(fs.readFileSync(file,'utf8'));
  const serialized=store['cancha-padel-manager-v3'];
  if(serialized!=null)await require('./backups.cjs').saveBackup(path.join(app.getPath('userData'),'respaldos'),serialized);
}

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
      backgroundThrottling: false,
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
  mainWindow.on('close', event=>updates?.onClose(event));
  mainWindow.on('closed', () => { closeDisplay(); mainWindow = null; });
}

app.whenReady().then(() => {
  closeDisplay = require('./pantalla.cjs')(() => mainWindow);
  updates=require('./updates.cjs').configureUpdates({
    updater:autoUpdater,version:app.getVersion(),packaged:app.isPackaged,
    publish:value=>{if(mainWindow&&!mainWindow.isDestroyed())mainWindow.webContents.send('cancha-update-status',value)},
    prepare:requestPreparation,backup:backupForInstall
  });
  createWindow();
  if (app.isPackaged) {
    // Primer control al abrir; luego vuelve a revisar cada cuatro horas.
    setTimeout(() => updates.check(false), 8000);
    updatePollTimer = setInterval(() => updates.check(false), 4 * 60 * 60 * 1000);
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
