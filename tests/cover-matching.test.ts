import {test} from 'node:test';
import assert from 'node:assert/strict';
import {matchesCover} from '../electron/cover-matching';
test('distingue originais e remakes',()=>{
 assert.equal(matchesCover('Resident Evil 2',{name:'Resident Evil 2',year:2019}),false);
 assert.equal(matchesCover('Resident Evil 2 Remake',{name:'Resident Evil 2',year:2019}),true);
 assert.equal(matchesCover('Resident Evil 4 Remake',{name:'Resident Evil 4',year:2005}),false);
 assert.equal(matchesCover('Resident Evil 4 (2005)',{name:'Resident Evil 4 (2005)',year:2014}),true);
 assert.equal(matchesCover('Silent Hill 2',{name:'Silent Hill 2',year:2024}),false);
 assert.equal(matchesCover('Dark Souls',{name:'Dark Souls III',year:2016}),false);
});
