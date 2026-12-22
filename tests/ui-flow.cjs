const {app,BrowserWindow,dialog}=require('electron');
const fs=require('node:fs');const os=require('node:os');const path=require('node:path');const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'rose-ui-'));
fs.mkdirSync(path.join(temp,'user'));app.setPath('userData',path.join(temp,'user'));app.setAppPath(root);process.env.LOCALAPPDATA=temp;
const data=path.join(temp,'RoseModManager');fs.mkdirSync(data);
fs.writeFileSync(path.join(data,'catalog.json'),JSON.stringify({games:[{id:'g1',name:'Jogo A',install_path:temp,image_path:'',version:'1.0',status:'Ready',added_at:'',platform:''},{id:'g2',name:'Jogo B',install_path:temp,image_path:'',version:'1.0',status:'Ready',added_at:'',platform:''}],mods:[],history:[]}));
const sample=path.join(temp,'Meu Mod.txt');fs.writeFileSync(sample,'mod');
dialog.showOpenDialog=async()=>({canceled:false,filePaths:[sample]});
app.on('browser-window-created',(_,w)=>w.hide());
require(path.join(root,'build/main.cjs'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
app.whenReady().then(async()=>{
 try {
  let w;for(let i=0;i<100;i++){w=BrowserWindow.getAllWindows()[0];if(w&&!w.webContents.isLoading())break;await sleep(100)}
  assert.ok(w);const js=s=>w.webContents.executeJavaScript(s,true);
  for(let i=0;i<100;i++){if(await js('!!document.querySelector(".plus")'))break;await sleep(100)}
  await js('document.querySelector(".plus").click()');await sleep(150);
  assert.equal(await js('!!document.querySelector(".dialog")'),true);
  assert.equal(await js('document.querySelector(".dialog h2").textContent'),'Cadastrar Mod');
  assert.deepEqual(await js('Array.from(document.querySelector("[aria-label=\\"Jogo do mod\\"]").options).map(o=>o.textContent).slice(1,3)'),['Jogo A','Jogo B']);
  await js('Array.from(document.querySelectorAll(".dialog button")).find(b=>b.textContent==="Selecionar").click()');await sleep(150);
  await js('Array.from(document.querySelectorAll(".dialogActions button")).find(b=>b.textContent==="Cadastrar mod").click()');await sleep(400);
  const saved=JSON.parse(fs.readFileSync(path.join(data,'catalog.json'),'utf8'));
  assert.equal(saved.mods.length,1);assert.equal(saved.mods[0].game_id,'g1');
  assert.equal(saved.mods[0].name,'Meu Mod');
  assert.equal(saved.mods[0].category,'Outros');
  assert.equal(await js('!!document.querySelector(".modSearch input")'),true);
  await js('Array.from(document.querySelectorAll(".topbarTools button")).find(b=>b.title==="Histórico de mods").click()');await sleep(150);
  assert.equal(await js('document.querySelector(".dialog h2").textContent'),'Histórico de mods');
  await js('Array.from(document.querySelectorAll(".dialogActions button")).find(b=>b.textContent==="Fechar").click()');await sleep(150);
  await js('document.querySelector(".notificationButton").click()');await sleep(150);
  assert.equal(await js('document.querySelector(".dialog h2").textContent'),'Central de notificações');
  await js('Array.from(document.querySelectorAll(".dialogActions button")).find(b=>b.textContent==="Fechar").click()');await sleep(150);
  await js('Array.from(document.querySelectorAll("nav button")).find(b=>b.textContent.includes("Config")).click()');await sleep(150);
  assert.equal(await js('document.querySelector(".dialog").textContent.includes("IGDB")'),false);
  console.log('Fluxo de cadastro e configurações OK');
 } catch(e){console.error(e);process.exitCode=1}
 finally {app.quit();}
});
app.on('will-quit',()=>{try{fs.rmSync(temp,{recursive:true,force:true})}catch{}});
