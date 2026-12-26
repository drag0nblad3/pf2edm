import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/combatEngine';
import {searchCreatures,instantiateCreature} from '../src/lib/bestiary';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {dispatchCombatAction,initialCombatantSnapshot,moveRequest,previewBasicAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {weaponInfusions} from '../src/lib/rules/integration/nativePrimitiveWeaponRuneUpgrade';
import {openGift} from '../src/lib/rules/integration/sustainedGifts';
import {settleTurnBoundary} from '../src/lib/rules/integration/turnBoundary';
import {getEffectiveAttackBonus} from '../src/lib/rules/combat/statistics';
import {planCastExecution,previewCastExecution} from '../src/lib/rules/integration/spellCastResources';
import {tacticalActionDescriptions} from '../src/components/tacticalActionDescriptions';
import {picksRecipientWeapon} from '../src/lib/compendium/primitiveSpellDisplay';
import type {CombatEncounterData,Combatant,GridTile} from '../src/types/pf2e';

// Domain spells of champions and clerics, cast from a builder sheet and followed through play.
const wolf=searchCreatures({query:'wolf'}).find(c=>c.name.toLowerCase()==='wolf')!;
const encounter:CombatEncounterData={id:'domain-spells',title:'Domains',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:14,gridHeight:14,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',
 enemies:[instantiateCreature({compendiumId:wolf.id,id:'wolf-1',spawnX:2,spawnY:1})]};
const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Champion',4),attachCompanion:false});
const actors=initializeCombatants([sheet],encounter,[]);
const champion:Combatant={...actors.find(a=>a.side==='pc')!,heroPoints:0,actionsRemaining:3,x:1,y:1,speedFt:20,focusPointsCurrent:1,focusPointsMax:1};
const foe:Combatant={...actors.find(a=>a.side==='enemy')!,currentHp:200,maxHp:200,ac:10};
const knows=(name:string,extra:Partial<Combatant>={}):Combatant=>({...champion,focusSpells:[resolveSpellEntry(name,2,'focus',4,true)],...extra});
const sword=champion.weapons.find(w=>!w.traits.some(t=>t.toLowerCase()==='unarmed'))!;
const who=(state:readonly Combatant[],id:string)=>state.find(c=>c.id===id)!;
const board=(tiles:GridTile[]=[])=>{const tileMap=new Map(tiles.map(t=>[t.x+','+t.y,t])),strike={encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:champion.id,nowSeconds:36000};return {encounter,tileMap,strike,movementConsequences:{turnOwnerId:champion.id,round:1}} as never as Parameters<typeof previewBasicAction>[2]&{strike:Parameters<typeof executeCompiledEffectSpell>[3]};};
type Board=ReturnType<typeof board>;
function cast(state:Combatant[],target=champion.id,programChoice?:string,g:Board=board()):Combatant[]|undefined{
 const option=buildCastOptions(state[0]).find(o=>o.spell.isFocus)!;
 const request=compiledEffectSpellRequest('cast',{actorId:champion.id,optionKey:option.key,rank:option.spell.rank,actionCost:1,...(programChoice?{programChoice}:{})},target);
 const done=executeCompiledEffectSpell(initialCombatantSnapshot(state),request,0,g.strike,{next:()=>.95});
 if(done.status!=='completed'){if(process.env.WHY)console.log(JSON.stringify({...done,snapshot:0}).slice(0,500));return;}
 return done.snapshot.state as Combatant[];
}
function play(state:Combatant[],request:Parameters<typeof previewBasicAction>[1],g:Board=board(),roll=.6){
 const start=initialCombatantSnapshot(state),preview=previewBasicAction(start,request,g);
 if(preview.route!=='resolver'||!preview.result.allowed){if(process.env.WHY)console.log(JSON.stringify(preview).slice(0,500));return;}
 return dispatchCombatAction(start,request,0,g,{next:()=>roll}).snapshot.state as Combatant[];
}
const strike=(state:Combatant[],weaponId=sword.id)=>play(state,strikeRequest('hit',champion.id,foe.id,weaponId))!;
const lost=(state:readonly Combatant[])=>200-who(state,foe.id).currentHp;
const bonus=(actor:Combatant,weaponId=sword.id)=>getEffectiveAttackBonus(actor,actor.weapons.find(w=>w.id===weaponId)!,foe).bonus;
const endTurn=(state:Combatant[])=>settleTurnBoundary(state,champion.id,1,new Set([champion.id]),{sizeGeometry:{encounter,tileMap:new Map()}}).state as Combatant[];

{ // Weapon Surge: +1 to hit and an extra die for the next Strike with the chosen weapon.
 const surge=knows('Weapon Surge'),state=[surge,foe],unarmed=surge.weapons.find(w=>w.traits.some(t=>t.toLowerCase()==='unarmed'));
 assert.ok(picksRecipientWeapon(surge.focusSpells![0]));
 assert.equal(cast(state),undefined,'the player names the weapon');
 const unnamed={actorId:surge.id,optionKey:buildCastOptions(surge).find(o=>o.spell.isFocus)!.key,rank:surge.focusSpells![0].rank,actionCost:1 as const};
 assert.ok(!planCastExecution(surge,unnamed).ok&&previewCastExecution(surge,unnamed).ok,'the board can confirm first and ask for the weapon then');
 if(unarmed)assert.equal(cast(state,champion.id,unarmed.id),undefined,'an unarmed attack is not a weapon');
 const ready=cast(state,champion.id,sword.id)!,me=who(ready,champion.id);
 assert.equal(me.actionsRemaining,2);assert.equal(me.focusPointsCurrent,0);
 assert.equal(weaponInfusions(me,sword.id)[0].damageType,'spirit');
 assert.equal(bonus(me)-bonus(surge),1);
 const plain=lost(strike([{...surge,actionsRemaining:2},foe])),hit=strike(ready);
 assert.ok(lost(hit)>plain,'more damage');
 assert.equal(weaponInfusions(who(hit,champion.id),sword.id).length,0,'spent by one Strike');
 assert.equal(bonus(who(hit,champion.id)),bonus({...surge,attacksThisTurn:1}));
 // Holy wielders strike holy.
 const weak=(traits:string[])=>{const s=cast([{...surge,traits},{...foe,weaknesses:[{type:'holy',value:5}]}],champion.id,sword.id)!;return lost(strike(s));};
 assert.equal(weak(['holy'])-weak([]),5,'sanctified');
}
{ // Serrate: 1d4 more slashing on every Strike of the ally's weapon, Strike after Strike.
 const cutter=knows('Serrate'),ready=cast([cutter,foe],champion.id,sword.id);
 assert.ok(ready);const me=who(ready!,champion.id),first=strike(ready!);
 assert.equal(weaponInfusions(me,sword.id).length,1);
 assert.equal(weaponInfusions(who(first,champion.id),sword.id).length,1,'it lasts');
 assert.ok(lost(first)>lost(strike([{...cutter,actionsRemaining:2},foe])));
}
const rough=(terrain:GridTile['terrain']):GridTile[]=>[2,3,4,5,6,7,8].flatMap(y=>[0,1,2].map(x=>({x,y,terrain,elevationFt:0} as GridTile)));
{ // Agile Feet: a free move now, then 5 more feet and sure footing until the turn ends.
 const far=[knows('Agile Feet'),{...foe,x:12,y:12}],hard=board(rough('difficult')),state=cast(far,champion.id,undefined,hard)!,me=who(state,champion.id);
 assert.deepEqual([me.actionsRemaining,openGift(me)?.name],[2,'Agile Feet']);
 const shown=(a:Combatant)=>tacticalActionDescriptions(a).movementActions[0].shortDesc;
 assert.deepEqual([shown(far[0]),shown(me)],['20 ft','25 ft'],'the Move tab shows the Speed the Stride has');
 const go=(s:Combatant[],mode:'stride'|'step',y:number,g=hard)=>play(s,moveRequest('move',champion.id,mode,1,y),g);
 assert.equal(go(far,'stride',4,hard),undefined,'20 feet go two squares and no more');
 const moved=go(state,'stride',6)!;
 assert.equal(who(moved,champion.id).actionsRemaining,2,'the first move is free');
 assert.equal(go(state,'stride',7),undefined,'25 feet');
 assert.equal(who(go(moved,'stride',8)!,champion.id).actionsRemaining,1,'the next one costs its action and is still sure-footed');
 assert.equal(go(cast(far,champion.id,undefined,board(rough('greater_difficult')))!,'stride',5,board(rough('greater_difficult'))),undefined,'greater difficult terrain still slows it');
 assert.ok(go(state,'step',2),'a Step into difficult ground');
 assert.equal(who(endTurn(state),champion.id).conditions.some(c=>c.name==='Quick Footed'||c.name==='Sustained Gift'),false,'over with the turn');
}
{ // Unimpeded Stride: magical holds of its rank end, then one Stride nothing slows.
 const held=(rank:number,name:'Grabbed'|'Immobilized'='Immobilized'):Combatant['conditions']=>[{name,sourceId:foe.id,applicationId:'web',escapeBound:true,spellDC:18,durationRounds:10,counteractTarget:{kind:'spell',rank,dc:18}}];
 const free=(conditions:Combatant['conditions'],extra:Partial<Combatant>={})=>cast([knows('Unimpeded Stride',{conditions}),{...foe,x:12,y:12,...extra}],champion.id,undefined,board(rough('difficult')))!;
 const holds=(s:Combatant[])=>who(s,champion.id).conditions.filter(c=>['Grabbed','Immobilized'].includes(c.name)).length;
 assert.equal(holds(free(held(2))),0);assert.equal(holds(free(held(3))),1,'a higher rank holds');
 assert.equal(holds(free([{name:'Grabbed',sourceId:foe.id}])),1,'a plain grab is not magic');
 assert.equal(holds(free([{name:'Grabbed',sourceId:foe.id,effectTraits:['magical']}],{level:4})),0);
 const state=free(held(2)),go=(s:Combatant[],y:number)=>play(s,moveRequest('move',champion.id,'stride',1,y),board(rough('difficult')));
 const moved=go(state,5)!;assert.ok(moved,'20 feet of difficult terrain');
 assert.equal(who(moved,champion.id).actionsRemaining,2);
 assert.equal(who(moved,champion.id).conditions.some(c=>c.name==='Sustained Gift'),false);
 assert.equal(go(moved.map(c=>c.id===champion.id?{...c,x:1,y:1}:c),5),undefined,'only that Stride');
 const cold=state.map(c=>c.id===champion.id?{...c,conditions:[...c.conditions,{name:'Chilling Spray' as const,value:10}]}:c);
 assert.ok(go(cold,5),'the cold does not slow it');
}
console.log('domain spells passed');
