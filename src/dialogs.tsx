import {t} from './i18n';
import {useState,type FormEvent} from 'react';
import {Modal,Cover,CatalogCover,Field,choose} from './components';
import type {Catalog,Mod,Plan,Settings} from './types';
export interface ModalState {type:string;id?:string;text?:string;plans?:Plan[];gameName?:string;modName?:string;modId?:string}
type Call=<T=Catalog>(action:string,data?:unknown)=>Promise<T|undefined>;
interface Props {state:ModalState;catalog:Catalog;selectedGame:string;catalogNames:string[];covers:Record<string,string>;current?:Mod;call:Call;close:()=>void;setModal:(m:ModalState|null)=>void;navigate:(n:number)=>void;onInstalled:()=>void}
export function Dialogs({state,catalog:c,selectedGame,catalogNames,covers,current:m,call,close,setModal,navigate,onInstalled}:Props) {
 const [name,setName]=useState(''),[version,setVersion]=useState('1.0'),[input,setInput]=useState(''),[folder,setFolder]=useState(false),[image,setImage]=useState(m?.image_path||''),[game,setGame]=useState(state.gameName?'catalog:'+state.gameName:m?.game_id||selectedGame||c.games[0]?.id||''),[newGame,setNewGame]=useState(!!state.gameName);
 const [gameName,setGameName]=useState(state.gameName||''),[gameFolder,setGameFolder]=useState(''),[gameVersion,setGameVersion]=useState('1.0'),[gameImage,setGameImage]=useState('');
 const [desc,setDesc]=useState(m?.description||''),[directory,setDirectory]=useState(m?.install_directory||''),[source,setSource]=useState(m?.source_archive||''),[replace,setReplace]=useState(m?.preferences?.replace_files??true),[backup,setBackup]=useState(m?.preferences?.backup_original??true);
 const [author,setAuthor]=useState(m?.author||''),[category,setCategory]=useState(m?.category||'Outros'),[website,setWebsite]=useState(m?.website||''),[notes,setNotes]=useState(m?.notes||''),[creatingCategory,setCreatingCategory]=useState(false),[categoryName,setCategoryName]=useState('');
 const [settings,setSettings]=useState<Settings>({...c.settings}),[plans,setPlans]=useState<Plan[]>(state.plans||[]),[confirmation,setConfirmation]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const pick=async(kind:string,fn:(v:string)=>void,initial='')=>{const p=await choose(kind,initial);if(p)fn(p)};
 const footer=(label:string,fn:()=>void,disabled=false)=><div className="dialogActions"><button onClick={close}>{t("Cancelar")}</button><button className="primary" disabled={disabled||busy} onClick={fn}>{t(label)}</button></div>;
 const fail=(s:string)=>setError(s);
 async function action(a:string,d:unknown,after=close){setBusy(true);try{const r=await call(a,d);if(r!==undefined)after();}finally{setBusy(false)}}
 const categoryField=<Field label={t('Categoria')}><select value={category} onChange={e=>setCategory(e.target.value)}>{(c.categories||['Outros']).map(x=><option key={x} value={x}>{t(x)}</option>)}</select>
 {creatingCategory?<div className="row"><input aria-label={t('Nome da categoria')} value={categoryName} onChange={e=>setCategoryName(e.target.value)}/><button disabled={!categoryName.trim()} onClick={async()=>{const r=await call<Catalog>('addCategory',{name:categoryName});if(r){setCategory(r.categories?.find(x=>x.toLocaleLowerCase()===categoryName.trim().toLocaleLowerCase())||category);setCategoryName('');setCreatingCategory(false);}}}>{t('Criar')}</button><button onClick={()=>setCreatingCategory(false)}>{t('Cancelar')}</button></div>:<button onClick={()=>setCreatingCategory(true)}>＋ {t('Criar categoria')}</button>}</Field>;
 const infoFields=<><Field label={t('Autor')}><input value={author} onChange={e=>setAuthor(e.target.value)}/></Field><Field label={t('Descrição')}><textarea value={desc} onChange={e=>setDesc(e.target.value)}/></Field><Field label="Website"><input value={website} onChange={e=>setWebsite(e.target.value)}/></Field><Field label={t('Observações')}><textarea value={notes} onChange={e=>setNotes(e.target.value)}/></Field></>;
 const alert=error?<p className="error">{t(error)}</p>:null;
 if(state.type==='alert')return <Modal title="Rose Mod Manager" onClose={close}><p>{t(state.text||'')}</p><div className="dialogActions"><button className="primary" onClick={close}>OK</button></div></Modal>;
 if(state.type==='games')return <Modal title={t("Biblioteca de jogos")} onClose={close} wide>
 <div className="carouselArea"><button className="round" onClick={()=>document.getElementById('carousel')?.scrollBy({left:-480,behavior:'smooth'})}>‹</button>
 <div id="carousel" className="carousel">
 {c.games.map(g=><article className="carouselCard" key={g.id}><Cover className="carouselCover" path={covers[g.name]||g.image_path} name={g.name.slice(0,2).toUpperCase()}/><strong>{g.name}</strong><span className="muted">{t('versão')} {g.version}</span></article>)}
 {catalogNames.filter(n=>!c.games.some(g=>g.name.toLowerCase()===n.toLowerCase())).map(n=><article className="carouselCard" key={n}>{covers[n]?<Cover className="carouselCover" path={covers[n]} name={n}/>:<CatalogCover name={n}/>}<strong>{n}</strong><span className="muted">{t("versão disponível para cadastro")}</span><button className="primary" onClick={()=>setModal({type:'import',gameName:n})}>{t("Cadastrar mod para este jogo")}</button></article>)}
 </div><button className="round" onClick={()=>document.getElementById('carousel')?.scrollBy({left:480,behavior:'smooth'})}>›</button></div>
 <div className="dialogActions"><button className="primary" onClick={()=>setModal({type:'import'})}>{t('＋ Cadastrar mod')}</button><button onClick={close}>{t("Fechar")}</button></div></Modal>;
 if(state.type==='import'){
 const submit=async()=>{
  if(!input||!name.trim())return fail('Selecione o mod e informe o nome.');
  let gid=game;
  if(newGame){
   if(!gameFolder||!gameName.trim())return fail('Informe nome e pasta do jogo.');
   const r=await call<Catalog>('addGame',{name:gameName,folder:gameFolder,version:gameVersion,image:gameImage});
   if(!r)return;
   gid=r.games.find(g=>g.install_path.toLowerCase()===gameFolder.toLowerCase()||g.name.toLowerCase()===gameName.trim().toLowerCase())?.id||'';
  }
  if(!gid)return fail('Selecione um jogo.');
  await action('import',{input,folder,name,game_id:gid,version,image_path:image,info:{author,category,description:desc,website,notes}},()=>{close();onInstalled()});
 };
 const selected=c.games.find(g=>g.id===game);
 return <Modal title={t("Cadastrar Mod")} onClose={close}><div className="formColumns registerMod">
 <div className="formLeft">
 <Field label={t("Capa do jogo")}><Cover className="importCover" path={newGame?gameImage||covers[gameName]||'':covers[selected?.name||'']||selected?.image_path||''} name={newGame?gameName.slice(0,2).toUpperCase()||'JOGO':selected?.name.slice(0,2).toUpperCase()||'JOGO'}/></Field>
 <Field label={t("Jogos da Biblioteca de Jogos")}>
 <select aria-label={t("Jogo do mod")} value={newGame?(game.startsWith('catalog:')?game:'new'):game} onChange={e=>{const value=e.target.value;setGame(value);if(value==='new'){setNewGame(true);setGameName('')}else if(value.startsWith('catalog:')){setNewGame(true);setGameName(value.slice(8))}else{setNewGame(false)}}}>
 <option value="">{t("Selecione um jogo")}</option>
 <optgroup label={t("Jogos cadastrados")}>{c.games.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</optgroup>
 <optgroup label={t("Biblioteca de Jogos")}>{catalogNames.filter(n=>!c.games.some(g=>g.name.toLowerCase()===n.toLowerCase())).map(n=><option key={n} value={'catalog:'+n}>{n}</option>)}</optgroup>
 <option value="new">{t('＋ Cadastrar novo jogo')}</option>
 </select></Field>
 </div>
 <div className="formRight">
 <Field label={t("Arquivo do mod")}><div className="row"><span className="muted filename">{input?input.split(/[\\/]/).pop():t("Nenhum arquivo selecionado")}</span>
 <button onClick={()=>void pick('mod',p=>{setInput(p);setFolder(false);if(!name)setName(p.split(/[\\/]/).pop()?.replace(/\.[^.]+$/,'')||'')})}>{t("Selecionar")}</button>
 <button onClick={()=>void pick('folder',p=>{setInput(p);setFolder(true);if(!name)setName(p.split(/[\\/]/).pop()||'')})}>{t("Pasta")}</button></div></Field>
 <Field label={t("Nome do mod")}><input value={name} onChange={e=>setName(e.target.value)}/></Field>
 <Field label={t("Versão")}><input value={version} onChange={e=>setVersion(e.target.value)}/></Field>
 {input&&categoryField}
 {infoFields}
 <Field label={t("Capa do mod")}><button onClick={()=>void pick('image',setImage)}>{image?t("Alterar capa"):t("Escolher capa")}</button></Field>
 {newGame&&<>
 <Field label={t("Nome do jogo")}><input value={gameName} onChange={e=>setGameName(e.target.value)}/></Field>
 <Field label={t("Versão do jogo")}><input value={gameVersion} onChange={e=>setGameVersion(e.target.value)}/></Field>
 <Field label={t("Pasta do jogo")}><div className="row"><input value={gameFolder} onChange={e=>setGameFolder(e.target.value)}/><button onClick={()=>void pick('folder',setGameFolder)}>…</button></div></Field>
 <Field label={t("Capa do jogo")}><button onClick={()=>void pick('image',setGameImage)}>{gameImage?t("Alterar capa"):t("Escolher capa")}</button></Field>
 </>}
 </div></div>{alert}{footer('Cadastrar mod',()=>void submit())}</Modal>;
 }
  if(state.type==='preview'||state.type==='reinstallPreview') {
 const isReinstall=state.type==='reinstallPreview';
 const confirm=async()=>{
  const r=await call<Plan[]>('preview',{plans,modId:isReinstall?state.modId:state.id});if(!r)return;
  setPlans(r);if(r.some(p=>p.ownerId&&!p.decision)||r.some(p=>p.collision)&&!confirmation){setConfirmation(true);return;}
  await action(isReinstall?'reinstall':'install',{id:state.id,plans:r,replace:confirmation},()=>{close();onInstalled()});
 };
 return <Modal title={t(isReinstall?'Reinstalar mod':'Instalar mod')} onClose={close} wide><p>{t("Instalar")} {m?.name||state.modName||''}{t(". Para cada arquivo do mod, escolha o arquivo correspondente no jogo. Se ele já existir, o original vira .bak e o mod entra no lugar. Nada é alterado até você confirmar.")}</p>
 <div className="tableWrap"><table><thead><tr><th>{t("Arquivo do mod")}</th><th>{t("Arquivo no jogo")}</th><th/></tr></thead><tbody>{plans.map((p,i)=><tr key={i}><td>{p.source.split(/[\\/]/).pop()}{p.ownerId&&<div className="conflictInfo"><strong>{t('Conflito com')} {p.ownerName}</strong><span>{t('Substituir pode alterar o funcionamento do outro mod. O arquivo atual será salvo em backup.')}</span><select aria-label={t('Resolver conflito')} value={p.decision||''} onChange={e=>{const decision=e.target.value as 'replace'|'skip'|'';setPlans(old=>old.map((v,j)=>j===i?{...v,decision:decision||undefined}:v));}}><option value="">{t('Escolha uma opção')}</option><option value="replace">{t('Substituir')}</option><option value="skip">{t('Ignorar arquivo')}</option></select></div>}</td><td><input value={p.destination} onChange={e=>{setPlans(old=>old.map((v,j)=>j===i?{...v,destination:e.target.value,collision:false,ownerId:undefined,ownerName:undefined,decision:undefined}:v));setConfirmation(false)}}/></td><td><button onClick={async()=>{const dest=await choose('destination',p.destination);if(dest){setPlans(old=>old.map((v,j)=>j===i?{...v,destination:dest,collision:false,ownerId:undefined,ownerName:undefined,decision:undefined}:v));setConfirmation(false)}}}>{t("Escolher…")}</button></td></tr>)}</tbody></table></div>
 {confirmation&&plans.some(p=>p.ownerId&&!p.decision)&&<p className="warning">{t('Escolha substituir ou ignorar para cada conflito.')}</p>}
 {(confirmation||isReinstall)&&<p className="warning">{t(isReinstall?'Antes da reinstalação, os arquivos existentes serão copiados para a pasta de backups.':'Arquivos existentes serão substituídos após criar backups. Deseja continuar?')}</p>}
 {footer(isReinstall?'Reinstalar mod':confirmation?'Substituir e instalar':'Instalar',()=>void confirm(),!plans.length)}</Modal>;
 }
 if(state.type==='settings')return <Modal title={t("Configurações do programa")} onClose={close}>
 <Field label={t("Tema e aparência")}><select defaultValue="Sakura Midnight"><option>Sakura Midnight</option><option>Sakura Rose</option><option>{t("Alto contraste")}</option></select></Field>
 <Field label={t("Pasta de backups")}><input readOnly value={settings.backup_directory}/></Field>
 <Field label={t("Instalação")}><label><input type="checkbox" defaultChecked/> {t("Sempre confirmar caminhos completos")}</label><label><input type="checkbox" defaultChecked/> {t("Renomear o original para .bak antes de substituir")}</label><label><input type="checkbox" defaultChecked/> {t("Detectar conflitos entre mods")}</label></Field>
 <Field label={t("Som")}><input type="range" min="0" max="100" value={settings.volume??70} onChange={e=>setSettings({...settings,volume:+e.target.value})}/><label><input type="checkbox" checked={!!settings.music_muted} onChange={e=>setSettings({...settings,music_muted:e.target.checked})}/> {t("Silenciar música de fundo")}</label></Field>
 <Field label={t("Gerenciador de saves")}><div className="row"><input value={settings.save_directory||''} onChange={e=>setSettings({...settings,save_directory:e.target.value})}/><button onClick={()=>void pick('folder',p=>setSettings({...settings,save_directory:p}))}>{t("Escolher pasta")}</button></div></Field>
 <div className="dialogActions"><span className="spacer"/><button onClick={close}>{t("Cancelar")}</button><button className="primary" onClick={()=>void action('settings',settings)}>{t("Salvar")}</button></div></Modal>;
 if(state.type==='backupFolder')return <Modal title={t("Pasta de backups")} onClose={close}><input readOnly value={settings.backup_directory}/><div className="dialogActions"><button onClick={()=>void pick('folder',p=>void action('settings',{backup_directory:p}),settings.backup_directory)}>{t("Escolher pasta")}</button><button onClick={close}>{t("Fechar")}</button></div></Modal>;
 if(state.type==='files'&&m)return <Modal title={t("Files · ")+m.name} onClose={close} wide><div className="paths">{m.files.map((f,i)=><p key={i}>{f.relative_path}<br/>{t('Source:')} {f.source_path}<br/>{t('Destination:')} {f.destination_path||t('Not installed')}<br/>{t('Backup:')} {f.backup_path||t('None')}</p>)}</div><div className="dialogActions"><button onClick={close}>{t("Fechar")}</button></div></Modal>;
 if(state.type==='selectMod')return <Modal title={t("Instalar mod")} onClose={close}>{c.mods.filter(x=>!x.enabled).map(x=><button key={x.id} onClick={async()=>{const p=await call<Plan[]>('plans',{id:x.id});if(p)setModal({type:'preview',id:x.id,plans:p})}}>{x.name}</button>)}</Modal>;
 if(state.type==='editMod'&&m)return <Modal title={t("Configuração do mod")} onClose={close}><div className="formColumns"><div className="formLeft"><Cover className="editCover" path={image} name={m.name.slice(0,2)}/><button onClick={()=>void pick('image',setImage)}>{t("Alterar capa")}</button></div><div className="formRight">
 <Field label={t("Título do mod")}><input value={name||m.name} onChange={e=>setName(e.target.value)}/></Field><Field label={t("Versão")}><input value={version==='1.0'?m.version:version} onChange={e=>setVersion(e.target.value)}/></Field>
 {categoryField}{infoFields}<Field label={t("Diretório de instalação")}><div className="row"><input value={directory} onChange={e=>setDirectory(e.target.value)}/><button onClick={()=>void pick('folder',setDirectory)}>{t("Escolher…")}</button></div></Field>
 <Field label={t("Mod para qual jogo")}><select value={game} onChange={e=>setGame(e.target.value)}>{c.games.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></Field>
 <Field label={t("Arquivos do mod")}><div className="row"><input value={source} onChange={e=>setSource(e.target.value)}/><button onClick={()=>void pick('folder',setSource)}>{t("Pasta")}</button><button onClick={()=>void pick('mod',setSource)}>{t("Arquivos")}</button></div></Field>
 <label><input type="checkbox" checked={replace} onChange={e=>setReplace(e.target.checked)}/> {t("Substituir arquivos com o mesmo nome")}</label>
 <label><input type="checkbox" checked={backup} onChange={e=>setBackup(e.target.checked)}/> {t("Renomear o original para .bak antes de substituir")}</label>
 </div></div>{footer('Salvar alterações',()=>void action('editMod',{id:m.id,fields:{name:name||m.name,version:version==='1.0'?m.version:version,description:desc,author,category,website,notes,install_directory:directory,game_id:game,image_path:image,source_archive:source,preferences:{replace_files:replace,backup_original:backup}}}))}</Modal>;
 if(['disable','removeMod','removeGame','restoreHistory','reinstallHistory'].includes(state.type)) {
 const titles:Record<string,string>={disable:'Restaurar arquivos originais?',removeMod:'Desinstalar e remover mod?',removeGame:'Remover jogo da biblioteca?',restoreHistory:'Restore saved originals?',reinstallHistory:'Reinstall recorded files?'};
 const target=m?.name||c.games.find(g=>g.id===state.id)?.name||c.history.find(h=>h.id===state.id)?.mod_name||'';
 const confirm=async()=>{
  if(state.type==='reinstallHistory'){const p=await call<Plan[]>('reinstallHistory',{id:state.id});if(p){const h=c.history.find(x=>x.id===state.id),mod=c.mods.find(x=>x.name===h?.mod_name&&c.games.find(g=>g.id===x.game_id)?.name===h?.game_name);if(mod)setModal({type:'preview',id:mod.id,plans:p})}return;}
  await action(state.type,{id:state.id},()=>{close();if(state.type==='removeGame')navigate(0)});
 };
 return <Modal title={titles[state.type]} onClose={close}><p>{target}</p><p>{state.type==='removeGame'?t("Os arquivos da pasta de instalação não serão alterados."):t("Os arquivos associados serão processados conforme os registros locais. Deseja continuar?")}</p>
 {m?.enabled&&<div className="paths">{m.files.filter(f=>f.backup_path).map(f=><div key={f.source_path}>{f.destination_path}</div>)}</div>}
 {footer('Confirmar',()=>void confirm())}</Modal>;
 }
 return null;
}