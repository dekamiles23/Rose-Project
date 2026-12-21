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
