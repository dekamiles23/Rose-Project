import {app,net} from 'electron';
import {IGDB_CLIENT_ID,IGDB_CLIENT_SECRET} from '../electron/igdb-config';
app.whenReady().then(async()=>{
 const r=await net.fetch('https://id.twitch.tv/oauth2/token',{method:'POST',body:new URLSearchParams({client_id:IGDB_CLIENT_ID,client_secret:IGDB_CLIENT_SECRET,grant_type:'client_credentials'}).toString(),headers:{'Content-Type':'application/x-www-form-urlencoded'}});
 const token=(await r.json() as {access_token:string}).access_token;
 for(const name of ['Minecraft','Minecraft: Java Edition','Minecraft Java Edition']){
  await new Promise(r=>setTimeout(r,400));
  const res=await net.fetch('https://api.igdb.com/v4/games',{method:'POST',headers:{'Client-ID':IGDB_CLIENT_ID,Authorization:'Bearer '+token,'Content-Type':'text/plain'},body:'search '+JSON.stringify(name)+'; fields name,first_release_date,cover.image_id,game_type.type,version_parent; limit 50;'});
  const list=await res.json() as {name:string;first_release_date?:number;cover?:unknown;game_type?:unknown;version_parent?:number}[];
  console.log(name,JSON.stringify(Array.isArray(list)?list.filter(g=>g.name.toLowerCase().includes('minecraft')).slice(0,20).map(g=>[g.name,g.first_release_date?new Date(g.first_release_date*1000).getUTCFullYear():null,!!g.cover,g.game_type,g.version_parent]):res.status));
 }
 app.quit();
}).catch(e=>{console.error(String(e));app.quit()});