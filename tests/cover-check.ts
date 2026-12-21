import {app} from 'electron';
import {getVerifiedCover} from '../electron/covers';
import * as path from 'node:path';
const names=['Resident Evil','Resident Evil 2','Resident Evil 3','Resident Evil 4 (2005)','Resident Evil 4 Ultimate HD Edition','Resident Evil 5','Resident Evil 6','Resident Evil 7 biohazard','Resident Evil 2 Remake','Resident Evil 3 Remake','Resident Evil 4 Remake','Resident Evil Village','Grand Theft Auto: San Andreas','Grand Theft Auto III','Grand Theft Auto: Vice City','The Elder Scrolls V: Skyrim','Skyrim Special Edition','Silent Hill 2','Silent Hill 3','Silent Hill 4','Silent Hill 2 Remake','Shadow of the Colossus','God of War II','Final Fantasy X','Tekken 5','The Last of Us','Dark Souls','Dark Souls III','Bloodborne','Metal Gear Solid 2','Metal Gear Solid 3','Devil May Cry 3',"Dragon's Dogma",'Midnight Club 3: DUB Edition Remix','Minecraft'];
app.whenReady().then(async()=>{
 const dir=path.join(process.cwd(),'build','cover-check');
 async function worker(){for(;;){const name=names.shift();if(!name)return;const f=await getVerifiedCover(name,dir).catch(()=>'' );console.log(name+': '+(f?'OK':'sem correspondência'));}}
 await Promise.all(Array.from({length:4},()=>worker()));app.quit();
});