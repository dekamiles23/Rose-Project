import {test,after,before} from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import type {Catalog} from '../src/types';
let temp:string;
let svc:typeof import('../electron/services');
let catalog:Catalog;
before(async()=>{
 temp=await fs.mkdtemp(path.join(os.tmpdir(),'rose-test-'));
 process.env.LOCALAPPDATA=temp;
 svc=await import('../electron/services');
 catalog=await svc.load();
});
after(async()=>{if(temp)await fs.rm(temp,{recursive:true,force:true})});
test('importa, instala, restaura e persiste um mod',async()=>{
 const gameDir=path.join(temp,'game'), source=path.join(temp,'source');
 await fs.mkdir(gameDir);await fs.mkdir(source);
 await fs.writeFile(path.join(gameDir,'config.txt'),'original');
 await fs.writeFile(path.join(source,'config.txt'),'mod');
 const game=await svc.addGame(catalog,'Jogo',gameDir);
 const mod=await svc.importMod(catalog,source,true,'Mod',game.id,'1.0','');
 const plans=await svc.preview(svc.plansFor(catalog,mod.id));
 assert.equal(plans[0].collision,true);
 await svc.install(catalog,mod.id,plans,true);
 assert.equal(await fs.readFile(path.join(gameDir,'config.txt'),'utf8'),'mod');
 assert.equal(await fs.readFile(path.join(gameDir,'config.txt.bak'),'utf8'),'original');
 await svc.disable(catalog,mod.id);
 assert.equal(await fs.readFile(path.join(gameDir,'config.txt'),'utf8'),'original');
 await svc.save(catalog);
 const loaded=await svc.load();
 assert.equal(loaded.mods[0].enabled,false);
 assert.equal(loaded.history.length,2);
});
test('remove uma entrada importada',async()=>{
 const id=catalog.mods[0].id;await svc.removeMod(catalog,id);
 assert.equal(catalog.mods.length,0);
});

test('importa arquivos ZIP e 7Z',async()=>{
 const {default:AdmZip}=await import('adm-zip');
 const {path7za}=await import('7zip-bin');
 const {execFile}=await import('node:child_process');
 const {promisify}=await import('node:util');
 const game=catalog.games[0];
 const zipPath=path.join(temp,'sample.zip');
 const zip=new AdmZip();zip.addFile('Data/file.txt',Buffer.from('zip'));zip.writeZip(zipPath);
 const zm=await svc.importMod(catalog,zipPath,false,'ZIP',game.id,'1.0','');
 assert.equal(zm.files[0].relative_path,'Data/file.txt');
 const input=path.join(temp,'seven-input');await fs.mkdir(input);
 await fs.writeFile(path.join(input,'file.txt'),'seven');
 const archive=path.join(temp,'sample.7z');
 await promisify(execFile)(path7za,['a',archive,'file.txt'],{cwd:input});
 const sm=await svc.importMod(catalog,archive,false,'7Z',game.id,'1.0','');
 assert.equal(await fs.readFile(sm.files[0].source_path,'utf8'),'seven');
});

test('categorias, informações, arquivo e reinstalação com backup persistem',async()=>{
 const gameDir=path.join(temp,'reinstall-game'),source=path.join(temp,'reinstall-source');
 await fs.mkdir(gameDir);await fs.mkdir(source);
 await fs.writeFile(path.join(gameDir,'data.txt'),'original');
 await fs.writeFile(path.join(source,'data.txt'),'mod');
 const game=await svc.addGame(catalog,'Outro jogo',gameDir);
 const category=svc.addCategory(catalog,'Minha categoria');
 const mod=await svc.importMod(catalog,source,true,'Mod de teste',game.id,'2.0','',{author:'Autora',category,description:'Descrição',website:'https://example.com',notes:'Nota'});
 assert.equal(mod.author,'Autora');assert.equal(mod.category,category);
 const plans=await svc.preview(svc.plansFor(catalog,mod.id));
 await svc.install(catalog,mod.id,plans,true);
 const entry=catalog.history.find(h=>h.mod_id===mod.id&&h.action==='Install')!;
 await svc.removeMod(catalog,mod.id);
 assert.equal(await fs.readFile(path.join(gameDir,'data.txt'),'utf8'),'original');
 assert.ok(catalog.archivedMods?.some(m=>m.id===mod.id));
 const reinstall=await svc.reinstallPlans(catalog,entry.id);
 await svc.reinstall(catalog,entry.id,reinstall.plans);
 assert.equal(await fs.readFile(path.join(gameDir,'data.txt'),'utf8'),'mod');
 const backup=catalog.history[0].files[0].backup;
 assert.equal(await fs.readFile(backup,'utf8'),'original');
 assert.ok(catalog.notifications?.some(n=>n.kind==='reinstall'&&!n.read));
 await svc.disable(catalog,mod.id);
 assert.equal(await fs.readFile(path.join(gameDir,'data.txt'),'utf8'),'original');
 await svc.save(catalog);
 const loaded=await svc.load();
 assert.equal(loaded.mods.find(m=>m.id===mod.id)?.description,'Descrição');
 assert.ok(loaded.categories?.includes(category));
 assert.ok(loaded.notifications?.some(n=>n.kind==='backup'));
});

