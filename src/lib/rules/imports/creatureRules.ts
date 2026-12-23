import type {Combatant} from '../../../types/pf2e';
import catalog from '../../../data/compendium/runtime-creature-action-rules.json';
import creatures from '../../../data/compendium/creatures.json';
import {embeddedEntries} from './compiledEntries';
import {creatureRevision,publishedRoot,PUBLISHED_PREFIX} from './creatureRevision';

/** The Rule Elements of a published creature's passive abilities, for the same
 * reader that plays the rules of a character's feats (ownedCheckRules.ts). */
type Published={readonly name:string;readonly action:string;readonly text:string;readonly slug?:string};
export interface CreatureRecord {
 id:string;name:string;file:string;publication:{license:string;remaster:boolean};system:{rules:Record<string,unknown>[]};
}
interface Ability {readonly record:CreatureRecord;readonly text:string}
export type CreatureOwner=Partial<Pick<Combatant,'id'|'side'|'sourceEnemyId'|'monsterSaveRoot'|'abilities'>>;

const texts=new Map((creatures as unknown as readonly {id:string;abilities:readonly Published[]}[]).map(c=>[c.id,c.abilities]));
const byRoot=new Map<string,Ability[]>();
if(catalog.revision===creatureRevision)for(const row of catalog.records){
 if(row.actionType!=='passive')continue;
 // An ability its compiled entry plays has its own live owner.
 if(embeddedEntries.get(row.parentId)?.some(e=>e.sourceId===row.id&&e.rules.some(r=>r.id.startsWith(row.id+'/constant:'))))continue;
 const found=texts.get(row.parentId)?.filter(a=>a.name===row.name&&a.action==='passive')??[];
 if(found.length!==1)continue;
 const record:CreatureRecord={id:row.id,name:row.name,file:row.file,publication:row.publication,system:{rules:row.rules as Record<string,unknown>[]}};
 const list=byRoot.get(row.parentId);
 if(list)list.push({record,text:PUBLISHED_PREFIX+(found[0].text||found[0].name)});
 else byRoot.set(row.parentId,[{record,text:PUBLISHED_PREFIX+(found[0].text||found[0].name)}]);
}
const none:readonly CreatureRecord[]=[];
const memo=new WeakMap<object,{root:string;records:readonly CreatureRecord[]}>();
/** Passive abilities this placed creature still has exactly as published. One
 * that was removed, renamed, rewritten or doubled gives nothing. */
export function creatureRuleRecords(actor:CreatureOwner):readonly CreatureRecord[]{
 const root=publishedRoot(actor),abilities=root===undefined?undefined:byRoot.get(root);
 if(!root||!abilities||!actor.abilities)return none;
 const hit=memo.get(actor.abilities);
 if(hit?.root===root)return hit.records;
 const records=abilities.filter(a=>{
  const own=actor.abilities!.filter(x=>x.name===a.record.name);
  return own.length===1&&own[0].type==='passive'&&own[0].actions==='free'&&own[0].description===a.text;
 }).map(a=>a.record);
 memo.set(actor.abilities,{root,records});
 return records;
}
