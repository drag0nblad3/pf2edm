import type {Combatant} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import catalog from '../../../data/compendium/runtime-creature-action-rules.json';
import creatures from '../../../data/compendium/creatures.json';

/** Exact reviewed contextual checks, bound to a placed creature rather than
 * its name. Keep passive DCs and ordinary checks outside these scopes. */
type Context='concealed-object'|'trap'|'initiative'|'fortitude-defense'|'escape';
type Row={root:string;id:string;name:string;slug:string|null;text:string;traits:readonly string[];context:Context;type:NumericModifier['type'];value:number;rules:unknown};
const rows:readonly Row[]=[
 {"root":"pathfinder-npc-core:Aktz95gNNzfAiTzk","id":"pathfinder-npc-core:Aktz95gNNzfAiTzk/item:hHccWzh003xSa6dA","name":"+1 Bonus on Perception to Find Concealed Objects","slug":null,"text":"","traits":[],"context":"concealed-object","type":"untyped","value":1,"rules":[{"key":"FlatModifier","predicate":["target:condition:concealed","item:tag:object"],"selector":"perception","value":1}]},
 {"root":"pathfinder-npc-core:nDVrJFeatah7dtvy","id":"pathfinder-npc-core:nDVrJFeatah7dtvy/item:ynDXbpcd9knevm4H","name":"+2 to Seek for Traps","slug":null,"text":"","traits":[],"context":"trap","type":"untyped","value":2,"rules":[{"key":"FlatModifier","predicate":["action:seek","seek-traps"],"selector":"perception","value":2}]},
 {"root":"pathfinder-npc-core:qQzry7keeMVUzfpt","id":"pathfinder-npc-core:qQzry7keeMVUzfpt/item:KRLpKVZ3AZwkE4cj","name":"Perception +10 to Find Traps","slug":"perception-10-to-find-traps","text":"","traits":[],"context":"trap","type":"untyped","value":2,"rules":[{"key":"FlatModifier","label":"To Find Traps","predicate":[{"or":["action:seek","target:trait:trap"]}],"selector":"perception","value":2}]},
 {"root":"pathfinder-npc-core:sSa18Ra6zGc4Mp71","id":"pathfinder-npc-core:sSa18Ra6zGc4Mp71/item:pdXfhk4J4QR9Rhw5","name":"+1 Bonus on Perception to Find Traps","slug":null,"text":"","traits":[],"context":"trap","type":"untyped","value":1,"rules":[{"key":"FlatModifier","predicate":["origin:trait:trap"],"selector":"perception","value":1}]},
 {"root":"pathfinder-npc-core:94fOoBeUT8PgTywH","id":"pathfinder-npc-core:94fOoBeUT8PgTywH/item:OfWomwkyJsv0dnzp","name":"+2 to Perception to Initiative","slug":null,"text":"","traits":[],"context":"initiative","type":"untyped","value":2,"rules":[{"key":"FlatModifier","predicate":["check:type:initiative"],"selector":"perception","value":2}]},
 {"root":"pathfinder-monster-core:tashopA1s2fAbSXA","id":"pathfinder-monster-core:tashopA1s2fAbSXA/item:uLf1dk5gMycZYjBy","name":"+2 to Fortitude Saves vs. Grapple, Reposition, or Shove","slug":"1-status-to-all-saves-vs-magic","text":"","traits":[],"context":"fortitude-defense","type":"untyped","value":2,"rules":[{"key":"FlatModifier","predicate":[{"or":["action:grapple","action:reposition","action:shove"]}],"selector":"fortitude","value":2}]},
 {"root":"pathfinder-monster-core-2:GMhMNMf5HpTojgLv","id":"pathfinder-monster-core-2:GMhMNMf5HpTojgLv/item:RsSI7Qi7LFLS4iBB","name":"Flexible","slug":null,"text":"The vishkanya is adept at dealing with tight situations. They have a +1 circumstance bonus to checks to @UUID[Compendium.pf2e.actionspf2e.Item.Escape].","traits":[],"context":"escape","type":"circumstance","value":1,"rules":[{"key":"FlatModifier","predicate":["action:escape"],"selector":["acrobatics","athletics"],"type":"circumstance","value":1}]}
];
type Source={id:string;abilities:readonly {name:string;slug?:string;action:string;actions:number|null;text:string;traits:readonly string[]}[]};
const source=creatures as unknown as readonly Source[];
const valid=rows.filter(row=>{
 const item=catalog.records.filter(r=>r.id===row.id&&r.parentId===row.root&&r.name===row.name&&r.actionType==='passive');
 const abilities=source.find(c=>c.id===row.root)?.abilities.filter(a=>a.name===row.name&&a.action==='passive'&&a.actions===null&&a.text===row.text&&(a.slug??null)===row.slug&&JSON.stringify(a.traits)===JSON.stringify(row.traits))??[];
 return item.length===1&&abilities.length===1&&JSON.stringify(item[0].rules)===JSON.stringify(row.rules);
});
export const isPublishedContextCheckRoot=(id:string)=>valid.some(r=>r.root===id);
export function monsterContextCheckModifiers(actor:Combatant,context:Context):NumericModifier[]{
 const root=actor.monsterSaveRoot;
 if(actor.side!=='enemy'||!root||root.revision!==catalog.revision||root.actorId!==actor.id||!root.placementId||root.placementId!==actor.sourceEnemyId)return [];
 return valid.filter(row=>row.root===root.parentId&&row.context===context).flatMap(row=>{
  const abilities=actor.abilities?.filter(a=>a.name===row.name)??[];
  const slug=row.slug??row.name.trim().toLowerCase().replace(/[\s_]+/g,'-');
  if(abilities.length!==1||abilities[0].ruleSlug!==slug||abilities[0].type!=='passive'||abilities[0].actions!=='free'||abilities[0].description!=='Published rule (manual unless separately automated): '+(row.text||row.name)||JSON.stringify(abilities[0].traits??[])!==JSON.stringify(row.traits))return [];
  return [{source:row.id+'/rule:0',type:row.type,value:row.value}];
 });
}
