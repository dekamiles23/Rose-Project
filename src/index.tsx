import {t,setLocale,languages,type Locale} from './i18n';
import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Background} from './Background';
import {Cover,Modal} from './components';
import {Dialogs,type ModalState} from './dialogs';
import {ActivityCenter} from './ActivityCenter';
import {sortMods,sortOptions,libraryStats,formatBytes,statusLabels} from './library';
import type {Catalog,Mod,ModSort,Plan,UpdateState} from './types';
import './style.css';
const catalogNames=['Resident Evil','Resident Evil 2','Resident Evil 3','Resident Evil 4 (2005)','Resident Evil 4 Ultimate HD Edition','Resident Evil 5','Resident Evil 6','Resident Evil 7 biohazard','Resident Evil 2 Remake','Resident Evil 3 Remake','Resident Evil 4 Remake','Resident Evil Village','Grand Theft Auto: San Andreas','Grand Theft Auto III','Grand Theft Auto: Vice City','The Elder Scrolls V: Skyrim','Skyrim Special Edition','Silent Hill 2','Silent Hill 3','Silent Hill 4','Silent Hill 2 Remake','Shadow of the Colossus','God of War II','Final Fantasy X','Tekken 5','The Last of Us','Dark Souls','Dark Souls III','Bloodborne','Metal Gear Solid 2','Metal Gear Solid 3','Devil May Cry 3',"Dragon's Dogma",'Midnight Club 3: DUB Edition Remix','Minecraft'];
function App(){
 const [c,setC]=useState<Catalog|null>(null),[page,setPage]=useState(0),[modal,setModal]=useState<ModalState|null>(null),[menu,setMenu]=useState<{x:number,y:number,items:{label:string,run:()=>void}[]}|null>(null),[filter,setFilter]=useState('Todos'),[message,setMessage]=useState(''),[selectedGame,setSelectedGame]=useState('');
 const [search,setSearch]=useState(''),[categoryFilter,setCategoryFilter]=useState('');
 const [language,setLanguage]=useState<Locale>('pt-BR'),[languageOpen,setLanguageOpen]=useState(false);
 const [update,setUpdate]=useState<UpdateState>({phase:'idle'}),[updateOpen,setUpdateOpen]=useState(false);
 useEffect(()=>{void window.rose.call<UpdateState>('updateState').then(setUpdate).catch(()=>{});return window.rose.onUpdate(setUpdate)},[]);
 async function updateAction(action:string){try{const s=await window.rose.call<UpdateState>(action);if(s && typeof s==='object' && 'phase' in s)setUpdate(s);}catch(e){setUpdate({phase:'error',message:String(e)});}}
 const [covers,setCovers]=useState<Record<string,string>>({});const audio=useRef<HTMLAudioElement>(null);
 useEffect(()=>{window.rose.call<Catalog>('load').then(v=>{setLocale(v.settings.language);setLanguage(v.settings.language||'pt-BR');setC(v)}).catch(e=>setMessage(String(e)));return window.rose.onCover(v=>setCovers(old=>({...old,[v.name]:v.path})))},[]);
 useEffect(()=>{document.documentElement.lang=language},[language]);
 useEffect(()=>{let busy=false;const refresh=async()=>{if(busy||document.hidden)return;busy=true;try{const v=await window.rose.call<Catalog>('refreshStatus');setC(v);}catch{}finally{busy=false;}};const timer=window.setInterval(()=>void refresh(),60000);window.addEventListener('focus',refresh);return()=>{clearInterval(timer);window.removeEventListener('focus',refresh)}},[]);
 async function changeLanguage(value:Locale){const result=await call<Catalog>('settings',{language:value});if(result){setLocale(value);setLanguage(value);setLanguageOpen(false);}}
 const gameCoverKey=c?.games.map(g=>g.id+':'+g.name+':'+g.image_path).join('|');
 useEffect(()=>{if(c)void window.rose.call('covers',{names:[]}).catch(()=>{});},[gameCoverKey]);
 useEffect(()=>{if(modal?.type==='games'||modal?.type==='import')void window.rose.call('covers',{names:catalogNames}).catch(()=>{});},[modal?.type]);
 useEffect(()=>{if(audio.current && c){audio.current.muted=!!c.settings.music_muted;audio.current.volume=.12;void audio.current.play().catch(()=>{});}},[c?.settings.music_muted,!!c]);
 useEffect(()=>{if(!message)return;const t=setTimeout(()=>setMessage(''),6000);return()=>clearTimeout(t)},[message]);
 useEffect(()=>{if(!menu)return;const f=()=>setMenu(null);window.addEventListener('click',f);window.addEventListener('blur',f);return()=>{window.removeEventListener('click',f);window.removeEventListener('blur',f)}},[menu]);
 async function call<T=Catalog>(action:string,data?:unknown):Promise<T|undefined>{
  try{const result=await window.rose.call<T>(action,data);if(result && typeof result==='object' && 'games' in result)setC(result as unknown as Catalog);return result;}catch(e){void window.rose.call<Catalog>('load').then(setC).catch(()=>{});setModal({type:'alert',text:String(e).replace(/^Error invoking remote method.*?Error: /,'')});return undefined;}
 }
 const open=(type:string,id?:string)=>{setMenu(null);setModal({type,id});};
 const context=(e:React.MouseEvent,items:{label:string,run:()=>void}[])=>{e.preventDefault();e.stopPropagation();setMenu({x:e.clientX,y:e.clientY,items});};
 async function install(m:Mod){const plans=await call<Plan[]>('plans',{id:m.id});if(plans)setModal({type:'preview',id:m.id,plans});}
 async function toggle(m:Mod){if(!m.enabled){await install(m);return;}setModal({type:'disable',id:m.id});}
 const conflicts=new Set<string>(Object.values(c?.ownership||{}).filter(stack=>stack.length>1).flatMap(stack=>stack.map(l=>l.mod_id)));
 const current=c?.mods.find(m=>m.id===modal?.id);
 const detailId=useRef('');
 function details(id:string){detailId.current=id;setPage(2);setMenu(null)}
 const detail=c?.mods.find(m=>m.id===detailId.current);
 const visible=sortMods(c?.mods.filter(m=>(!search||m.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()))&&(!categoryFilter||(m.category||'Outros')===categoryFilter)&&(filter==='Todos'||filter==='Ativos'&&m.enabled||filter==='Desativados'&&!m.enabled||filter==='Conflitos'&&conflicts.has(m.id)))||[],c?.settings.mod_sort||'name-asc',language);
 const stats=c?libraryStats(c):undefined;
 return <div className="shell"><Background/><div className="decor left"/><div className="decor right"/>
 <header className="topbar"><nav>
 <button className={'nav '+(page===0?'active':'')} onClick={()=>setPage(1)}><span>{t('Mods instalados')}</span></button>
 <button className="nav" onClick={()=>open('settings')}>{t('Config.')}</button>
 <button className="nav" onClick={()=>open('games')}>{t('Biblioteca')}<br/>{t('de jogos')}</button>
 </nav><div className="topbarTools">
 <button className="round" title={t('Histórico de mods')} aria-label={t('Histórico de mods')} onClick={()=>open('history')}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 1 3 6.7M3 5v7h7m2-5v5l4 2"/></svg></button>
 <button className="round notificationButton" title={t('Notificações')} aria-label={t('Notificações')} onClick={()=>{open('notifications');void call('readNotifications')}}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12h4"/></svg>{!!c?.notifications?.some(n=>!n.read)&&<span className="updateDot"/>}</button>
 <button className="plus round" title={t('Importar mod')} onClick={()=>open('import')}>＋</button>
 <button className="round updateButton" title={t('Verificar atualizações')} aria-label={t('Verificar atualizações')} onClick={()=>{setUpdateOpen(true);void updateAction('updateCheck');}}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v13m-5-5 5 5 5-5M5 20h14"/></svg>{(update.phase==='available'||update.phase==='ready')&&<span className="updateDot"/>}</button>
 </div></header>
 <main>
 {page===0&&<section className="page gamesPage"><div className="eyebrow">{t("COLLECTION / LOCAL LIBRARY")}</div><div className="titleRow"><h1>{t("Mods instalados")}</h1><span className="muted">{c?.games.length||0} {t(c?.games.length===1?'jogo':'jogos')}</span></div>
 <div className="gameGrid scroll">{c?.games.map(g=><article className="gameCard" key={g.id} onContextMenu={e=>context(e,[{label:'Excluir jogo',run:()=>setModal({type:'removeGame',id:g.id})},{label:'Verificar jogo',run:()=>{void call('scan',{id:g.id}).then(r=>{if(r)setMessage('Jogo disponível')})}}])}>
 <Cover className="gameCover" path={covers[g.name]||g.image_path||''} name={g.name.slice(0,2).toUpperCase()}/>
 <div className="titleRow"><strong>{g.name}</strong>{g.platform&&g.platform!=='Steam'&&<small className="badge">{g.platform}</small>}</div>
 <span className="muted">{c?.mods.filter(m=>m.game_id===g.id).length||0} mods</span>
 <button onClick={()=>{setSelectedGame(g.id);setPage(1);setMessage('Selecionado '+g.name)}}>{t("Selecionar")}</button></article>)}
 <button className="addCard" title={t("Cadastrar mod")} onClick={()=>open('import')}>＋</button></div><button className="round historyShortcut" title={t("Histórico de mods")} aria-label={t("Histórico de mods")} onClick={()=>open('history')}>↶</button></section>}
 {page===1&&<section className="page"><button className="round back" title={t("Voltar")} onClick={()=>setPage(0)}>←</button>
 <div className="eyebrow">{t("MOD COLLECTION / SAFE INSTALL")}</div><div className="titleRow"><h1>{t("Mods instalados")}</h1><div className="actions"><button onClick={()=>open('import')}>{t('＋ Importar mod')}</button><button className="primary" onClick={()=>{const m=c?.mods.find(x=>x.id===detailId.current&&!x.enabled);if(m){void install(m);return;}const pending=c?.mods.filter(x=>!x.enabled)||[];if(pending.length===1)void install(pending[0]);else if(pending.length)setModal({type:'selectMod'});else setModal({type:'import'});}}>{t('＋  Instalar mod')}</button></div></div>
 <div className="panel safety"><span className="eyebrow">{t('◆ Arquivos não executados')}</span><span className="muted">{t("Arquivos substituídos são preservados em backup.")}</span></div>
 <details className="libraryStats" open><summary>{t("Estatísticas da biblioteca")}</summary>{stats&&<div className="statsGrid">{[[t("Mods instalados"),String(stats.installed)],[t("Jogos cadastrados"),String(stats.games)],[t("Espaço dos mods"),formatBytes(stats.bytes,language)],[t("Categorias utilizadas"),String(stats.categories)],[t("Categoria mais usada"),stats.top.map(x=>t(x)).join(", ")||"—"]].map(([label,value])=><div key={label}><span className="muted">{label}</span><strong>{value}</strong></div>)}</div>}</details>
 <div className="modSearch"><input type="search" aria-label={t("Pesquisar mods")} placeholder={t("Pesquisar por nome do mod")} value={search} onChange={e=>setSearch(e.target.value)}/><select aria-label={t("Categoria")} value={categoryFilter} onChange={e=>setCategoryFilter(e.target.value)}><option value="">{t("Todas as categorias")}</option>{(c?.categories||[]).map(x=><option key={x} value={x}>{t(x)}</option>)}</select><select aria-label={t('Ordenar mods')} value={c?.settings.mod_sort||'name-asc'} onChange={e=>void call('settings',{mod_sort:e.target.value as ModSort})}>{sortOptions.map(o=><option key={o.value} value={o.value}>{t(o.label)}</option>)}</select></div>
 {visible.length?<div className="tableWrap"><table><thead><tr>{['Mod','Jogo','Categoria','Arquivos','Tamanho','Estado','Ações'].map(x=><th key={x}>{t(x)}</th>)}</tr></thead><tbody>{visible.map(m=><tr key={m.id} onDoubleClick={()=>details(m.id)} onContextMenu={e=>context(e,[{label:'Ver detalhes',run:()=>details(m.id)},{label:'Configurar mod',run:()=>open('editMod',m.id)},{label:'Remover mod',run:()=>open('removeMod',m.id)}])}>
 <td>{m.name}</td><td><img className="steam" src="./steam.png" alt=""/> {c?.games.find(g=>g.id===m.game_id)?.name||t('Jogo desconhecido')}</td><td>{t(m.category||'Outros')}</td><td>{m.files.length}</td><td>{formatBytes(m.size_bytes||0,language)}</td><td><span className={'modStatus '+(m.status||(m.enabled?'installed':'uninstalled'))} title={m.issue||''}>{t(statusLabels[m.status||(m.enabled?'installed':'uninstalled')])}</span></td><td><div className="actions"><button onClick={()=>open('files',m.id)}>{t("Arquivos")}</button><button onClick={()=>void toggle(m)}>{m.enabled?t("Desinstalar"):t("Instalar")}</button><button className="danger" onClick={()=>open('removeMod',m.id)}><img src="./Lixeira.png" alt=""/> {t("Remover")}</button></div></td></tr>)}</tbody></table></div>:<div className="emptySpace"><div className="panel"><h3>{t("Nenhum mod nesta área")}</h3><span className="muted">{t("Importe um arquivo ZIP, 7Z ou arquivo individual para começar.")}</span></div></div>}
 <div className="toolbar"><span className="muted">{t("Filtro")}</span><select value={filter} onChange={e=>setFilter(e.target.value)}>{['Todos','Ativos','Desativados','Conflitos'].map(x=><option key={x} value={x}>{t(x)}</option>)}</select><span className="spacer"/><span className="muted">{visible.length} {t('mostrado(s)')} · {c?.mods.length||0} mods</span></div></section>}
 {page===2&&detail&&<section className="page"><button className="round back" onClick={()=>setPage(1)}>←</button><h1>{t('Detalhes do mod -')} {detail.name}</h1>
 <div className="details"><Cover className="detailCover" path={detail.image_path} name={detail.name.slice(0,2).toUpperCase()}/><div className="detailFields">
 {Object.entries({'Nome do mod':detail.name,'Versão':detail.version,'Autor':detail.author||'—','Categoria':t(detail.category||'Outros'),'Website':detail.website||'—','Observações':detail.notes||'—','Jogo':c?.games.find(g=>g.id===detail.game_id)?.name||t('Jogo desconhecido'),'Estado':t(statusLabels[detail.status||(detail.enabled?'installed':'uninstalled')]),'Descrição':detail.description||'Sem descrição'}).map(([k,v])=><React.Fragment key={k}><span className="eyebrow">{t(k)}</span><span className="muted">{k==='Estado'||v==='Sem descrição'||v==='Jogo desconhecido'?t(v):v}</span></React.Fragment>)}
 <div className="actions"><button className="primary" onClick={()=>void toggle(detail)}>{detail.enabled?t("Desinstalar"):t("Instalar")}</button><button className="danger" onClick={()=>open('removeMod',detail.id)}>{t("Remover")}</button><button onClick={()=>open('editMod',detail.id)}>{t("Configurar")}</button></div></div></div>
 <span className="eyebrow">{t("Arquivos do mod")}</span><div className="tableWrap"><table><thead><tr><th>{t('Arquivo')}</th><th>{t("Origem")}</th><th>{t("Destino")}</th></tr></thead><tbody>{detail.files.map((f,i)=><tr key={i}><td>{f.relative_path}</td><td>{f.source_path}</td><td>{f.destination_path||t('Não instalado')}</td></tr>)}</tbody></table></div></section>}
 </main>
 <div className="social">
 <div className="languageControl"><button className="languageButton" aria-expanded={languageOpen} onClick={()=>setLanguageOpen(!languageOpen)}>{t('Idioma')}</button>
 {languageOpen&&<div className="languageMenu" role="group" aria-label={t('Idioma')}>{languages.map(l=><button key={l.id} className={language===l.id?'selected':''} aria-pressed={language===l.id} onClick={()=>void changeLanguage(l.id)}>{l.label}</button>)}</div>}</div>
 <button title="Livepix" aria-label={t("Doação pelo Livepix")} onClick={()=>void call('external',{url:'https://livepix.gg/milesdeka12'})}>
 <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20.5 4.7 13.3C.2 8.8 6.5 2.3 11 6.8l1 1 1-1c4.5-4.5 10.8 2 6.3 6.5Z"/><path d="M12 10v6m2-5.2c-.5-.6-1.2-.8-2-.8-2.5 0-2.7 2.7 0 3 2.7.3 2.5 3 0 3-.9 0-1.7-.3-2.2-1"/></svg>
 </button>
 <button title="Ko-Fi" aria-label={t("Café no Ko-Fi")} onClick={()=>void call('external',{url:'https://ko-fi.com/milesdeka'})}>
 <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 10h13v4a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6z"/><path d="M17 11h2a2.5 2.5 0 0 1 0 5h-2M3 22h16M8 7c-2-2 2-3 0-5m5 5c-2-2 2-3 0-5"/></svg>
 </button></div>
 <footer>{t('Rose local · Dados em ')}{c?.dataDir||''}{message&&<span> · {t(message)}</span>}</footer>
 <audio ref={audio} src="./bgs.mp3" loop autoPlay/>
 {menu&&<div className="context" style={{left:Math.min(menu.x,window.innerWidth-220),top:Math.min(menu.y,window.innerHeight-menu.items.length*38-12)}}>{menu.items.map(i=><button key={i.label} onClick={i.run}>{t(i.label)}</button>)}</div>}
 {updateOpen&&<Modal title={t("Atualizações")} onClose={()=>setUpdateOpen(false)}><p className="muted">{update.phase==='checking'?t("Verificando o GitHub…"):update.phase==='current'?t("Você está usando a versão mais recente."):update.phase==='available'?t("Nova versão disponível: ")+update.version:update.phase==='downloading'?t("Baixando atualização… ")+(update.percent||0)+'%':update.phase==='installing'?t('Reiniciando para instalar a atualização…'):update.phase==='ready'?t("Atualização pronta para instalar."):t(update.message||'Verifique se há uma nova versão.')}</p><div className="dialogActions"><button onClick={()=>setUpdateOpen(false)}>{t("Fechar")}</button>{update.phase==='available'?<button className="primary" onClick={()=>void updateAction('updateDownload')}>{t("Baixar atualização")}</button>:update.phase==='ready'?<button className="primary" onClick={()=>void updateAction('updateInstall')}>{t("Reiniciar e instalar")}</button>:<button disabled={update.phase==='checking'||update.phase==='downloading'||update.phase==='installing'} onClick={()=>void updateAction('updateCheck')}>{t("Verificar")}</button>}</div></Modal>}
 {(modal?.type==='history'||modal?.type==='notifications')&&c&&<ActivityCenter mode={modal.type} catalog={c} close={()=>setModal(null)} onReinstall={async id=>{const r=await call<{modId:string;modName:string;plans:Plan[]}>('reinstallHistory',{id});if(r)setModal({type:'reinstallPreview',id,modId:r.modId,modName:r.modName,plans:r.plans});}} onRestore={id=>setModal({type:'restoreHistory',id})}/>}
 {modal&&c&&modal.type!=='history'&&modal.type!=='notifications'&&<Dialogs key={modal.type+(modal.id||'')} state={modal} catalog={c} selectedGame={selectedGame} catalogNames={catalogNames} covers={covers} current={current} call={call} close={()=>setModal(null)} setModal={setModal} navigate={setPage} onInstalled={()=>setPage(1)}/>}
 </div>;
}
createRoot(document.getElementById('root')!).render(<App/>);