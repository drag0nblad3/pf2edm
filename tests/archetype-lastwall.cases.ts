import assert from 'node:assert/strict';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {archetypeVoidResistance,archetypeCheckModifiers} from '../src/lib/rules/imports/archetypeGrants';
import {strikeLethality} from '../src/lib/rules/combat/statistics';
import {hasActionGrant} from '../src/lib/rules/imports/actionGrants';
import {projectPacketDefenses} from '../src/lib/damagePackets';

export function runLastwallArchetypeCases(){
 const root=classifyImportedFeat('Lastwall Sentry Dedication','Archetype',2);
 const nonlethal=classifyImportedFeat('Nonlethal Takedown','Archetype',4);
 const necro=classifyImportedFeat('Necromantic Resistance','Archetype',4);
 const slayer=classifyImportedFeat('Undead Slayer Dedication','Archetype',2);
 const other=classifyImportedFeat('Necromantic Resistance (Undead Slayer)','Archetype',4);
 const a={id:'lastwall',level:4,side:'pc' as const,feats:[root,nonlethal,necro],hasReactiveStrike:false,hasShieldBlock:false,hasNimbleDodge:false,conditions:[],resistances:[],weaknesses:[],immunities:[]};
 assert.ok(hasActionGrant(a,'reaction:reactive-shield'));
 assert.equal(strikeLethality({traits:[]},true,a).penalty,0);
 assert.equal(strikeLethality({traits:['nonlethal']},false,a).penalty,-2);
 assert.equal(strikeLethality({traits:[]},true,{...a,feats:[nonlethal]}).penalty,-2);
 const familiar=classifyImportedFeat('Familiar Foe','Skill',4);
 const skillOwner={...a,feats:[root,{...familiar,category:'Skill' as const,publishedFeatSourceId:'feats:0UzxiSrTfVs0jvBa',sourceLink:undefined}]};
 assert.equal(archetypeCheckModifiers(skillOwner,'recall-knowledge',{target:['undead']})[0]?.value,1);
 assert.deepEqual(archetypeCheckModifiers(skillOwner,'recall-knowledge',{target:['beast']}),[]);
 assert.deepEqual(archetypeCheckModifiers({...skillOwner,feats:skillOwner.feats.slice(1)},'recall-knowledge',{target:['undead']}),[]);
 assert.equal(archetypeVoidResistance(a),2);
 assert.equal(archetypeVoidResistance({...a,level:9}),4);
 assert.equal(archetypeVoidResistance({...a,feats:[necro]}),0);
 assert.equal(archetypeVoidResistance({...a,feats:[slayer,other]}),2);
 assert.equal(archetypeVoidResistance({...a,feats:[root,other]}),0);
 assert.equal(archetypeCheckModifiers(a,'effect-save',{effect:['necromancy']})[0]?.value,1);
 assert.deepEqual(archetypeCheckModifiers(a,'effect-save',{effect:['void']}),[]);
 assert.equal(projectPacketDefenses({...a,resistances:[{type:'void',value:5}]}).resistances.find(r=>r.type==='void')?.value,5);
 assert.equal(projectPacketDefenses(a).resistances.find(r=>r.type==='void')?.value,2);
}
