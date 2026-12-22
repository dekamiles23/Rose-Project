import { app, Notification, BrowserWindow } from 'electron';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { autoUpdater } from 'electron-updater';
import type { UpdateState } from '../src/types';
import {t} from '../src/i18n';

let state: UpdateState = { phase: 'idle' };
let windowRef: BrowserWindow | null = null;
let checking = false;
function logUpdate(message:string) {
 try { const dir=app.getPath('logs'); fs.mkdirSync(dir,{recursive:true}); fs.appendFileSync(path.join(dir,'update.log'),new Date().toISOString()+' '+message+'\n','utf8'); } catch {}
}
function publish(next: UpdateState) {
 state = next;
 if (windowRef && !windowRef.isDestroyed()) windowRef.webContents.send('rose:update', state);
}
export function updateState() { return state; }
export function initUpdates(win: BrowserWindow) {
 windowRef = win;
 if (!app.isPackaged || process.platform !== 'win32') return;
 autoUpdater.autoDownload = false;
 autoUpdater.autoInstallOnAppQuit = false;
 autoUpdater.on('checking-for-update', () => publish({phase:'checking'}));
 autoUpdater.on('update-available', info => {
  publish({phase:'available',version:info.version});
  if (Notification.isSupported()) {
   const note = new Notification({title:'Rose Mod Manager',body:t('Nova atualização disponível: ')+info.version});
   note.on('click', () => { if (windowRef && !windowRef.isDestroyed()) { windowRef.show(); windowRef.focus(); } });
   note.show();
  }
 });
 autoUpdater.on('update-not-available', () => publish({phase:'current'}));
 autoUpdater.on('download-progress', p => publish({phase:'downloading',version:state.version,percent:Math.round(p.percent)}));
 autoUpdater.on('update-downloaded', info => publish({phase:'ready',version:info.version}));
 autoUpdater.on('error', e => {logUpdate('Updater error: '+e.message); publish({phase:'error',message:e.message});});
 setTimeout(checkUpdates, 10000);
 const timer = setInterval(checkUpdates, 6*60*60*1000);
 timer.unref();
}
export function checkUpdates() {
 if (!app.isPackaged || process.platform !== 'win32') {
  publish({phase:'unavailable',message:'Atualizações disponíveis na versão instalada do Windows.'}); return state;
 }
 if (checking || state.phase==='downloading' || state.phase==='ready') return state;
 checking = true;
 void autoUpdater.checkForUpdates().catch(e => publish({phase:'error',message:String(e.message||e)})).finally(()=>{checking=false;});
 return state;
}
export function downloadUpdate() {
 if(state.phase!=='available') return state;
 publish({phase:'downloading',version:state.version,percent:0});
 void autoUpdater.downloadUpdate().catch(e=>publish({phase:'error',message:String(e.message||e)}));
 return state;
}
export function installUpdate() {
 if(state.phase!=='ready') return state;
 const version=state.version;
 publish({phase:'installing',version});
 logUpdate('Restart and install requested for '+version);
 setTimeout(()=>{
  try {
   autoUpdater.quitAndInstall(false,true);
  } catch(e) {
   const message=String(e instanceof Error?e.message:e);
   logUpdate('Install failed: '+message); publish({phase:'error',message});
  }
 },250);
 const watchdog=setTimeout(()=>{
  if(state.phase==='installing') {
   const message='Não foi possível iniciar a instalação. Consulte o registro de atualização.';
   logUpdate('Application still running after install request'); publish({phase:'error',message});
  }
 },20000);
 watchdog.unref();
 return state;
}
