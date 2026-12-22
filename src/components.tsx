import {t} from './i18n';
import {useEffect,useState,type ReactNode} from 'react';
export function Modal({title,children,onClose,wide=false}:{title:string;children:ReactNode;onClose:()=>void;wide?:boolean}) {
 useEffect(()=>{const f=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose()};window.addEventListener('keydown',f);return()=>window.removeEventListener('keydown',f)},[onClose]);
 return <div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><section role="dialog" aria-modal="true" aria-label={t(title)} className={'dialog '+(wide?'wide':'')}><h2>{t(title)}</h2>{children}</section></div>;
}
export function Cover({path,name,className=''}:{path:string;name:string;className?:string}) {
 const [src,setSrc]=useState('');
 useEffect(()=>{let active=true;setSrc('');if(path)window.rose.call<string>('image',{path}).then(v=>{if(active)setSrc(v)}).catch(()=>{});return()=>{active=false}},[path]);
 return <div className={'cover '+className}>{src?<img src={src} alt=""/>:<span>{name}</span>}</div>;
}
export function CatalogCover({name}:{name:string}) {
 const seed=Array.from(name).reduce((a,c,i)=>a+(i+1)*c.charCodeAt(0),0);
 return <div className="catalogCover" style={{background:'linear-gradient(135deg,rgb('+(85+seed%70)+',24,58),rgb('+(46+seed%35)+',18,52) 55%,#18122b)'}}><div>{name}</div><i>{Array.from({length:8},(_,i)=><b key={i} style={{left:170-i*9,top:10+i*8}}/>)}</i></div>;
}
export function Field({label,children}:{label:string;children:ReactNode}) {return <label className="field"><span className="eyebrow">{t(label)}</span>{children}</label>}
export const choose=(kind:string,initial='')=>window.rose.call<string>('choose',{kind,initial});
