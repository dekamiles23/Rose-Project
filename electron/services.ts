import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import * as os from 'node:os';
import { randomUUID, createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import AdmZip from 'adm-zip';
import {applyFiles,removeOwnedFiles,previewFiles,refreshModStates} from './mod-files';
import { path7za } from '7zip-bin';
import type { Catalog, Game, Mod, ModFile, Plan, HistoryEntry, Settings, AppNotification } from '../src/types';
const run = promisify(execFile);
export const now = () => new Date().toISOString().replace(/\.\d{3}Z$/, '+00:00');
export const dataDir = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(),'.local','share'),'RoseModManager');
const catalogPath = path.join(dataDir,'catalog.json'), settingsPath = path.join(dataDir,'settings.json');
const exists = async (p:string) => { try { await fs.access(p); return true } catch { return false } };
async function read<T>(p:string, fallback:T):Promise<T> { try { return JSON.parse(await fs.readFile(p,'utf8')) as T } catch { return fallback } }
async function write(p:string, value:unknown) { await fs.mkdir(path.dirname(p),{recursive:true}); const tmp=p+'.'+randomUUID()+'.tmp'; await fs.writeFile(tmp,JSON.stringify(value,null,2),'utf8'); await fs.rename(tmp,p); }
export async function load():Promise<Catalog> {
 await fs.mkdir(dataDir,{recursive:true});
 const c=await read<Partial<Catalog>>(catalogPath,{});
 c.games??=[]; c.mods??=[]; c.history??=[];
 c.categories??=['Texturas','Gameplay','Personagens','Interface','Áudio','Outros'];
 for(const m of c.mods){m.category||='Outros';m.author||='';m.website||='';m.notes||='';if(!c.categories.includes(m.category))c.categories.push(m.category);}
 c.archivedMods??=[];
 c.notifications??=c.history.filter(h=>['Install','Restore','Partial restore','Uninstall + Remove'].includes(h.action)).map(h=>({id:h.id,kind:(h.result==='Needs review'?'error':h.action==='Install'?'install':'uninstall') as AppNotification['kind'],message:h.result,mod_name:h.mod_name,created_at:h.created_at,read:true}));
 const settings=await read<Settings>(settingsPath,{backup_directory:path.join(dataDir,'backups')});
 const catalog={...c,games:c.games,mods:c.mods,history:c.history,settings,dataDir} as Catalog;
 await refreshModStates(catalog);return catalog;
}
export async function save(c:Catalog) { await write(catalogPath,{games:c.games,mods:c.mods,history:c.history,categories:c.categories,notifications:c.notifications,archivedMods:c.archivedMods,ownership:c.ownership}); await write(settingsPath,c.settings); }
function relativeName(s:string) {
 const n=s.replaceAll('\\','/').replace(/\/+$/,'');
 if(!n || n.startsWith('/') || /^[a-z]:/i.test(n) || n.split('/').some(x=>!x || x==='.' || x==='..' || x.includes(':') || x.includes('\0') || /[. ]$/.test(x) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(x))) throw Error('Caminho inválido: '+s);
 return n;
}
async function hash(p:string) { const h=createHash('sha256'); const f=await fs.open(p,'r'); try { for await(const chunk of f.createReadStream()) h.update(chunk); } finally { await f.close().catch(()=>{}); } return h.digest('hex'); }
async function filesUnder(root:string):Promise<string[]> { const out:string[]=[]; async function walk(dir:string) { for(const e of await fs.readdir(dir,{withFileTypes:true})) { const p=path.join(dir,e.name); if(e.isDirectory()) await walk(p); else if(e.isFile()) out.push(p); } } await walk(root); return out.sort(); }
export async function addGame(c:Catalog,name:string,folder:string,version='1.0',image='') {
 const p=path.resolve(folder); if(!(await fs.stat(p)).isDirectory()) throw Error('Escolha uma pasta existente');
 if(c.games.some(g=>g.install_path.toLowerCase()===p.toLowerCase())) throw Error('Esta pasta já está cadastrada');
 const existing=c.games.find(g=>g.name.toLowerCase()===name.trim().toLowerCase());
 const lower=p.toLowerCase(), platform=lower.includes('steam')?'Steam':lower.includes('epic games')?'Epic Games':lower.includes('gog')?'GOG':'PC / Outro';
 if(existing) { Object.assign(existing,{install_path:p,version:version||'1.0',platform,...(image?{image_path:image}:{})}); return existing; }
 const g:Game={id:randomUUID(),name:name.trim()||path.basename(p),install_path:p,status:'Ready',version:version||'1.0',image_path:image,added_at:now(),platform}; c.games.push(g); return g;
}
export async function importMod(c:Catalog, input:string, folder:boolean, name:string, game_id:string, version:string, image_path:string, info:{author?:string;category?:string;description?:string;website?:string;notes?:string}={}) {
 if(!c.games.some(g=>g.id===game_id)) throw Error('Selecione um jogo');
 const id=randomUUID(), root=path.join(dataDir,'mods',id);
 await fs.mkdir(root,{recursive:true});
 try {
  const ext=path.extname(input).toLowerCase();
  if(folder) {
   for(const source of await filesUnder(input)) { const dest=path.join(root,relativeName(path.relative(input,source))); await fs.mkdir(path.dirname(dest),{recursive:true}); await fs.copyFile(source,dest); }
  } else if(ext==='.zip') {
   const zip=new AdmZip(input); const entries=zip.getEntries(); if(entries.length>20000) throw Error('Arquivo muito grande');
   let total=0; for(const e of entries) { const rel=relativeName(e.entryName); total+=e.header.size; if(e.header.size>2*1024**3 || total>8*1024**3) throw Error('Arquivo muito grande'); const dest=path.join(root,rel); if(e.isDirectory) await fs.mkdir(dest,{recursive:true}); else { await fs.mkdir(path.dirname(dest),{recursive:true}); await fs.writeFile(dest,e.getData(),{flag:'wx'}); } }
  } else if(ext==='.7z') {
   const exe=path7za.replace('app.asar','app.asar.unpacked');
   const listing=await run(exe,['l','-slt','--',input],{maxBuffer:32*1024**2});
   const sections=listing.stdout.split(/\r?\n\r?\n/).slice(1);
   let count=0,total=0; for(const s of sections) { if(/^Type = 7z$/m.test(s)) continue; const m=s.match(/^Path = (.+)$/m); if(!m) continue; relativeName(m[1].trim()); count++; const size=Number(s.match(/^Size = (\d+)/m)?.[1]||0); total+=size; if(size>2*1024**3) throw Error('Arquivo muito grande'); }
   if(count>20000 || total>8*1024**3) throw Error('Arquivo muito grande');
   await run(exe,['x','-y','-o'+root,'--',input],{maxBuffer:16*1024**2});
  } else await fs.copyFile(input,path.join(root,path.basename(input)));
  const paths=await filesUnder(root); if(!paths.length) throw Error('Nenhum arquivo encontrado');
  const files:ModFile[]=paths.map(p=>({relative_path:path.relative(root,p).split(path.sep).join('/'),source_path:p,destination_path:'',backup_path:'',checksum:'',installed_checksum:''}));
  const mod:Mod={id,name:name.trim()||path.basename(input,path.extname(input)),game_id,source_archive:input,version,enabled:false,files,added_at:now(),description:String(info.description||''),author:String(info.author||''),category:categoryFor(c,info.category),website:String(info.website||''),notes:String(info.notes||''),image_path,install_directory:'',preferences:{}};
  c.mods.push(mod); return mod;
 } catch(e) { await fs.rm(root,{recursive:true,force:true}); throw e; }
}
export function plansFor(c:Catalog,id:string):Plan[] {
 const m=c.mods.find(x=>x.id===id); if(!m) throw Error('Mod não encontrado'); const g=c.games.find(x=>x.id===m.game_id); if(!g) throw Error('Jogo não encontrado');
 return m.files.map(f=>({source:f.source_path,destination:path.join(m.install_directory||g.install_path,relativeName(f.relative_path)),collision:false}));
}

