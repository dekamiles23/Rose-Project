import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import * as path from 'node:path';
import * as fs from 'node:fs/promises';
import {getVerifiedCover} from './covers';
import {setLocale,t} from '../src/i18n';
import * as updates from './updates';
import * as svc from './services';
import {refreshModStates} from './mod-files';

import type { Catalog, Mod, Plan } from '../src/types';
let win:BrowserWindow|null=null;
let catalog:Catalog;
let queue:Promise<unknown>=Promise.resolve();
const assets=()=>app.isPackaged?path.join(process.resourcesPath,'assets'):path.join(app.getAppPath(),'assets');
async function choose(kind:string, initial?:string) {
 if(!win) return '';
 if(kind==='destination') { const result=await dialog.showSaveDialog(win,{defaultPath:initial}); return result.canceled?'':result.filePath; }
 const options:Electron.OpenDialogOptions={defaultPath:initial,properties:kind==='folder'?['openDirectory']:['openFile'],...(kind==='image'?{filters:[{name:t('Imagens'),extensions:['png','jpg','jpeg','webp','bmp']}]}:kind==='mod'?{filters:[{name:'Mods',extensions:['zip','7z','*']}]}:{})};
 const r=await dialog.showOpenDialog(win,options); return r.canceled?'':r.filePaths[0]||'';
}
async function image(p:string) {
 try { const b=await fs.readFile(p); const ext=path.extname(p).toLowerCase(); const mime=({'.png':'png','.jpg':'jpeg','.jpeg':'jpeg','.webp':'webp','.bmp':'bmp'} as Record<string,string>)[ext]; return mime?'data:image/'+mime+';base64,'+b.toString('base64'):''; } catch { return ''; }
}
const coverJobs=new Map<string,Promise<string>>();
const coverMisses=new Set<string>();
async function covers(names:string[]) {
 const dir=path.join(catalog.dataDir,'covers-verified-v1');
 const titles=new Map<string,{name:string;image_path:string}>();
 for(const g of [...catalog.games,...names.map(name=>({name,image_path:''}))]) {
  const k=g.name.toLowerCase();if(!titles.has(k))titles.set(k,g);
 }
 const pending=[...titles.values()];
 async function worker() {
  for(;;) {
   const g=pending.shift();if(!g)return;
   if(g.image_path) {try {if((await fs.stat(g.image_path)).isFile())continue;} catch {}}
   const key=g.name.toLowerCase();if(coverMisses.has(key))continue;
   let job=coverJobs.get(key);
   if(!job) {
    job=getVerifiedCover(g.name,dir).catch(()=>'').finally(()=>coverJobs.delete(key));
    coverJobs.set(key,job);
   }
   const file=await job;
   if(file)win?.webContents.send('rose:cover',{name:g.name,path:file});
   else coverMisses.add(key);
  }
 }
 await Promise.all(Array.from({length:4},()=>worker()));
}
async function handle(action:string,d:any):Promise<unknown> {
 switch(action) {
  case 'updateState': return updates.updateState();
  case 'updateCheck': return updates.checkUpdates();
  case 'updateDownload': return updates.downloadUpdate();
  case 'updateInstall': await svc.save(catalog); return updates.installUpdate();
  case 'load': return catalog;
  case 'choose': return choose(d.kind,d.initial);
  case 'image': return image(d.path);
  case 'covers': void covers(d?.names||[]).catch(()=>{}); return true;
  case 'external': if(['https://livepix.gg/milesdeka12','https://ko-fi.com/milesdeka'].includes(d.url)) await shell.openExternal(d.url); return true;
  case 'addGame': await svc.addGame(catalog,d.name,d.folder,d.version,d.image); break;
  case 'removeGame': if(catalog.mods.some(m=>m.game_id===d.id)) throw Error('Remova os mods associados antes de excluir o jogo'); catalog.games=catalog.games.filter(g=>g.id!==d.id); break;
  case 'scan': {const g=catalog.games.find(g=>g.id===d.id); if(!g) throw Error('Jogo não encontrado'); try {const entries=await fs.readdir(g.install_path,{withFileTypes:true}); g.status='Ready'; return {count:entries.filter(e=>e.isFile()).length,catalog};} catch {g.status='Scan needed'; throw Error('Pasta do jogo indisponível');}}
  case 'import': await svc.importMod(catalog,d.input,d.folder,d.name,d.game_id,d.version,d.image_path,d.info); break;
  case 'addCategory': svc.addCategory(catalog,d.name); break;
  case 'readNotifications': for(const n of catalog.notifications||[])n.read=true; break;
  case 'reinstall': await svc.reinstall(catalog,d.id,d.plans as Plan[]); break;
  case 'plans': return svc.preview(svc.plansFor(catalog,d.id),catalog,d.id);
  case 'refreshStatus': await refreshModStates(catalog); if(['import','install','disable','removeMod','reinstall','restoreHistory'].includes(action))await refreshModStates(catalog);
 await svc.save(catalog); return catalog;
  case 'preview': return svc.preview(d.plans as Plan[],catalog,d.modId);
  case 'install': await svc.install(catalog,d.id,d.plans,d.replace); break;
  case 'disable': await svc.disable(catalog,d.id); break;
  case 'removeMod': await svc.removeMod(catalog,d.id); break;
  case 'settings': catalog.settings={...catalog.settings,...d}; setLocale(catalog.settings.language); delete catalog.settings.steamgriddb_api_key; delete catalog.settings.igdb_secret; break;
  case 'editMod': {const m=catalog.mods.find(x=>x.id===d.id); if(!m) throw Error('Mod não encontrado'); const fields=d.fields as Partial<Mod>; if(fields.category)fields.category=svc.addCategory(catalog,fields.category); for(const k of ['name','version','description','author','category','website','notes','install_directory','game_id','image_path','source_archive','preferences'] as const) if(fields[k]!==undefined) Object.assign(m,{[k]:fields[k]}); break;}
  case 'restoreHistory': {const e=catalog.history.find(x=>x.id===d.id); const m=catalog.mods.find(x=>x.name===e?.mod_name && catalog.games.find(g=>g.id===x.game_id)?.name===e?.game_name); if(!e||!m) throw Error('Mod associado não encontrado'); await svc.restoreEntry(catalog,m,e); break;}
  case 'reinstallHistory': return svc.reinstallPlans(catalog,d.id);
  default: throw Error('Operação desconhecida');
 }
 if(['import','install','disable','removeMod','reinstall','restoreHistory'].includes(action))await refreshModStates(catalog);
 await svc.save(catalog); return catalog;
}
async function createWindow() {
 win=new BrowserWindow({icon:path.join(assets(),'icon.png'),useContentSize:true,width:1920,height:1080,minWidth:1280,minHeight:720,title:'Rose Mod Manager',webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false}});
 updates.initUpdates(win);
 win.removeMenu();
 if(process.env.RRM_DEV_URL) await win.loadURL(process.env.RRM_DEV_URL);
 else await win.loadFile(path.join(app.getAppPath(),'dist','index.html'));

}
if(process.platform==='win32') app.setAppUserModelId('local.rose.modmanager');
app.whenReady().then(async()=>{
 catalog=await svc.load();
 setLocale(catalog.settings.language);
 delete catalog.settings.steamgriddb_api_key; delete catalog.settings.igdb_secret;
 ipcMain.handle('rose:call',(_e,action:string,d:unknown)=>{
  const task=queue.then(async()=>{try{return await handle(action,d);}catch(e){if(['import','install','disable','removeMod','reinstall','restoreHistory','reinstallHistory'].includes(action)){await refreshModStates(catalog).catch(()=>{});svc.notify(catalog,'error',String(e instanceof Error?e.message:e));await svc.save(catalog).catch(()=>{});}throw e;}}); queue=task.catch(()=>{}); return task;
 });
 await createWindow();
 app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0) void createWindow();});
});
app.on('window-all-closed',()=>{if(process.platform!=='darwin') app.quit();});