import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import * as os from 'node:os';
import { randomUUID, createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import AdmZip from 'adm-zip';
import { path7za } from '7zip-bin';
import type { Catalog, Game, Mod, ModFile, Plan, HistoryEntry, Settings } from '../src/types';
const run = promisify(execFile);
export const now = () => new Date().toISOString().replace(/\.\d{3}Z$/, '+00:00');
export const dataDir = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(),'.local','share'),'RoseModManager');
const catalogPath = path.join(dataDir,'catalog.json'), settingsPath = path.join(dataDir,'settings.json');
const exists = async (p:string) => { try { await fs.access(p); return true } catch { return false } };
async function read<T>(p:string, fallback:T):Promise<T> { try { return JSON.parse(await fs.readFile(p,'utf8')) as T } catch { return fallback } }
async function write(p:string, value:unknown) { await fs.mkdir(path.dirname(p),{recursive:true}); const tmp=p+'.'+randomUUID()+'.tmp'; await fs.writeFile(tmp,JSON.stringify(value,null,2),'utf8'); await fs.rename(tmp,p); }
export async function load():Promise<Catalog> {
 await fs.mkdir(dataDir,{recursive:true});
 const c=await read<{games:Game[],mods:Mod[],history:HistoryEntry[]}>(catalogPath,{games:[],mods:[],history:[]});
 const settings=await read<Settings>(settingsPath,{backup_directory:path.join(dataDir,'backups')});
 return {...c,settings,dataDir};
}
export async function save(c:Catalog) { await write(catalogPath,{games:c.games,mods:c.mods,history:c.history}); await write(settingsPath,c.settings); }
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
export async function importMod(c:Catalog, input:string, folder:boolean, name:string, game_id:string, version:string, image_path:string) {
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
  const mod:Mod={id,name:name.trim()||path.basename(input,path.extname(input)),game_id,source_archive:input,version,enabled:false,files,added_at:now(),description:'',image_path,install_directory:'',preferences:{}};
  c.mods.push(mod); return mod;
 } catch(e) { await fs.rm(root,{recursive:true,force:true}); throw e; }
}
export function plansFor(c:Catalog,id:string):Plan[] {
 const m=c.mods.find(x=>x.id===id); if(!m) throw Error('Mod não encontrado'); const g=c.games.find(x=>x.id===m.game_id); if(!g) throw Error('Jogo não encontrado');
 return m.files.map(f=>({source:f.source_path,destination:path.join(m.install_directory||g.install_path,relativeName(f.relative_path)),collision:false}));
}
export async function preview(plans:Plan[]) { return Promise.all(plans.map(async p=>({...p,collision:await exists(p.destination)}))); }
async function uninstallFile(f:ModFile) {
 const d=f.destination_path; if(!d) return;
 if(await exists(d) && f.installed_checksum && await hash(d)!==f.installed_checksum) throw Error('Arquivo alterado após a instalação: '+d);
 if(f.backup_path) { if(!await exists(f.backup_path) || (f.checksum && await hash(f.backup_path)!==f.checksum)) throw Error('Backup inválido: '+f.backup_path); if(await exists(d)) await fs.unlink(d); await fs.rename(f.backup_path,d); }
 else if(await exists(d)) await fs.unlink(d);
 f.destination_path=f.backup_path=f.checksum=f.installed_checksum='';
}
function record(c:Catalog,action:string,m:Mod,result:string,files:Record<string,string>[]) {
 c.history.unshift({id:randomUUID(),action,game_name:c.games.find(g=>g.id===m.game_id)?.name||'',mod_name:m.name,result,created_at:now(),files});
}
export async function install(c:Catalog,id:string,plans:Plan[],replace:boolean) {
 const m=c.mods.find(x=>x.id===id); if(!m || plans.length!==m.files.length) throw Error('Instalação inválida');
 if(new Set(plans.map(p=>path.resolve(p.destination).toLowerCase())).size!==plans.length) throw Error('Destinos duplicados');
 const done:number[]=[];
 try {
  for(let i=0;i<plans.length;i++) {
   const p=plans[i], f=m.files[i], d=path.resolve(p.destination); if(!path.isAbsolute(p.destination) || p.source!==f.source_path) throw Error('Destino inválido');
   await fs.mkdir(path.dirname(d),{recursive:true});
   let backup='', checksum='';
   if(await exists(d)) { if(!replace || !p.collision) throw Error('Destino já existe: '+d); backup=d+'.bak'; if(await exists(backup)) throw Error('Backup já existe: '+backup); await fs.rename(d,backup); checksum=await hash(backup); }
   try { await fs.copyFile(p.source,d); } catch(e) { if(backup) await fs.rename(backup,d); throw e; }
   Object.assign(f,{destination_path:d,backup_path:backup,checksum,installed_checksum:await hash(d)}); done.push(i);
  }
  m.enabled=true; record(c,'Install',m,'Completed',m.files.map(f=>({source:f.source_path,destination:f.destination_path,backup:f.backup_path})));
 } catch(e) { for(const i of done.reverse()) { try { await uninstallFile(m.files[i]); } catch { record(c,'Partial restore',m,'Needs review',[{destination:m.files[i].destination_path}]); } } throw e; }
}
export async function disable(c:Catalog,id:string) {
 const m=c.mods.find(x=>x.id===id); if(!m) throw Error('Mod não encontrado');
 const rows:Record<string,string>[]=[];
 try { for(const f of m.files) { if(!f.destination_path) continue; rows.push({source:f.source_path,destination:f.destination_path,backup:f.backup_path}); await uninstallFile(f); } m.enabled=false; record(c,'Restore',m,'Restored',rows); }
 catch(e) { if(rows.length) record(c,'Partial restore',m,'Needs review',rows); throw e; }
}
export async function removeMod(c:Catalog,id:string) {
 const m=c.mods.find(x=>x.id===id); if(!m) return;
 if(m.enabled) await disable(c,id);
 await fs.rm(path.join(dataDir,'mods',m.id),{recursive:true,force:true});
 c.mods=c.mods.filter(x=>x.id!==id); record(c,'Uninstall + Remove',m,'Originals restored',[]);
}

export async function restoreEntry(c:Catalog,m:Mod,e:HistoryEntry) {
 const restored:Record<string,string>[]=[];
 try {
  for(const row of e.files) {
   if(!row.destination) continue;
   const f=m.files.find(x=>x.destination_path===row.destination);
   const item:ModFile={relative_path:f?.relative_path||'',source_path:row.source||'',destination_path:row.destination,backup_path:row.backup||'',checksum:f?.checksum||'',installed_checksum:f?.installed_checksum||''};
   await uninstallFile(item); restored.push(row);
   if(f) f.destination_path=f.backup_path=f.checksum=f.installed_checksum='';
  }
  m.enabled=false; record(c,'Restore',m,'Restored',restored);
 } catch(err) { if(restored.length) record(c,'Partial restore',m,'Needs review',restored); throw err; }
}
