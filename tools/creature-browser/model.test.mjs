import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalog,selectRows} from './model.mjs';
const c={id:'pack:a',name:'Giant Rat',level:-1,hp:8,traits:['animal'],strikes:[{name:'Jaws'}]};
const image='src/assets/images/token_giant_rat_123.jpg';
const session={campaign:'starstone',session:{sessionNumber:2,title:'Docks',nodes:{a:{type:'combat',encounter:{title:'Ambush',enemies:[{id:'r1',compendiumId:c.id,name:'Dock Rat',level:0,maxHp:12,portraitUrl:image,weapons:[{name:'Bite'}]},{id:'r2',name:'Custom Ooze',level:1,traits:['ooze'],maxHp:20,portraitUrl:'missing'}]}},b:{type:'narrative',encounter:{enemies:[{id:'ignored'}]}}}}};
test('session filter uses actual placements, overrides, art and custom creatures',()=>{
 const data=buildCatalog([c],[session],[image]);
 assert.equal(data.published.length,1);assert.equal(data.placements.length,2);
 assert.equal(data.published[0].art,image);assert.equal(data.published[0].hp,8);
 assert.equal(data.published[0].placementCount,1);
 const rows=selectRows(data,{session:'starstone:2'});
 assert.deepEqual(rows.map(r=>r.name),['Dock Rat','Custom Ooze']);
 assert.equal(rows[0].hp,12);assert.equal(rows[0].strikes[0].name,'Bite');
 assert.equal(rows[1].art,null);assert.equal(selectRows(data,{session:'any',art:'no'})[0].name,'Custom Ooze');
 assert.equal(selectRows(data,{scope:'published',min:'0'}).length,0);
 assert.equal(selectRows(data,{session:'any',trait:'animal',query:'ambush'}).length,1);
});
test('new inputs replace prior data; ambiguous art is not guessed',()=>{
 const data=buildCatalog([{...c,name:'Other'}],[],[image]);
 assert.equal(data.published[0].art,null);assert.equal(data.placements.length,0);
 const ambiguous=buildCatalog([c],[],[image,'src/assets/images/token_giant_rat_456.jpg']);
 assert.equal(ambiguous.published[0].art,null);
 assert.equal(buildCatalog([c],[],[image]).published[0].art,image);
});

test('root-relative authored portraits resolve to repository artwork',()=>{
 const copy=JSON.parse(JSON.stringify(session));
 copy.session.nodes.a.encounter.enemies[0].portraitUrl='/'+image;
 assert.equal(buildCatalog([c],[copy],[image]).placements[0].art,image);
});