export async function preview(plans:Plan[],c?:Catalog,modId?:string) {
 return c?previewFiles(c,plans,modId):Promise.all(plans.map(async p=>({...p,collision:await exists(p.destination)})));
}

function record(c:Catalog,action:string,m:Mod,result:string,files:Record<string,string>[]) {
 c.history.unshift({id:randomUUID(),mod_id:m.id,action,game_name:c.games.find(g=>g.id===m.game_id)?.name||'',mod_name:m.name,result,created_at:now(),files});
 if(action==='Install'||action==='Reinstall'||action==='Restore'||action==='Uninstall + Remove') notify(c,action==='Install'?'install':action==='Reinstall'?'reinstall':'uninstall',result,m.name);
 if(action==='Partial restore') notify(c,'error',result,m.name);
}

export async function install(c:Catalog,id:string,plans:Plan[],replace:boolean) {
 const m=c.mods.find(x=>x.id===id);if(!m)throw Error('Mod não encontrado');
 const rows=await applyFiles(c,m,plans,replace);
 if(!rows.length)return;
 record(c,'Install',m,'Completed',rows);
 if(rows.some(r=>r.backup))notify(c,'backup','Completed',m.name);
}
export async function disable(c:Catalog,id:string) {
 const m=c.mods.find(x=>x.id===id);if(!m)throw Error('Mod não encontrado');
 try {const rows=await removeOwnedFiles(c,m);record(c,'Restore',m,'Restored',rows);}
 catch(e){record(c,'Partial restore',m,'Needs review',m.files.filter(f=>f.destination_path).map(f=>({source:f.source_path,destination:f.destination_path,backup:f.backup_path})));throw e;}
}
export async function removeMod(c:Catalog,id:string) {
 const m=c.mods.find(x=>x.id===id); if(!m) return;
 if(m.enabled) await disable(c,id);
 c.archivedMods??=[];
 c.archivedMods=c.archivedMods.filter(x=>x.id!==m.id);
 c.archivedMods.push({...m,enabled:false,files:m.files.map(f=>({...f,destination_path:'',backup_path:'',checksum:'',installed_checksum:''}))});
 c.mods=c.mods.filter(x=>x.id!==id); record(c,'Uninstall + Remove',m,'Originals restored',[]);
}


