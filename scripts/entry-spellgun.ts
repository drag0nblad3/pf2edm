// A spellgun: a one-use item that makes one ranged attack roll and does
// something on a hit. Every sentence is read, or the item stays as text.
import type {Json} from '../src/lib/rules/core/contracts';
import {plain,type SourceDoc} from './compile-entries';

type Hit=Record<string,Json>;
export interface SpellgunFacts {readonly rangeFt:number;readonly damage:Json;readonly night?:string;readonly persistent?:Json;readonly material?:string;readonly criticalSuccess:Hit;readonly success:Hit}
const tidy=(s:string)=>s.replace(/[’‘]/g,"'").replace(/\s+/g,' ').replace(/\s+([,.;])/g,'$1').trim(),n=Number;
const roll='@Damage\\[(\\d+d\\d+)\\[([a-z]+)\\]\\]';
const opening=/^.*? You Activate the spellgun by aiming it at one creature and making your choice of a spell attack roll or a firearm attack roll against the target's AC\. This spellgun has a range increment of (\d+) feet\. (.+)$/;
/** What each kind says after its range, and what its two results do. */
const kinds:readonly {body:RegExp;critical:RegExp;success:RegExp;late?:RegExp;read:(b:RegExpExecArray,c:RegExpExecArray,s:RegExpExecArray,l:RegExpExecArray|null)=>Omit<SpellgunFacts,'rangeFt'>;unplayed?:readonly string[]}[]=[
 {body:new RegExp('^The spellgun blasts a powerful jet of water that deals '+roll+', then disintegrates into sand\\.$'),
  critical:/^The target takes double damage and is knocked back (\d+) feet\.$/,success:/^The target takes full damage and is knocked back (\d+) feet\.$/,
  read:(b,c,s)=>({damage:{formula:b[1],type:b[2]},criticalSuccess:{times:2,pushFt:n(c[1])},success:{times:1,pushFt:n(s[1])}})},
 {body:new RegExp('^The spellgun fires a small ball of sparks and fire, then crumbles to ash\\. The ball explodes in a flash when it hits, dealing '+roll+' damage and @Damage\\[(\\d+d\\d+)\\[persistent,(fire)\\]\\] damage\\.$'),
  critical:/^The target takes double damage, takes double persistent damage, is «Blinded» for 1 round, and is «Dazzled» while the persistent damage lasts\.$/,success:/^The target takes full damage, full persistent damage, and is dazzled while the persistent damage lasts\.$/,
  read:b=>({damage:{formula:b[1],type:b[2]},persistent:{formula:b[3],type:b[4]},criticalSuccess:{times:2,blindedRounds:1,dazzled:'while-burning'},success:{times:1,dazzled:'while-burning'}})},
 {body:/^The spellgun emits a silvery ray of pure moonlight that deals fire damage depending on its type\. The spellgun's damage is treated as (silver) for the purposes of weaknesses, resistances, and the like\.$/,
  critical:/^The target takes double damage and is «Dazzled» until the start of your next turn\. If it has a weakness to silver or a resistance that can be bypassed by silver, it's also «Enfeebled (1)» for 1 minute\.$/,success:/^The target takes full damage and is dazzled until the start of your next turn\.$/,
  late:/^The damage is @Damage\[(\d+d\d+)\[(fire)\]\|options:damage:material:silver\]\{\1 fire damage\} at night, or @Damage\[(\d+d\d+)\[fire\]\|options:damage:material:silver\]\{\3 fire damage\} at other times\.$/,
  read:(b,c,_s,l)=>({damage:{formula:l![3],type:l![2]},night:l![1],material:b[1],criticalSuccess:{times:2,dazzled:'one-round',enfeebledIfWeak:n(c[1])},success:{times:1,dazzled:'one-round'}}),
  unplayed:['Enfeebled on a critical hit against a creature with no weakness to silver, but a resistance that silver bypasses.']},
 {body:/^The spellgun fires a shadowy ray, then dissolves into gray mist\.$/,
  critical:new RegExp('^The target takes '+roll+' and is «Drained (\\d)» and «Doomed (\\d)»\\. If it had fewer than half its maximum Hit Points after taking the void damage, it\'s «Drained (\\d)» instead\\. If the Hit Point loss from being drained drops the creature to 0 Hit Points, it dies\\.$'),
  success:/^As critical success, but for the drained condition, the target is «Drained (\d)», or drained (\d) if it had fewer than half its maximum HP\.$/,
  read:(_b,c,s)=>({damage:{formula:c[1],type:c[2]},criticalSuccess:{times:1,drained:n(c[3]),doomed:n(c[4]),drainedBelowHalf:n(c[5])},success:{times:1,drained:n(s[1]),doomed:n(c[4]),drainedBelowHalf:n(s[2])}}),
  unplayed:['A creature that Drained brings to 0 Hit Points dies at once.']}];
/** The whole item, or nothing. */
export function readSpellgun(d:SourceDoc):{facts:SpellgunFacts;unplayed:readonly string[]}|undefined{
 const {uses,usage,rules,description,traits}=d.system;
 if(d.type!=='consumable'||!traits?.value?.includes('spellgun')||usage?.value!=='held-in-one-hand'||uses?.max!==1||uses.autoDestroy!==true||rules?.length)return;
 const lines=[...String(description?.value??'').replace(/<\/?em>/g,'').matchAll(/<p>([\s\S]*?)<\/p>/g)].map(m=>tidy(m[1].replace(/@UUID\[[^\]]*\.([^.\]]+)\](?:\{([^}]*)\})?/g,(_,link,label)=>'«'+(label??link)+'»').replace(/<strong>(.*?)<\/strong>/g,'$1:').replace(/<[^>]+>/g,'')));
 const [activate,text,critical,success,...rest]=lines;
 if(activate!=='Activate: 2 Strike'||tidy(plain(lines.join(' ')))===''||!critical?.startsWith('Critical Success: ')||!success?.startsWith('Success: '))return;
 const open=opening.exec(text??'');
 if(!open)return;
 for(const k of kinds){
  const b=k.body.exec(open[2]),c=k.critical.exec(critical.slice(18)),s=k.success.exec(success.slice(9)),l=k.late?.exec(rest[0]??'')??null;
  if(b&&c&&s&&(k.late?l&&rest.length===1:!rest.length))return {facts:{rangeFt:n(open[1]),...k.read(b,c,s,l)},unplayed:k.unplayed??[]};
 }
}
