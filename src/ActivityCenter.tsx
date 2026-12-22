import {Modal} from './components';
import {t} from './i18n';
import type {Catalog,HistoryEntry} from './types';

export function ActivityCenter({mode,catalog,close,onReinstall,onRestore}:{mode:'history'|'notifications';catalog:Catalog;close:()=>void;onReinstall:(id:string)=>Promise<void>;onRestore:(id:string)=>void}) {
 const date=(s:string)=>{const d=new Date(s);return Number.isNaN(d.getTime())?s:d.toLocaleString(document.documentElement.lang||'pt-BR')};
 const labels={install:'Instalação',reinstall:'Reinstalação',uninstall:'Desinstalação',backup:'Backup',error:'Erro'};
 const linked=(h:HistoryEntry)=>[...catalog.mods,...(catalog.archivedMods||[])].find(m=>h.mod_id?m.id===h.mod_id:m.name===h.mod_name&&catalog.games.find(g=>g.id===m.game_id)?.name===h.game_name);
 return <Modal title={t(mode==='history'?'Histórico de mods':'Central de notificações')} onClose={close} wide>
 {mode==='history'?<div className="activityList">
 {catalog.history.length?catalog.history.map(h=><article className="activityEntry" key={h.id}>
 <div className="titleRow"><strong>{t(h.action)} · {h.mod_name}</strong><span className="muted">{date(h.created_at)}</span></div>
 <span className="muted">{h.game_name} · {t(h.result)}</span>
 {!!h.files.length&&<details><summary>{t('Arquivos')} ({h.files.length})</summary><div className="paths">{h.files.map((f,i)=><p key={i}>{[f.source?t('Source: ')+f.source:'',f.destination?t('Destination: ')+f.destination:'',f.backup?t('Backup: ')+f.backup:''].filter(Boolean).join('\n')}</p>)}</div></details>}
 <div className="actions">
 {linked(h)&&h.files.some(f=>f.source&&f.destination)&&<button onClick={()=>void onReinstall(h.id)}>{t('Reinstalar mod')}</button>}
 {h.action==='Install'&&linked(h)?.enabled&&<button onClick={()=>onRestore(h.id)}>{t('Restore file')}</button>}
 </div></article>):<p className="muted">{t('Nenhuma operação registrada.')}</p>}
 </div>:<div className="activityList">
 {catalog.notifications?.length?catalog.notifications.map(n=><article className="activityEntry" key={n.id}><div className="titleRow"><strong>{t(labels[n.kind])}{n.mod_name?' · '+n.mod_name:''}</strong><span className="muted">{date(n.created_at)}</span></div><p className="muted">{t(n.message)}</p></article>):<p className="muted">{t('Nenhuma notificação ainda.')}</p>}
 </div>}
 <div className="dialogActions"><button onClick={close}>{t('Fechar')}</button></div></Modal>;
}
