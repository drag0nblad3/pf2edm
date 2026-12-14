import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {publishedSenseSource} from './publishedSenseSource';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {hasCondition,getConditionValue} from '../combat/conditionState';
import {combatActionRestrictions} from './combatConditionProjection';
import dni from '../../../data/compendium/content-dni.json';

const root='pathfinder-monster-core:fRjJkktWp7s8NBN7';
export const BLOOD_NOURISHMENT=root+'/item:PHSSOZNHO0AKJt1q';
const text='The ugothol uses its three-pronged tongue to drink the blood of an adjacent @UUID[Compendium.pf2e.conditionitems.Item.Restrained] or @UUID[Compendium.pf2e.conditionitems.Item.Unconscious] creature. The creature gains @UUID[Compendium.pf2e.conditionitems.Item.Drained]{Drained 1}';
const normalize=(s:string)=>s.replace(/\s+/g,' ').trim();
const prefix='Published rule (manual unless separately automated): ';
const source={id:BLOOD_NOURISHMENT,kind:'creature' as const,name:'Blood Nourishment'};
export const bloodNourishmentDefinition:ActionDefinition={id:BLOOD_NOURISHMENT,source,automation:'automated',traits:{action:[]},
 costs:[{id:BLOOD_NOURISHMENT+':cost',resource:'actions',amount:1}],target:{kind:'creature',min:1,max:1},
 effects:[{id:BLOOD_NOURISHMENT+':drained',type:'primitive.native-condition',scope:'target',
  data:{recipient:'recipient',conditionId:'conditions:4D2KBtexWXa6oUMR',name:'Drained',value:1}}]};
export function bloodNourishmentRequest(id:string,actorId:string,targetId:string):ActionRequest{
 return {id,actorId,actionId:BLOOD_NOURISHMENT,targetIds:[targetId]};
}
/** Exact published occurrence, independently identified by its encounter
 * placement. The paid action uses the existing condition/vitality primitive;
 * no Strike, saving throw, healing or additional damage is invented. */
export function bloodNourishmentEligible(state:readonly Combatant[],actorId:string,targetId:string,g?:StrikeGeometry):boolean{
 if(!g||g.turnOwnerId!==actorId||actorId===targetId||new Set(state.map(c=>c.id)).size!==state.length)return false;
 const a=state.find(c=>c.id===actorId),t=state.find(c=>c.id===targetId);
 if(!a||!t||a.side!=='enemy'||a.defeated||a.currentHp<=0||t.defeated||t.mergedFamiliar||
  a.mountedOnId||a.mountedRiderId||t.mountedOnId||t.mountedRiderId||
  ['Confused','Fleeing','Controlled'].some(n=>a.conditions.some(c=>c.name===n))||
  combatActionRestrictions(a,{id:BLOOD_NOURISHMENT,traits:[]}).length||
  !(hasCondition(t,'Restrained')||hasCondition(t,'Unconscious'))||
  checkCreatureLine(a,t,g.tileMap,5,true).blocked||
  getTargetVisibilityState(a,t,g.encounter,g.tileMap,g.lightSources,g.darknessZones).state!=='observed')return false;
 const placed=g.encounter.enemies.filter(e=>e.id===a.sourceEnemyId);
 if(placed.length!==1||placed[0].compendiumId!==root||a.id!=='comb-en-'+placed[0].id+'-'+g.encounter.enemies.indexOf(placed[0]))return false;
 if(dni.archiveRevision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'||dni.entries.some(e=>e.status==='DNI'&&(e.id===root||e.id===BLOOD_NOURISHMENT||e.id===root+'#PHSSOZNHO0AKJt1q')))return false;
 const rows=publishedSenseSource(root)?.abilities?.filter(b=>b.name==='Blood Nourishment')??[];
 const owned=a.abilities?.filter(b=>b.name==='Blood Nourishment')??[];
 const authored=placed[0].abilities.filter(b=>b.name==='Blood Nourishment');
 return rows.length===1&&rows[0].action==='action'&&rows[0].actions===1&&rows[0].traits.length===0&&normalize(rows[0].text)===text&&
  owned.length===1&&authored.length===1&&[owned[0],authored[0]].every(b=>b.type==='manual'&&b.actions===1&&b.traits?.length===0&&normalize(b.description)===prefix+text);
}
/** AI only chooses a conscious held foe who would actually acquire Drained;
 * it does not spend turns repeatedly feeding or preferentially attack dying PCs. */
export function chooseBloodNourishment(a:Combatant,state:readonly Combatant[],g?:StrikeGeometry):string|undefined{
 if(a.actionsRemaining<1)return;
 return state.find(t=>t.side==='pc'&&t.currentHp>0&&!hasCondition(t,'Unconscious')&&getConditionValue(t,'Drained')<1&&bloodNourishmentEligible(state,a.id,t.id,g))?.id;
}
