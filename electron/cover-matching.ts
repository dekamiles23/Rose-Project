export interface CoverTarget { names:string[]; year?:number }
export interface CoverCandidate { name:string; year?:number }
export const normalizeTitle=(s:string)=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');
const editions:Record<string,CoverTarget>={
 'Resident Evil 3':{names:['Resident Evil 3','Resident Evil 3: Nemesis'],year:1999},
 'Grand Theft Auto: Vice City':{names:['Grand Theft Auto: Vice City'],year:2002},
 'Silent Hill 3':{names:['Silent Hill 3'],year:2003},
 'Silent Hill 4':{names:['Silent Hill 4: The Room','Silent Hill 4'],year:2004},
 'God of War II':{names:['God of War II'],year:2007},
 'Shadow of the Colossus':{names:['Shadow of the Colossus'],year:2005},
 'Tekken 5':{names:['Tekken 5'],year:2004},
 'Metal Gear Solid 2':{names:['Metal Gear Solid 2: Sons of Liberty','Metal Gear Solid 2'],year:2001},
 'Metal Gear Solid 3':{names:['Metal Gear Solid 3: Snake Eater','Metal Gear Solid 3'],year:2004},
 'Devil May Cry 3':{names:["Devil May Cry 3: Dante's Awakening",'Devil May Cry 3'],year:2005},
 'Minecraft':{names:['Minecraft: Java Edition'],year:2011},
 'Resident Evil 5':{names:['Resident Evil 5'],year:2009},
 'Resident Evil 6':{names:['Resident Evil 6'],year:2012},
 'Resident Evil 7 biohazard':{names:['Resident Evil 7: Biohazard'],year:2017},
 'Resident Evil Village':{names:['Resident Evil Village'],year:2021},
 'Grand Theft Auto: San Andreas':{names:['Grand Theft Auto: San Andreas'],year:2004},
 'Grand Theft Auto III':{names:['Grand Theft Auto III'],year:2001},
 'Final Fantasy X':{names:['Final Fantasy X'],year:2001},
 'The Last of Us':{names:['The Last of Us'],year:2013},
 'Dark Souls':{names:['Dark Souls'],year:2011},
 'Dark Souls III':{names:['Dark Souls III'],year:2016},
 'Bloodborne':{names:['Bloodborne'],year:2015},
 "Dragon's Dogma":{names:["Dragon's Dogma"],year:2012},
 'Midnight Club 3: DUB Edition Remix':{names:['Midnight Club 3: DUB Edition Remix'],year:2006},

 'Resident Evil':{names:['Resident Evil','Biohazard'],year:1996},
 'Resident Evil 2':{names:['Resident Evil 2','Biohazard 2'],year:1998},

 'Resident Evil 4 (2005)':{names:['Resident Evil 4 (2005)','Resident Evil 4','Biohazard 4'],year:2005},
 'Resident Evil 4 Ultimate HD Edition':{names:['Resident Evil 4 Ultimate HD Edition','Resident Evil 4 / Biohazard 4 Ultimate HD Edition'],year:2014},
 'Resident Evil 2 Remake':{names:['Resident Evil 2','Biohazard RE:2','Resident Evil 2 Remake'],year:2019},
 'Resident Evil 3 Remake':{names:['Resident Evil 3','Biohazard RE:3','Resident Evil 3 Remake'],year:2020},
 'Resident Evil 4 Remake':{names:['Resident Evil 4','Biohazard 4','Resident Evil 4 Remake'],year:2023},
 'Silent Hill 2':{names:['Silent Hill 2','Silent Hill 2: Restless Dreams'],year:2001},
 'Silent Hill 2 Remake':{names:['Silent Hill 2','Silent Hill 2 Remake'],year:2024},
 'Skyrim Special Edition':{names:['The Elder Scrolls V: Skyrim Special Edition','Skyrim Special Edition'],year:2016},
 'The Elder Scrolls V: Skyrim':{names:['The Elder Scrolls V: Skyrim'],year:2011}
};
export function coverTarget(name:string):CoverTarget {
 const key=Object.keys(editions).find(k=>normalizeTitle(k)===normalizeTitle(name));
 return key?editions[key]:{names:[name]};
}
export function matchesCover(name:string,candidate:CoverCandidate):boolean {
 const target=coverTarget(name);
 return target.names.some(n=>normalizeTitle(n)===normalizeTitle(candidate.name)) && (!target.year||candidate.year===target.year||normalizeTitle(candidate.name).split(' ').includes(String(target.year)));
}
export function searchTitle(name:string):string {
 const t=coverTarget(name);return t.names[0].replace(/ Remake$/i,'');
}