test('conflitos exigem decisão e desinstalações preservam as outras camadas',async()=>{
 const {refreshModStates}=await import('../electron/mod-files');
 for(const order of ['lower-first','upper-first']){
  const gameDir=path.join(temp,order+'-game'),a=path.join(temp,order+'-a'),b=path.join(temp,order+'-b');
  await fs.mkdir(gameDir);await fs.mkdir(a);await fs.mkdir(b);
  const dest=path.join(gameDir,'data.txt');
  await fs.writeFile(dest,'original');await fs.writeFile(path.join(a,'data.txt'),'A');await fs.writeFile(path.join(b,'data.txt'),'B');
  const g=await svc.addGame(catalog,order,gameDir);
  const ma=await svc.importMod(catalog,a,true,'A '+order,g.id,'1','');
  const mb=await svc.importMod(catalog,b,true,'B '+order,g.id,'1','');
  await svc.install(catalog,ma.id,await svc.preview(svc.plansFor(catalog,ma.id),catalog,ma.id),true);
  const plans=await svc.preview(svc.plansFor(catalog,mb.id),catalog,mb.id);
  assert.equal(plans[0].ownerId,ma.id);
  await assert.rejects(()=>svc.install(catalog,mb.id,plans,true));
  const skipped=plans.map(p=>({...p,decision:'skip' as const}));
  await svc.install(catalog,mb.id,skipped,true);
  assert.equal(mb.enabled,false);assert.equal(await fs.readFile(dest,'utf8'),'A');
  await svc.install(catalog,mb.id,plans.map(p=>({...p,decision:'replace' as const})),true);
  await refreshModStates(catalog);assert.equal(ma.status,'problem');assert.equal(mb.status,'installed');
  if(order==='lower-first'){
   await svc.disable(catalog,ma.id);assert.equal(await fs.readFile(dest,'utf8'),'B');
   await svc.disable(catalog,mb.id);
  } else {
   await svc.disable(catalog,mb.id);assert.equal(await fs.readFile(dest,'utf8'),'A');
   await svc.disable(catalog,ma.id);
  }
  assert.equal(await fs.readFile(dest,'utf8'),'original');
 }
});
test('estados detectam arquivos ausentes e alterações externas',async()=>{
 const {refreshModStates}=await import('../electron/mod-files');
 const gameDir=path.join(temp,'status-game'),source=path.join(temp,'status-source');
 await fs.mkdir(gameDir);await fs.mkdir(source);
 const dest=path.join(gameDir,'file.txt');
 await fs.writeFile(path.join(source,'file.txt'),'mod');
 const g=await svc.addGame(catalog,'Status',gameDir);
 const m=await svc.importMod(catalog,source,true,'Status mod',g.id,'1','');
 await refreshModStates(catalog);assert.equal(m.status,'uninstalled');assert.equal(m.size_bytes,3);
 await svc.install(catalog,m.id,await svc.preview(svc.plansFor(catalog,m.id),catalog,m.id),false);
 await fs.writeFile(dest,'alterado');await refreshModStates(catalog);assert.equal(m.status,'problem');
 await assert.rejects(()=>svc.disable(catalog,m.id));
 assert.equal(await fs.readFile(dest,'utf8'),'alterado');
 await fs.unlink(dest);await refreshModStates(catalog);assert.equal(m.status,'missing');
});
test('ordenação e estatísticas usam dados da biblioteca',async()=>{
 const {sortMods,libraryStats}=await import('../src/library');
 const sample=catalog.mods.filter(m=>m.name.startsWith('A ')||m.name.startsWith('B '));
 const stats=libraryStats({...catalog,mods:sample});
 assert.equal(stats.bytes,sample.reduce((n,m)=>n+(m.size_bytes||0),0));
 assert.equal(stats.installed,sample.filter(m=>m.enabled).length);
 assert.deepEqual(sortMods(sample,'name-desc','pt-BR').map(m=>m.id),sortMods(sample,'name-asc','pt-BR').reverse().map(m=>m.id));
 const largest=sortMods(sample,'size-desc','pt-BR');
 assert.ok(largest.every((m,i)=>!i||(largest[i-1].size_bytes||0)>=(m.size_bytes||0)));
});

test('reinstalação permite reconsiderar arquivos ignorados sem perder o original',async()=>{
 const gameDir=path.join(temp,'partial-game'),a=path.join(temp,'partial-a'),b=path.join(temp,'partial-b');
 await fs.mkdir(gameDir);await fs.mkdir(a);await fs.mkdir(b);
 await fs.writeFile(path.join(gameDir,'shared.txt'),'original');
 await fs.writeFile(path.join(a,'shared.txt'),'A');
 await fs.writeFile(path.join(b,'shared.txt'),'B');await fs.writeFile(path.join(b,'other.txt'),'outro');
 const g=await svc.addGame(catalog,'Parcial',gameDir);
 const ma=await svc.importMod(catalog,a,true,'Parcial A',g.id,'1','');
 const mb=await svc.importMod(catalog,b,true,'Parcial B',g.id,'1','');
 await svc.install(catalog,ma.id,await svc.preview(svc.plansFor(catalog,ma.id),catalog,ma.id),true);
 const plans=await svc.preview(svc.plansFor(catalog,mb.id),catalog,mb.id);
 await svc.install(catalog,mb.id,plans.map(p=>p.ownerId?{...p,decision:'skip' as const}:p),true);
 const h=catalog.history.find(x=>x.mod_id===mb.id&&x.action==='Install')!;
 const again=await svc.reinstallPlans(catalog,h.id);
 await svc.reinstall(catalog,h.id,again.plans.map(p=>p.ownerId?{...p,decision:'replace' as const}:p));
 assert.equal(await fs.readFile(path.join(gameDir,'shared.txt'),'utf8'),'B');
 await svc.disable(catalog,mb.id);
 assert.equal(await fs.readFile(path.join(gameDir,'shared.txt'),'utf8'),'A');
 await svc.disable(catalog,ma.id);
 assert.equal(await fs.readFile(path.join(gameDir,'shared.txt'),'utf8'),'original');
});