export async function restoreEntry(c:Catalog,m:Mod,e:HistoryEntry) {
 if(!m.enabled||m.files.some(f=>f.destination_path&&!e.files.some(r=>r.source===f.source_path&&r.destination===f.destination_path)))throw Error('Histórico sem destinos completos');
 await disable(c,m.id);
}
export function notify(c:Catalog,kind:AppNotification['kind'],message:string,mod_name='') {
 c.notifications??=[];
 c.notifications.unshift({id:randomUUID(),kind,message,mod_name,created_at:now(),read:false});
}
export function addCategory(c:Catalog,value:string) {
 const name=String(value||'').trim();
 if(!name||name.length>60) throw Error('Informe uma categoria de até 60 caracteres');
 c.categories??=['Outros'];
 const existing=c.categories.find(x=>x.toLocaleLowerCase()===name.toLocaleLowerCase());
 if(existing)return existing;
 c.categories.push(name); return name;
}
function categoryFor(c:Catalog,value?:string) {
 return value?addCategory(c,value):'Outros';
}
export function historyMod(c:Catalog,h:HistoryEntry):Mod|undefined {
 return [...c.mods,...(c.archivedMods||[])].find(m=>h.mod_id?m.id===h.mod_id:m.name===h.mod_name&&c.games.find(g=>g.id===m.game_id)?.name===h.game_name);
}
export async function reinstallPlans(c:Catalog,id:string) {
 const h=c.history.find(x=>x.id===id), m=h&&historyMod(c,h);
 if(!h||!m)throw Error('Arquivos originais do mod indisponíveis');
 const plans=m.files.map(f=>({source:f.source_path,destination:h.files.find(r=>r.source===f.source_path)?.destination||f.planned_destination||'',collision:false}));
 if(!plans.length||plans.some(p=>!p.destination||!awaitableSource(p.source)))throw Error('Histórico sem destinos completos');
 for(const p of plans)if(!await exists(p.source))throw Error('Arquivos originais do mod indisponíveis');
 return {modId:m.id,modName:m.name,plans:await preview(plans,c,m.id)};
}
function awaitableSource(s:string) { return !!s; }

export async function reinstall(c:Catalog,id:string,plans:Plan[]) {
 const h=c.history.find(x=>x.id===id),m=h&&historyMod(c,h);
 if(!h||!m)throw Error('Arquivos originais do mod indisponíveis');
 const rows=await applyFiles(c,m,plans,true,true);
 if(!rows.length)return;
 if(c.archivedMods?.some(x=>x.id===m.id)){c.archivedMods=c.archivedMods.filter(x=>x.id!==m.id);c.mods.push(m);}
 record(c,'Reinstall',m,'Completed',rows);
 if(rows.some(r=>r.backup))notify(c,'backup','Completed',m.name);
}
