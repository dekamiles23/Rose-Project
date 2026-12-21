import {net} from 'electron';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import {createHash} from 'node:crypto';
import {IGDB_CLIENT_ID,IGDB_CLIENT_SECRET} from './igdb-config';
import {coverTarget,matchesCover,searchTitle,normalizeTitle} from './cover-matching';
type IgdbGame={id:number;name:string;first_release_date?:number;cover?:{image_id?:string};game_type?:{type?:string};version_parent?:number};
type SteamItem={id:number;name:string;type?:string};
type Meta={requested:string;title:string;year?:number;provider:'igdb'|'steam';file:string};
const fetchJson=async<T>(url:string,options?:RequestInit):Promise<T>=>{
 const r=await net.fetch(url,{...options,signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error('HTTP '+r.status);return await r.json() as T;
};
let token:{value:string;expires:number}|undefined;
let tokenRequest:Promise<string>|undefined;
let igdbQueue:Promise<unknown>=Promise.resolve();
let nextRequest=0;
const delay=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms));
async function igdbRequest<T>(url:string,options:RequestInit):Promise<T> {
 const task=igdbQueue.then(async()=>{
  for(let attempt=0;attempt<3;attempt++) {
   await delay(Math.max(0,nextRequest-Date.now()));nextRequest=Date.now()+350;
   try{return await fetchJson<T>(url,options)}catch(e){if(!String(e).includes('429')||attempt===2)throw e;await delay(1200*(attempt+1));}
  }
  throw Error('IGDB indisponível');
 });
 igdbQueue=task.then(()=>{},()=>{});return task;
}
async function igdbToken() {
 if(token && token.expires>Date.now())return token.value;
 if(tokenRequest)return tokenRequest;
 tokenRequest=(async()=>{
  const r=await fetchJson<{access_token:string;expires_in:number}>('https://id.twitch.tv/oauth2/token',{
   method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
   body:new URLSearchParams({client_id:IGDB_CLIENT_ID,client_secret:IGDB_CLIENT_SECRET,grant_type:'client_credentials'}).toString()
  });
  if(!r.access_token)throw Error('Token indisponível');
  token={value:r.access_token,expires:Date.now()+Math.max(0,r.expires_in-60)*1000};return token.value;
 })().finally(()=>{tokenRequest=undefined});
 return tokenRequest;
}
async function fromIgdb(name:string) {
 if(!IGDB_CLIENT_ID||!IGDB_CLIENT_SECRET)return;
 const access=await igdbToken();
 const list=await igdbRequest<IgdbGame[]>('https://api.igdb.com/v4/games',{
  method:'POST',headers:{'Client-ID':IGDB_CLIENT_ID,Authorization:'Bearer '+access,'Content-Type':'text/plain'},
  body:'search '+JSON.stringify(searchTitle(name))+'; fields id,name,first_release_date,cover.image_id,game_type.type,version_parent; limit 50;'
 });
 const found=list.filter(g=>g.cover?.image_id && matchesCover(name,{name:g.name,year:g.first_release_date?new Date(g.first_release_date*1000).getUTCFullYear():undefined}));
 if(!found.length)return;
 if(!coverTarget(name).year && new Set(found.map(g=>g.first_release_date?new Date(g.first_release_date*1000).getUTCFullYear():0)).size>1)return;
 const rank=(g:IgdbGame)=> (g.version_parent?4:0)+(['main game','remake'].includes((g.game_type?.type||'').toLowerCase())?0:2);
 found.sort((a,b)=>rank(a)-rank(b)||a.id-b.id);
 const g=found[0];return {title:g.name,year:g.first_release_date?new Date(g.first_release_date*1000).getUTCFullYear():undefined,provider:'igdb' as const,url:'https://images.igdb.com/igdb/image/upload/t_cover_big/'+g.cover!.image_id+'.jpg'};
}
async function fromSteam(name:string) {
 const url='https://store.steampowered.com/api/storesearch/?'+new URLSearchParams({term:searchTitle(name),l:'english',cc:'US'});
 const result=await fetchJson<{items?:SteamItem[]}>(url);
 const candidates=(result.items||[]).filter(g=>coverTarget(name).names.some(n=>normalizeTitle(n)===normalizeTitle(g.name))).slice(0,8);
 const found:{title:string;year?:number;provider:'steam';url:string}[]=[];
 for(const g of candidates) {
  const details=await fetchJson<Record<string,{success:boolean;data?:{type:string;name:string;release_date?:{date:string}}}>>(
   'https://store.steampowered.com/api/appdetails?'+new URLSearchParams({appids:String(g.id),filters:'basic,release_date',l:'english',cc:'US'}));
  const d=details[String(g.id)]?.data;if(!d||d.type!=='game')continue;
  const year=Number(d.release_date?.date.match(/\b(19|20)\d{2}\b/)?.[0])||undefined;
  if(matchesCover(name,{name:d.name,year})) found.push({title:d.name,year,provider:'steam',url:'https://cdn.cloudflare.steamstatic.com/steam/apps/'+g.id+'/library_600x900.jpg'});
 }
 return found.length===1?found[0]:undefined;
}
export async function getVerifiedCover(name:string,dir:string):Promise<string> {
 await fs.mkdir(dir,{recursive:true});
 const key=createHash('sha256').update(normalizeTitle(name)).digest('hex').slice(0,24);
 const metaPath=path.join(dir,key+'.json');
 try {
  const meta=JSON.parse(await fs.readFile(metaPath,'utf8')) as Meta;
  if(meta.requested===name && matchesCover(name,{name:meta.title,year:meta.year}) && [key+'.jpg',key+'.png',key+'.webp'].includes(meta.file)) {
   const p=path.join(dir,meta.file);if((await fs.stat(p)).size>100)return p;
  }
 } catch {}
 let result:Awaited<ReturnType<typeof fromIgdb>>|Awaited<ReturnType<typeof fromSteam>>;
 try {result=await fromIgdb(name)} catch {}
 if(!result)try {result=await fromSteam(name)} catch {}
 if(!result)return '';
 const response=await net.fetch(result.url,{signal:AbortSignal.timeout(15000)});if(!response.ok)return '';
 const bytes=Buffer.from(await response.arrayBuffer());
 const ext=bytes[0]===0xff&&bytes[1]===0xd8?'.jpg':bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))?'.png':bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP'?'.webp':'';
 if(!ext||bytes.length<100)return '';
 const file=key+ext,p=path.join(dir,file);
 await fs.writeFile(p,bytes);
 await fs.writeFile(metaPath,JSON.stringify({requested:name,title:result.title,year:result.year,provider:result.provider,file} satisfies Meta),'utf8');
 return p;
}
