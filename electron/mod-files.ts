import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import type {Catalog,FileLayer,Mod,ModFile,Plan} from '../src/types';

const key=(p:string)=>process.platform==='win32'?path.resolve(p).toLowerCase():path.resolve(p);
async function stat(p:string) { try {const s=await fs.stat(p);return s.isFile()?s:undefined;} catch {return undefined;} }
async function digest(p:string) {
 const h=createHash('sha256');
 const f=await fs.open(p,'r');
 try {for await(const b of f.createReadStream())h.update(b);} finally {await f.close().catch(()=>{});}
 return h.digest('hex');
}
export function initializeOwnership(c:Catalog) {
 if(c.ownership)return;
 c.ownership={};
 // Older catalogs recorded only the current file and its backup.
 const rank=(m:Mod)=>{const i=c.history.findIndex(h=>(h.mod_id===m.id||(!h.mod_id&&h.mod_name===m.name))&&(h.action==='Install'||h.action==='Reinstall'));return i<0?0:c.history.length-i;};
 for(const m of [...c.mods].filter(m=>m.enabled).sort((a,b)=>rank(a)-rank(b))) {
  for(const f of m.files)if(f.destination_path){
   const k=key(f.destination_path);(c.ownership[k]??=[]).push({mod_id:m.id,destination:f.destination_path,backup_path:f.backup_path||'',backup_checksum:f.checksum||'',installed_checksum:f.installed_checksum||''});
  }
 }
}
function removeLayer(stack:FileLayer[],index:number) {
 const removed=stack[index];
 if(index+1<stack.length){stack[index+1].backup_path=removed.backup_path;stack[index+1].backup_checksum=removed.backup_checksum;}
 stack.splice(index,1);
}
function syncFiles(c:Catalog) {
 for(const stack of Object.values(c.ownership||{}))for(const l of stack){
  const m=c.mods.find(x=>x.id===l.mod_id)||c.archivedMods?.find(x=>x.id===l.mod_id);
  const f=m?.files.find(f=>f.destination_path&&key(f.destination_path)===key(l.destination));
  if(f){f.backup_path=l.backup_path;f.checksum=l.backup_checksum;f.installed_checksum=l.installed_checksum;}
 }
}
export async function previewFiles(c:Catalog,plans:Plan[],modId?:string):Promise<Plan[]> {
 initializeOwnership(c);
 return Promise.all(plans.map(async p=>{
  const stack=c.ownership?.[key(p.destination)]||[];
  const top=stack.at(-1),other=top&&top.mod_id!==modId?top:undefined;
  const owner=other&&c.mods.find(m=>m.id===other.mod_id);
  const sameOwner=p.ownerId===other?.mod_id;
  return {...p,collision:!!await stat(p.destination),ownerId:other?.mod_id,ownerName:owner?.name||other?.mod_id,decision:sameOwner?p.decision:undefined};
 }));
}
export async function refreshModStates(c:Catalog) {
 initializeOwnership(c);
 for(const m of c.mods) {
  let size=0,missing=false,problem=!!m.issue,active=0;
  for(const f of m.files) {
   const source=await stat(f.source_path);
   if(source)size+=source.size;else missing=true;
   if(!f.destination_path)continue;
   active++;
   const stack=c.ownership?.[key(f.destination_path)]||[],top=stack.at(-1);
   if(!top||top.mod_id!==m.id){problem=true;continue;}
   const target=await stat(f.destination_path);
   if(!target){missing=true;continue;}
   if(top.installed_checksum&&f.installed_mtime_ms!==target.mtimeMs){
    try {
     if(await digest(f.destination_path)!==top.installed_checksum)problem=true;
     else f.installed_mtime_ms=target.mtimeMs;
    } catch {problem=true;}
   }
  }
  if(m.enabled&&!active)problem=true;
  m.size_bytes=size;
  m.status=missing?'missing':problem?'problem':m.enabled?'installed':'uninstalled';
 }
}
export async function applyFiles(c:Catalog,m:Mod,plans:Plan[],replace:boolean,reinstall=false) {
 initializeOwnership(c);
 if(!plans.length||plans.length!==m.files.length)throw Error('Instalação inválida');
 if(m.enabled&&!reinstall)throw Error('Instalação inválida');
 if(new Set(plans.map(p=>key(p.destination))).size!==plans.length)throw Error('Destinos duplicados');
 const ledger=structuredClone(c.ownership||{}),files=m.files.map(f=>({...f}));
 const root=path.join(c.settings.backup_directory||path.join(c.dataDir,'backups'),'files-'+randomUUID());
 const snapshots=new Map<number,{destination:string;backup:string}>();
 const touched:number[]=[];
 const rows:Record<string,string>[]=[];
 try {
  for(let i=0;i<plans.length;i++){
   const p=plans[i],f=files[i];
   if(!path.isAbsolute(p.destination)||p.source!==f.source_path||!await stat(p.source))throw Error('Destino inválido');
   if(p.decision==='skip'){if(!f.destination_path){f.skipped=true;f.planned_destination=p.destination;}continue;}
   const d=path.resolve(p.destination),k=key(d),stack=ledger[k]??=[],top=stack.at(-1);
   if(reinstall&&f.destination_path&&key(f.destination_path)!==k)throw Error('Destino inválido');
   if(top&&top.mod_id!==m.id&&(p.decision!=='replace'||p.ownerId!==top.mod_id))throw Error('Conflito de mod não confirmado: '+d);
   const present=!!await stat(d);
   if(top&&top.mod_id!==m.id&&!present)throw Error('Arquivo ausente: '+d);
   if(present&&(!replace||!p.collision))throw Error('Destino já existe: '+d);
   if(!present&&p.collision)throw Error('Destino alterado: '+d);
   const oldIndex=stack.findIndex(l=>l.mod_id===m.id);
   let prior:FileLayer|undefined;
   if(oldIndex>=0){prior={...stack[oldIndex]};removeLayer(stack,oldIndex);}
   let backup='',checksum='';
   if(present){
    const adjacent=d+'.bak';
    if(!top&&!reinstall&&!await stat(adjacent))backup=adjacent;
    else {await fs.mkdir(root,{recursive:true});backup=path.join(root,String(i)+'.bak');}
    await fs.copyFile(d,backup);checksum=await digest(backup);
   }
   snapshots.set(i,{destination:d,backup});
   await fs.mkdir(path.dirname(d),{recursive:true});
   touched.push(i);await fs.copyFile(p.source,d);
   const installed=await digest(d),s=await stat(d);
   // Reinstalling the top layer keeps the backup from before that mod was installed.
   const keepPrior=prior&&top?.mod_id===m.id;
   const layer:FileLayer={mod_id:m.id,destination:d,backup_path:keepPrior?prior!.backup_path:backup,backup_checksum:keepPrior?prior!.backup_checksum:checksum,installed_checksum:installed};
   stack.push(layer);
   Object.assign(f,{destination_path:d,backup_path:layer.backup_path,checksum:layer.backup_checksum,installed_checksum:installed,installed_mtime_ms:s?.mtimeMs,planned_destination:d,skipped:false});
   rows.push({source:p.source,destination:d,backup});
  }
 } catch(e) {
  for(const i of touched.reverse()){
   const snap=snapshots.get(i)!;
   try {if(snap.backup)await fs.copyFile(snap.backup,snap.destination);else await fs.unlink(snap.destination).catch(()=>{});}
   catch {m.issue='Falha ao restaurar backup';}
  }
  throw e;
 }
 if(!rows.length){m.files=files;return rows;}
 c.ownership=ledger;m.files=files;m.enabled=files.some(f=>!!f.destination_path);m.issue=undefined;
 syncFiles(c);
 return rows;
}
export async function removeOwnedFiles(c:Catalog,m:Mod) {
 initializeOwnership(c);
 const rows:Record<string,string>[]=[];
 try {
  for(const f of m.files){
   if(!f.destination_path)continue;
   const d=f.destination_path,k=key(d),stack=c.ownership?.[k]||[],i=stack.findIndex(l=>l.mod_id===m.id);
   if(i<0)throw Error('Propriedade do arquivo desconhecida: '+d);
   const layer=stack[i];
   if(i===stack.length-1){
    const present=await stat(d);
    if(present&&layer.installed_checksum&&await digest(d)!==layer.installed_checksum)throw Error('Arquivo alterado após a instalação: '+d);
    if(layer.backup_path){
     if(!await stat(layer.backup_path)||(layer.backup_checksum&&await digest(layer.backup_path)!==layer.backup_checksum))throw Error('Backup inválido: '+layer.backup_path);
     await fs.mkdir(path.dirname(d),{recursive:true});await fs.copyFile(layer.backup_path,d);
    } else if(present)await fs.unlink(d);
   }
   rows.push({source:f.source_path,destination:d,backup:layer.backup_path});
   removeLayer(stack,i);if(!stack.length)delete c.ownership![k];
   f.destination_path=f.backup_path=f.checksum=f.installed_checksum='';f.installed_mtime_ms=undefined;f.skipped=false;
   syncFiles(c);
  }
  m.enabled=false;m.issue=undefined;
  return rows;
 } catch(e){m.enabled=m.files.some(f=>!!f.destination_path);m.issue=String(e instanceof Error?e.message:e);throw e;}
}
