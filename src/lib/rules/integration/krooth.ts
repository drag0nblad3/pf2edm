import type {Combatant,ConditionInstance} from '../../../types/pf2e';
export const kroothRoot='pathfinder-monster-core:f15mNNhOT3aq66VQ';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const prefix='Published rule (manual unless separately automated): ';
const frenzySource='creature:krooth-pain-frenzy';
type Owner=Pick<Combatant,'conditions'>&Partial<Pick<Combatant,'id'|'side'|'sourceEnemyId'|'monsterSaveRoot'|'abilities'|'defeated'|'currentHp'>>;
function owned(a:Owner){const r=a.monsterSaveRoot;return a.side==='enemy'&&r?.parentId===kroothRoot&&r.revision===revision&&r.actorId===a.id&&r.placementId===a.sourceEnemyId&&!!r.placementId;}
export function reviewedKroothFrenzy(a:Owner):boolean{
 return owned(a)&&a.abilities?.filter(v=>v.name==='Pain Frenzy').length===1&&a.abilities.some(v=>v.name==='Pain Frenzy'&&v.type==='passive'&&v.actions==='free'&&v.traits?.length===0&&v.description===prefix+"Whenever the krooth is damaged by a critical hit, it gains a +2 status bonus to attack and damage rolls until the end of its next turn. It can't use reactions while this frenzy lasts.\n\n@UUID[Compendium.pf2e.bestiary-effects.Item.Effect: Pain Frenzy]");
}
export function painFrenzyActive(a:Owner):boolean{
 if(!reviewedKroothFrenzy(a)||a.defeated)return false;
 const rows=a.conditions.filter(c=>c.name==='Krooth Pain Frenzy');
 return rows.length===1&&rows[0].sourceId===frenzySource&&rows[0].value===2&&[1,2].includes(rows[0].durationRounds??0)&&rows[0].expiresAt==='end'&&rows[0].expiresOnId===a.id;
}
/** Positive damage from an explicit critical hit, not a critical-failure save. */
export function triggerPainFrenzy(a:Combatant,turnOwnerId:string|undefined):Combatant{
 if(!reviewedKroothFrenzy(a)||a.defeated||a.currentHp<=0)return a;
 const condition:ConditionInstance={name:'Krooth Pain Frenzy',value:2,sourceId:frenzySource,durationRounds:turnOwnerId===a.id?2:1,expiresOnId:a.id,expiresAt:'end'};
 return {...a,conditions:[...a.conditions.filter(c=>c.name!=='Krooth Pain Frenzy'),condition]};
}
