import type {Combatant} from '../../../types/pf2e';
import type {RuleSource} from '../core/contracts';
import catalog from '../../../data/compendium/runtime-creature-action-rules.json';

const rootId='pathfinder-monster-core:BIZfjoz8DZt75EDn';
export const MONSTER_SCAMPER='creature:kobold-scamper';
export const monsterScamperSource:RuleSource={id:rootId+'/item:dF7ibA1On3Nvjxqk',kind:'creature',name:'Scamper',origin:rootId};
const text="Published rule (manual unless separately automated): Requirements The kobold warrior is adjacent to at least one enemy\n\n\nEffect The kobold warrior Strides up to their Speed plus 5 feet and gains a +2 circumstance bonus to AC against reactions triggered by this movement. They must end this movement in a space that's not adjacent to any enemy.";
const rows=catalog.records.filter(r=>r.id===monsterScamperSource.id&&r.parentId===rootId&&r.name==='Scamper'&&r.actionType==='action');
const rules=[{key:'RollOption',option:'scamper',toggleable:true},{key:'FlatModifier',predicate:['scamper'],selector:'land-speed',value:5},{key:'FlatModifier',predicate:['scamper'],selector:'ac',type:'circumstance',value:2}];
export function ownsMonsterScamper(actor:Combatant):boolean{
 const root=actor.monsterSaveRoot;
 if(actor.side!=='enemy'||!root||root.parentId!==rootId||root.revision!==catalog.revision||root.actorId!==actor.id||!root.placementId||root.placementId!==actor.sourceEnemyId||rows.length!==1||JSON.stringify(rows[0].rules)!==JSON.stringify(rules))return false;
 const a=actor.abilities?.filter(a=>a.name==='Scamper'||a.ruleSlug==='scamper')??[];
 return a.length===1&&a[0].name==='Scamper'&&a[0].actions===1&&a[0].type==='manual'&&a[0].description===text&&a[0].traits?.length===0;
}
