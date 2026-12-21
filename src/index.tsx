import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Background} from './Background';
import {Cover,Modal} from './components';
import {Dialogs,type ModalState} from './dialogs';
import type {Catalog,Mod,Plan} from './types';
import './style.css';
const catalogNames=['Resident Evil','Resident Evil 2','Resident Evil 3','Resident Evil 4 (2005)','Resident Evil 4 Ultimate HD Edition','Resident Evil 5','Resident Evil 6','Resident Evil 7 biohazard','Resident Evil 2 Remake','Resident Evil 3 Remake','Resident Evil 4 Remake','Resident Evil Village','Grand Theft Auto: San Andreas','Grand Theft Auto III','Grand Theft Auto: Vice City','The Elder Scrolls V: Skyrim','Skyrim Special Edition','Silent Hill 2','Silent Hill 3','Silent Hill 4','Silent Hill 2 Remake','Shadow of the Colossus','God of War II','Final Fantasy X','Tekken 5','The Last of Us','Dark Souls','Dark Souls III','Bloodborne','Metal Gear Solid 2','Metal Gear Solid 3','Devil May Cry 3',"Dragon's Dogma",'Midnight Club 3: DUB Edition Remix','Minecraft'];
function App(){
 const [c,setC]=useState<Catalog|null>(null),[page,setPage]=useState(0),[modal,setModal]=useState<ModalState|null>(null),[menu,setMenu]=useState<{x:number,y:number,items:{label:string,run:()=>void}[]}|null>(null),[filter,setFilter]=useState('Todos'),[message,setMessage]=useState(''),[selectedGame,setSelectedGame]=useState('');
 const [covers,setCovers]=useState<Record<string,string>>({});const audio=useRef<HTMLAudioElement>(null);
 useEffect(()=>{window.rose.call<Catalog>('load').then(setC).catch(e=>setMessage(String(e)));return window.rose.onCover(v=>setCovers(old=>({...old,[v.name]:v.path})))},[]);
 const gameCoverKey=c?.games.map(g=>g.id+':'+g.name+':'+g.image_path).join('|');
 useEffect(()=>{if(c)void window.rose.call('covers',{names:[]}).catch(()=>{});},[gameCoverKey]);
 useEffect(()=>{if(modal?.type==='games'||modal?.type==='import')void window.rose.call('covers',{names:catalogNames}).catch(()=>{});},[modal?.type]);
 useEffect(()=>{if(audio.current && c){audio.current.muted=!!c.settings.music_muted;audio.current.volume=.12;void audio.current.play().catch(()=>{});}},[c?.settings.music_muted,!!c]);
 useEffect(()=>{if(!message)return;const t=setTimeout(()=>setMessage(''),6000);return()=>clearTimeout(t)},[message]);
 useEffect(()=>{if(!menu)return;const f=()=>setMenu(null);window.addEventListener('click',f);window.addEventListener('blur',f);return()=>{window.removeEventListener('click',f);window.removeEventListener('blur',f)}},[menu]);
 async function call<T=Catalog>(action:string,data?:unknown):Promise<T|undefined>{
  try{const result=await window.rose.call<T>(action,data);if(result && typeof result==='object' && 'games' in result)setC(result as unknown as Catalog);return result;}catch(e){setModal({type:'alert',text:String(e).replace(/^Error invoking remote method.*?Error: /,'')});return undefined;}
 }
 const open=(type:string,id?:string)=>{setMenu(null);setModal({type,id});};
 const context=(e:React.MouseEvent,items:{label:string,run:()=>void}[])=>{e.preventDefault();e.stopPropagation();setMenu({x:e.clientX,y:e.clientY,items});};
 async function install(m:Mod){const plans=await call<Plan[]>('plans',{id:m.id});if(plans)setModal({type:'preview',id:m.id,plans});}
 async function toggle(m:Mod){if(!m.enabled){await install(m);return;}setModal({type:'disable',id:m.id});}
 const conflicts=new Set<string>();if(c){const owners=new Map<string,string>();for(const m of c.mods)for(const f of m.files){const k=(f.destination_path||f.relative_path).replaceAll('\\','/').toLowerCase();const prior=owners.get(k);if(prior&&prior!==m.id){conflicts.add(prior);conflicts.add(m.id)}else owners.set(k,m.id);}}
 const current=c?.mods.find(m=>m.id===modal?.id);
 const detailId=useRef('');
 function details(id:string){detailId.current=id;setPage(2);setMenu(null)}
 const detail=c?.mods.find(m=>m.id===detailId.current);
 const visible=c?.mods.filter(m=>filter==='Todos'||filter==='Ativos'&&m.enabled||filter==='Desativados'&&!m.enabled||filter==='Conflitos'&&conflicts.has(m.id))||[];
 return <div className="shell"><Background/><div className="decor left"/><div className="decor right"/>
 <header className="topbar"><nav>
 <button className={'nav '+(page===0?'active':'')} onClick={()=>setPage(1)}>Mods<br/>instalados</button>
 <button className="nav" onClick={()=>open('settings')}>Config.</button>
 <button className="nav" onClick={()=>open('games')}>Biblioteca<br/>de jogos</button>
 </nav><button className="plus round" title="Importar mod" onClick={e=>context(e,[{label:'Importar MOD — Pasta',run:()=>open('import')},{label:'Importar MOD — .Zip',run:()=>open('import')}])}>＋</button></header>
 <main>
 {page===0&&<section className="page gamesPage"><div className="eyebrow">COLLECTION / LOCAL LIBRARY</div><div className="titleRow"><h1>Mods instalados</h1><span className="muted">{c?.games.length||0} jogo{c?.games.length!==1?'s':''}</span></div>
 <div className="gameGrid scroll">{c?.games.map(g=><article className="gameCard" key={g.id} onContextMenu={e=>context(e,[{label:'Excluir jogo',run:()=>setModal({type:'removeGame',id:g.id})},{label:'Verificar jogo',run:()=>{void call('scan',{id:g.id}).then(r=>{if(r)setMessage('Jogo disponível')})}}])}>
 <Cover className="gameCover" path={covers[g.name]||g.image_path||''} name={g.name.slice(0,2).toUpperCase()}/>
 <div className="titleRow"><strong>{g.name}</strong>{g.platform&&g.platform!=='Steam'&&<small className="badge">{g.platform}</small>}</div>
 <span className="muted">{c?.mods.filter(m=>m.game_id===g.id).length||0} mods</span>
 <button onClick={()=>{setSelectedGame(g.id);setPage(1);setMessage('Selecionado '+g.name)}}>Selecionar</button></article>)}
 <button className="addCard" style={{gridColumn:1,gridRow:Math.ceil((c?.games.length||0)/4)+1}} title="Cadastrar mod" onClick={()=>open('import')}>＋</button></div></section>}
 {page===1&&<section className="page"><button className="round back" title="Voltar" onClick={()=>setPage(0)}>←</button>
 <div className="eyebrow">MOD COLLECTION / SAFE INSTALL</div><div className="titleRow"><h1>Mods instalados</h1><div className="actions"><button onClick={()=>open('import')}>＋ Importar mod</button><button className="primary" onClick={()=>{const m=c?.mods.find(x=>x.id===detailId.current&&!x.enabled);if(m){void install(m);return;}const pending=c?.mods.filter(x=>!x.enabled)||[];if(pending.length===1)void install(pending[0]);else if(pending.length)setModal({type:'selectMod'});else setModal({type:'import'});}}>＋  Instalar mod</button></div></div>
 <div className="panel safety"><span className="eyebrow">◆ Arquivos não executados</span><span className="muted">Ao substituir, o original vira .bak na mesma pasta.</span></div>
 {visible.length?<div className="tableWrap"><table><thead><tr>{['Mod','Jogo','Arquivos','Estado','Ações'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{visible.map(m=><tr key={m.id} onDoubleClick={()=>details(m.id)} onContextMenu={e=>context(e,[{label:'Ver detalhes',run:()=>details(m.id)},{label:'Configurar mod',run:()=>open('editMod',m.id)},{label:'Remover mod',run:()=>open('removeMod',m.id)}])}>
 <td>{m.name}</td><td><img className="steam" src="./steam.png" alt=""/> {c?.games.find(g=>g.id===m.game_id)?.name||'Jogo desconhecido'}</td><td>{m.files.length}</td><td>{m.enabled?'Ativo':conflicts.has(m.id)?'Conflito detectado':'Disponível'}</td><td><div className="actions"><button onClick={()=>open('files',m.id)}>Arquivos</button><button onClick={()=>void toggle(m)}>{m.enabled?'Desinstalar':'Instalar'}</button><button className="danger" onClick={()=>open('removeMod',m.id)}><img src="./Lixeira.png" alt=""/> Remover</button></div></td></tr>)}</tbody></table></div>:<div className="emptySpace"><div className="panel"><h3>Nenhum mod nesta área</h3><span className="muted">Importe um arquivo ZIP, 7Z ou arquivo individual para começar.</span></div></div>}
 <div className="toolbar"><span className="muted">Filtro</span><select value={filter} onChange={e=>setFilter(e.target.value)}>{['Todos','Ativos','Desativados','Conflitos'].map(x=><option key={x}>{x}</option>)}</select><span className="spacer"/><span className="muted">{visible.length} mostrado(s) · {c?.mods.length||0} mods</span></div></section>}
 {page===2&&detail&&<section className="page"><button className="round back" onClick={()=>setPage(1)}>←</button><h1>Detalhes do mod - {detail.name}</h1>
 <div className="details"><Cover className="detailCover" path={detail.image_path} name={detail.name.slice(0,2).toUpperCase()}/><div className="detailFields">
 {Object.entries({'Nome do mod':detail.name,'Versão':detail.version,'Jogo':c?.games.find(g=>g.id===detail.game_id)?.name||'Jogo desconhecido','Estado':detail.enabled?'Ativo':'Desativado','Descrição':detail.description||'Sem descrição'}).map(([k,v])=><React.Fragment key={k}><span className="eyebrow">{k}</span><span className="muted">{v}</span></React.Fragment>)}
 <div className="actions"><button className="primary" onClick={()=>void toggle(detail)}>{detail.enabled?'Desinstalar':'Instalar'}</button><button className="danger" onClick={()=>open('removeMod',detail.id)}>Remover</button><button onClick={()=>open('editMod',detail.id)}>Configurar</button></div></div></div>
 <span className="eyebrow">Arquivos do mod</span><div className="tableWrap"><table><thead><tr><th>Arquivo</th><th>Origem</th><th>Destino</th></tr></thead><tbody>{detail.files.map((f,i)=><tr key={i}><td>{f.relative_path}</td><td>{f.source_path}</td><td>{f.destination_path||'Não instalado'}</td></tr>)}</tbody></table></div></section>}
 {page===3&&<section className="page"><button className="round back" onClick={()=>setPage(0)}>←</button><div className="eyebrow">APPEARANCE · STORAGE · SAFETY</div><h1>Configurações</h1><div className="configGrid"><div className="panel"><h3>Tema e aparência</h3><span className="muted">Paleta Sakura neon</span><select defaultValue="Sakura Midnight"><option>Sakura Midnight</option><option>Sakura Rose</option><option>High Contrast</option></select><label><input type="checkbox"/> Interface compacta</label><label><input type="checkbox" defaultChecked/> Efeitos visuais neon</label></div>
 <div className="panel"><h3>Backups e diretórios</h3><span className="muted">Pasta de backups</span><input readOnly value={c?.settings.backup_directory||''}/><button onClick={()=>open('backupFolder')}>Alterar pasta de backups</button><label><input type="checkbox" checked disabled readOnly/> Verificar backups por SHA-256</label></div>
 <div className="panel"><h3>Instalação segura</h3><span className="muted">Comportamento padrão</span>{['Confirmar todos os destinos','Criar backup antes de substituir','Detectar conflitos entre mods'].map(x=><label key={x}><input type="checkbox" defaultChecked/> {x}</label>)}</div></div>
 <div className="panel titleRow"><h3>Histórico local</h3><span className="spacer"/><span className="muted">Instalações e restaurações são registradas automaticamente</span><button onClick={()=>setPage(4)}>Abrir histórico</button></div></section>}
 {page===4&&<section className="page"><button className="round back" onClick={()=>setPage(3)}>←</button><div className="eyebrow">RECOVERY CENTER / LOCAL HISTORY</div><h1>History & Backups</h1><span className="muted">Review changed files, verify saved originals, and confirm destination paths before restoring.</span>
 {c?.history.length?<div className="tableWrap"><table><thead><tr>{['Activity','Backup status','File paths','Recorded','Actions'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{c.history.map(h=><tr key={h.id}><td>{h.action} | {h.game_name} · {h.mod_name}</td><td>{h.result}</td><td className="paths">{h.files.map(f=>['Source: '+(f.source||''),'Destination: '+(f.destination||''),f.backup?'Backup: '+f.backup:''].filter(Boolean).join('\n')).join('\n')}</td><td>{h.created_at}</td><td><div className="actions"><button onClick={()=>setModal({type:'restoreHistory',id:h.id})}>Restore file</button><button onClick={()=>setModal({type:'reinstallHistory',id:h.id})}>Reinstall file</button></div></td></tr>)}</tbody></table></div>:<p className="muted">No file operations yet. Installs and restores will be recorded here with source, destination, and backup paths.</p>}</section>}
 </main>
 <div className="social">
 <button title="Livepix" aria-label="Doação pelo Livepix" onClick={()=>void call('external',{url:'https://livepix.gg/milesdeka12'})}>
 <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20.5 4.7 13.3C.2 8.8 6.5 2.3 11 6.8l1 1 1-1c4.5-4.5 10.8 2 6.3 6.5Z"/><path d="M12 10v6m2-5.2c-.5-.6-1.2-.8-2-.8-2.5 0-2.7 2.7 0 3 2.7.3 2.5 3 0 3-.9 0-1.7-.3-2.2-1"/></svg>
 </button>
 <button title="Ko-Fi" aria-label="Café no Ko-Fi" onClick={()=>void call('external',{url:'https://ko-fi.com/milesdeka'})}>
 <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 10h13v4a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6z"/><path d="M17 11h2a2.5 2.5 0 0 1 0 5h-2M3 22h16M8 7c-2-2 2-3 0-5m5 5c-2-2 2-3 0-5"/></svg>
 </button></div>
 <footer>Rose local · Dados em {c?.dataDir||''}{message&&<span> · {message}</span>}</footer>
 <audio ref={audio} src="./bgs.mp3" loop autoPlay/>
 {menu&&<div className="context" style={{left:Math.min(menu.x,window.innerWidth-220),top:Math.min(menu.y,window.innerHeight-menu.items.length*38-12)}}>{menu.items.map(i=><button key={i.label} onClick={i.run}>{i.label}</button>)}</div>}
 {modal&&c&&<Dialogs key={modal.type+(modal.id||'')} state={modal} catalog={c} selectedGame={selectedGame} catalogNames={catalogNames} covers={covers} current={current} call={call} close={()=>setModal(null)} setModal={setModal} navigate={setPage} onInstalled={()=>setPage(1)}/>}
 </div>;
}
createRoot(document.getElementById('root')!).render(<App/>);