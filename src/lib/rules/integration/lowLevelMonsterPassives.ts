import type {Combatant,MapLightSource} from '../../../types/pf2e';
import catalog from '../../../data/compendium/runtime-creature-action-rules.json';

const prefix='Published rule (manual unless separately automated): ';
const beetle='pathfinder-monster-core:E2XL2egIA3QaSDBM';
const beetleAuraId=beetle+'/item:JjOstNeMHauECGcr';
const precisionSources=[
 {root:'pathfinder-monster-core:BIZfjoz8DZt75EDn',item:'D0BJOT03V2FE7mKT',text:'The kobold warrior deals an extra 1d4 precision damage to off-guard creatures.'},
 {root:'pathfinder-monster-core-2:WzHEogHdIeOWUnfe',item:'i0dd7k6Pr2nbNUtx',text:"A raven's Strikes deal an additional 1d4 precision damage to @UUID[Compendium.pf2e.conditionitems.Item.Off-Guard] creatures."},
] as const;
type Owner=Partial<Pick<Combatant,'id'|'side'|'sourceEnemyId'|'monsterSaveRoot'|'abilities'>>;
function owns(a:Owner,id:string){
 const root=a.monsterSaveRoot;
 return a.side==='enemy'&&root?.parentId===id&&root.revision===catalog.revision&&root.actorId===a.id&&!!root.placementId&&root.placementId===a.sourceEnemyId;
}
export function isLowLevelPrecisionRoot(id:string){return precisionSources.some(s=>s.root===id);}
export function isFlashBeetleRoot(id:string){return id===beetle;}
export function reviewedLowLevelPrecision(a:Owner):boolean{
 const row=precisionSources.find(s=>s.root===a.monsterSaveRoot?.parentId);
 if(!row||!owns(a,row.root))return false;
 const records=catalog.records.filter(r=>r.parentId===row.root&&r.id===row.root+'/item:'+row.item&&r.name==='Sneak Attack'&&r.actionType==='passive');
 const rules=[{category:'precision',diceNumber:1,dieSize:'d4',key:'DamageDice',predicate:['target:condition:off-guard'],selector:'strike-damage'},{key:'RollOption',label:'PF2E.SpecificRule.TOTMToggle.OffGuard',option:'target:condition:off-guard',toggleable:'totm'}];
 if(records.length!==1||JSON.stringify(records[0].rules)!==JSON.stringify(rules))return false;
 const abilities=a.abilities?.filter(v=>v.name==='Sneak Attack'||v.ruleSlug==='sneak-attack')??[];
 return abilities.length===1&&abilities[0].name==='Sneak Attack'&&abilities[0].ruleSlug==='sneak-attack'&&abilities[0].type==='passive'&&abilities[0].actions==='free'&&abilities[0].traits?.length===0&&abilities[0].description===prefix+row.text;
}
/** Pinned Flash Beetle TokenLight JjOstNeMHauECGcr. Passive live
 * emission only; the 24-hour Light Flash expenditure is not yet admitted. */
export function reviewedFlashBeetleGlow(a:Combatant):boolean{
 if(!owns(a,beetle)||a.defeated||a.currentHp<=0)return false;
 const rows=a.abilities?.filter(v=>v.name==='Luminescent Aura'||v.ruleSlug==='luminescent-aura')??[];
 return rows.length===1&&rows[0].name==='Luminescent Aura'&&rows[0].type==='passive'&&rows[0].actions==='free'&&JSON.stringify([...(rows[0].traits??[])].sort())===JSON.stringify(['aura','light'])&&rows[0].description===prefix+"10 feet.\n\nThe flash beetle's bioluminescent organs fill the area with bright light.";
}
export function flashBeetleLights(state:readonly Combatant[]):MapLightSource[]{
 return state.filter(reviewedFlashBeetleGlow).map(a=>({id:'reviewed-flash-beetle:'+a.id,label:'Luminescent Aura',x:a.x,y:a.y,brightRadiusFt:10,dimRadiusFt:10,attachedToCombatantId:a.id}));
}
