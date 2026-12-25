import assert from 'node:assert/strict';
import type {Combatant,ConditionInstance} from '../src/types/pf2e';
import {ordinaryAthleticsRequest} from '../src/lib/rules/integration/ordinaryAthleticsActions';
import {dispatchCombatAction,initialCombatantSnapshot,previewBasicAction,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {l4ClassFeatRequest,l4ActionModes} from '../src/lib/rules/integration/l4ClassFeatActions';
import {pendingCombatPrompt,combatPromptDecision} from '../src/lib/rules/integration/combatPrompt';
import {CREATURE_COMFORTS,openConditionResponses} from '../src/lib/rules/integration/conditionResponses';
import {settleCombatConditionGrants} from '../src/lib/rules/integration/combatConditionGrants';
import {applyQuickTempered,initiativeActionEntry,initiativeActionsFor} from '../src/lib/rules/integration/initiativeFreeActions';
import {GHOST_WRANGLER_SOURCE} from '../src/lib/rules/combat/classFeatPassives';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {settleTurnBoundary} from '../src/lib/rules/integration/turnBoundary';
import {RAGE,WOUNDED_RAGE,rageOptions} from '../src/lib/rules/integration/rage';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import type {ActionRequest} from '../src/lib/rules/core/contracts';
import {enemy,geometry,hero,sword as agileSword} from './rules-atomic-strike.core-reactions-checkpoints.cases';

const sword={...agileSword,traits:[]};
// Rage and the level 4 barbarian feats around it, played to the end.
const feat=(name:string)=>classifyImportedFeat(name,'Class',4);
const barbarian=(playerSubclass:string,feats:string[]=[],extra:Partial<Combatant>={})=>({...hero,className:'Barbarian',level:4,conMod:3,currentHp:60,maxHp:60,tempHp:0,heavyArmor:false,playerSubclass,weapons:[sword],heldWeaponHands:{sword:1},
 feats:[{...feat('Rage'),category:'Feature',level:1,combatActionKey:'rage'},...feats.map(feat)],...extra}) as Combatant;
const foe={...enemy,ac:26,maxHp:200,currentHp:200,saves:{fortitude:8,reflex:8,will:8}} as Combatant;
const strike={...geometry.strike,defensiveWindows:true,outcomeWindows:true},g={...geometry,strike};
const allowed=(state:Combatant[],request:ActionRequest,where=g)=>{const p=previewBasicAction(initialCombatantSnapshot(state),request,where);return p.route==='resolver'&&p.result.allowed;};
const go=(state:Combatant[],request:ActionRequest,roll=.5,where=g)=>{
 assert.ok(allowed(state,request,where),request.id+' '+JSON.stringify(previewBasicAction(initialCombatantSnapshot(state),request,where)).slice(0,500));
 return dispatchCombatAction(initialCombatantSnapshot(state),request,0,where,{next:()=>roll});
};
const who=(state:readonly Combatant[],id='hero')=>state.find(c=>c.id===id)!;
const rage=(mode:string)=>l4ClassFeatRequest('rage:'+mode,'hero',RAGE,[],{mode});
const raging=(subclass:string,mode:string,extra:Partial<Combatant>={},feats:string[]=[])=>who(go([barbarian(subclass,feats,extra),foe],rage(mode)).snapshot.state);
const has=(c:Combatant,name:string)=>c.conditions.some(k=>k.name===name);
const damage=(actor:Combatant)=>{const s=go([{...actor,heroPoints:0},foe],strikeRequest('hit','hero',foe.id,sword.id)).snapshot;return s.receipts.at(-1)!.changes.find(c=>c.type==='strike.damage')!.data.packets as {type:string;amount:number}[];};
const total=(p:{amount:number}[])=>p.reduce((n,x)=>n+x.amount,0);

// The action pays 1, grants level + Constitution temporary HP, and offers the instinct's choices.
{
 const calm=barbarian('Fury Instinct'),angry=raging('Fury Instinct','normal');
 assert.deepEqual([angry.actionsRemaining,angry.tempHp,has(angry,'Raging'),angry.rageDamageMode],[calm.actionsRemaining-1,7,true,'normal']);
 assert.equal(total(damage(angry))-total(damage(calm)),3);
 assert.ok(!allowed([angry,foe],rage('normal')),'already raging');
 assert.ok(!allowed([barbarian('Fury Instinct',[],{conditions:[{name:'Fatigued'}]}),foe],rage('normal')));
 assert.ok(!allowed([calm,foe],rage('spirit')),'a fury has no spirit rage');
 assert.equal(raging('Fury Instinct','normal',{rageTempCooldown:5}).tempHp,0);
 const keys=(c:Combatant)=>l4ActionModes([c,foe],'hero',RAGE,undefined,strike).map(m=>m.key);
 assert.deepEqual(keys(barbarian('Spirit Instinct')),['normal','spirit']);
 assert.deepEqual(keys(barbarian('Spirit Instinct',['Second Wind'],{rageTempCooldown:5})),['normal','normal+second-wind','spirit','spirit+second-wind']);
 const wind=raging('Fury Instinct','normal+second-wind',{rageTempCooldown:5},['Second Wind']);
 assert.deepEqual([wind.tempHp,wind.rageSecondWind],[7,true]);
}
// Wooden Rage: +6 instead of +2, and 10 feet less land Speed while it lasts.
{
 const calm=barbarian('Ligneous Instinct'),bark=raging('Ligneous Instinct','wooden'),plain=raging('Ligneous Instinct','normal');
 assert.equal(total(damage(bark))-total(damage(calm)),6);
 assert.equal(total(damage(plain))-total(damage(calm)),2);
 const speed=(c:Combatant)=>movementAllowanceFt(c,[c],'stride');
 assert.equal(speed(calm)-speed(bark),10);
 assert.equal(speed({...bark,conditions:[]}),speed(calm));
}
// Rotting Rage: poison damage, and 1 damage to yourself as each of your turns ends.
{
 const rot=raging('Decay Instinct','rotting'),packets=damage(rot);
 assert.ok(packets.some(p=>p.type==='poison'&&p.amount===6),JSON.stringify(packets));
 const end=(c:Combatant)=>who(settleTurnBoundary([c,foe],'hero',1,new Set(['hero']),{sizeGeometry:geometry,encounterId:geometry.encounter.id}).state);
 const lost=(c:Combatant)=>c.currentHp+c.tempHp-end(c).currentHp-end(c).tempHp;
 assert.equal(lost({...rot,resistances:[{type:'all',value:5}]} as Combatant),1,'nothing reduces it');
 assert.equal(lost({...rot,level:7}),5);
 assert.equal(lost(raging('Decay Instinct','normal')),0);
}
// Quick-Tempered: chosen before the fight, applied as it starts, not in heavy armor.
{
 const pc={id:'x',name:'Rok',className:'Barbarian',level:1,subclass:'Spirit Instinct',feats:[]};
 const [offer]=initiativeActionsFor([pc]);
 assert.deepEqual([offer.profile.key,offer.profile.options!(pc).map(o=>o.id)],['quick-tempered',['normal','spirit']]);
 const entry=initiativeActionEntry('quick-tempered','x')+'@spirit',logs:{actorName:string;summary:string;detail:string}[]=[];
 const start=(extra:Partial<Combatant>={},entries=[entry])=>applyQuickTempered([barbarian('Spirit Instinct',[],{id:'comb-pc-x',...extra})],[pc],entries,logs)[0];
 assert.deepEqual([has(start(),'Raging'),start().rageDamageMode,start().actionsRemaining],[true,'spirit',barbarian('').actionsRemaining]);
 assert.ok(!has(start({heavyArmor:true}),'Raging'));
 assert.match(logs.at(-1)!.detail,/Not used/);
 assert.ok(!has(start({},[]),'Raging'),'only when the player chose it');
}
// Wounded Rage: a Strike that hurts offers the reaction, one choice for each rage.
{
 const victim=(extra:Partial<Combatant>={})=>barbarian('Spirit Instinct',['Wounded Rage'],{ac:12,shieldHeld:false,...extra});
 const claw={...sword,id:'claw',name:'Claw'},attacker={...foe,weapons:[claw],actionsRemaining:3,reactionAvailable:true} as Combatant;
 const turn={...g,strike:{...strike,turnOwnerId:attacker.id}};
 const hit=(v:Combatant,roll=.6)=>go([v,attacker],strikeRequest('bite',attacker.id,'hero','claw'),roll,turn);
 const paused=hit(victim()),prompt=pendingCombatPrompt(paused.snapshot)!;
 const offered=prompt.choices.filter(c=>c.actionId===WOUNDED_RAGE);
 assert.equal(offered.length,2,JSON.stringify(prompt));
 const answer=(pick?:string)=>resumeCombatAction(paused.snapshot,combatPromptDecision(prompt,pick??null),paused.snapshot.revision,turn,{next:()=>.6});
 const done=answer(offered[1].id).snapshot,angry=who(done.state);
 assert.equal(done.receipts.at(-1)!.status,'completed');
 assert.deepEqual([has(angry,'Raging'),angry.rageDamageMode,angry.reactionAvailable,angry.tempHp,angry.currentHp<60],[true,'spirit',false,7,true]);
 const calm=who(answer().snapshot.state);
 assert.deepEqual([has(calm,'Raging'),calm.reactionAvailable],[false,true]);
 for(const none of [{reactionAvailable:false},{conditions:[{name:'Raging'}] as ConditionInstance[]},{conditions:[{name:'Fatigued'}] as ConditionInstance[]}])assert.equal(pendingCombatPrompt(hit(victim(none)).snapshot),null);
 assert.equal(pendingCombatPrompt(hit(victim(),.01).snapshot),null,'a miss hurts nobody');
}
// Creature Comforts: frightened while raging as an animal, answered yes or no.
{
 const bear=barbarian('Animal Instinct (Bear)',['Creature Comforts'],{conditions:[{name:'Raging'}]});
 const scare=(c:Combatant,value=2)=>settleCombatConditionGrants([c,foe],'hero',[{name:'Frightened',value}]);
 const scared=scare(bear),[open]=openConditionResponses(scared);
 assert.deepEqual([open?.actionId,open?.actorId],[CREATURE_COMFORTS,'hero']);
 const where={...g,strike:{...strike,turnOwnerId:foe.id}};
 const reply=(mode:string)=>go(scared,l4ClassFeatRequest('calm:'+mode,'hero',CREATURE_COMFORTS,[],{mode}),.5,where).snapshot.state;
 const used=reply('use'),kept=reply('skip'),fear=(s:readonly Combatant[])=>who(s).conditions.find(c=>c.name==='Frightened')?.value;
 assert.deepEqual([fear(used),who(used).reactionAvailable,openConditionResponses(used).length],[1,false,0]);
 assert.deepEqual([fear(kept),who(kept).reactionAvailable,openConditionResponses(kept).length],[2,true,0]);
 assert.equal(openConditionResponses(scare({...bear,conditions:[]})).length,0,'needs a morph or polymorph effect');
 assert.equal(openConditionResponses(scare({...bear,reactionAvailable:false})).length,0);
 assert.equal(openConditionResponses(scare({...bear,feats:[]})).length,0);
 assert.ok(!allowed([bear,foe],l4ClassFeatRequest('early','hero',CREATURE_COMFORTS,[],{mode:'use'}),where));
}
// Ghost Wrangler: fists and Strength checks reach a ghost until your next turn.
{
 const spirit=barbarian('Spirit Instinct',['Ghost Wrangler'],{freeHands:1,shieldHeld:false,skills:{athletics:12},skillRanks:{athletics:2}} as Partial<Combatant>),angry={...spirit,conditions:[{name:'Raging'}] as ConditionInstance[]};
 const ghost={...foe,traits:['Incorporeal','Undead']} as Combatant,ask=l4ClassFeatRequest('wrangle','hero',GHOST_WRANGLER_SOURCE);
 assert.ok(!allowed([spirit,ghost],ask),'only while raging');
 const ready=who(go([angry,ghost],ask).snapshot.state),trip=ordinaryAthleticsRequest('trip','hero',ghost.id,'trip');
 assert.equal(ready.actionsRemaining,angry.actionsRemaining-1);
 assert.ok(!allowed([angry,ghost],trip));
 assert.ok(allowed([ready,ghost],trip));
 assert.ok(allowed([angry,foe],trip));
}
assert.ok(rageOptions(barbarian('Dragon Instinct (Cinder)')).length>1);
console.log('Barbarian rage and level 4 feats: played to the end');
