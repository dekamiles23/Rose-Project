import type {Catalog,Mod,ModSort,ModStatus} from './types';

export const sortOptions:{value:ModSort;label:string}[]=[
 {value:'name-asc',label:'Nome (A–Z)'},{value:'name-desc',label:'Nome (Z–A)'},
 {value:'newest',label:'Mais recentes'},{value:'oldest',label:'Mais antigos'},
 {value:'category',label:'Categoria'},{value:'size-desc',label:'Maior tamanho'},{value:'size-asc',label:'Menor tamanho'}
];
export const statusLabels:Record<ModStatus,string>={installed:'Instalado',uninstalled:'Desinstalado',missing:'Arquivos ausentes',problem:'Problema detectado'};
export function sortMods(mods:Mod[],sort:ModSort,locale:string) {
 const collator=new Intl.Collator(locale,{sensitivity:'base',numeric:true});
 const byName=(a:Mod,b:Mod)=>collator.compare(a.name,b.name)||a.id.localeCompare(b.id);
 const date=(m:Mod)=>Date.parse(m.added_at)||0;
 return [...mods].sort((a,b)=>{
  const n=sort==='name-desc'?-byName(a,b):sort==='newest'?date(b)-date(a):sort==='oldest'?date(a)-date(b):
   sort==='category'?collator.compare(a.category||'Outros',b.category||'Outros'):
   sort==='size-desc'?(b.size_bytes||0)-(a.size_bytes||0):sort==='size-asc'?(a.size_bytes||0)-(b.size_bytes||0):byName(a,b);
  return n||byName(a,b);
 });
}
export function libraryStats(c:Catalog) {
 const counts=new Map<string,number>();
 let bytes=0,installed=0;
 for(const m of c.mods){const cat=m.category||'Outros';counts.set(cat,(counts.get(cat)||0)+1);bytes+=m.size_bytes||0;if(m.enabled)installed++;}
 const max=Math.max(0,...counts.values());
 return {installed,games:c.games.length,bytes,categories:counts.size,top:[...counts].filter(([,n])=>n===max).map(([name])=>name)};
}
export function formatBytes(bytes:number,locale:string) {
 const units=['B','KB','MB','GB','TB'];let n=Math.max(0,bytes),i=0;
 while(n>=1024&&i<units.length-1){n/=1024;i++;}
 return new Intl.NumberFormat(locale,{maximumFractionDigits:i?1:0}).format(n)+' '+units[i];
}
