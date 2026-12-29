// A spell cast as a reaction to damage, which gives its target resistance to
// it. The printed text settles every number, and Foundry's linked effect must
// agree with it at every rank.
import {resolveFoundryFormula} from '../src/lib/rules/core/foundryFormula';
import type {LinkedSource} from './entry-linked-effect';
import type {ReactionSpellData} from '../src/lib/compendium/reactionSpells';

const list=(s:string)=>s.split(/,? or |, /).map(t=>t.trim());
/** What sets the spell off, as the Trigger line prints it. */
function triggerOf(line:string):Pick<ReactionSpellData,'strike'|'damageTypes'|'target'|'attackOrSpell'>|undefined{
 if(line==='A creature within range is hit with a Strike that deals physical damage.')return {strike:true,damageTypes:['physical'],target:'creature'};
 if(line==='An attack or effect would deal damage to you.')return {target:'self'};
 if(line==='An effect would deal damage to an ally within range.')return {target:'ally'};
 if(line==='You take damage from an attack or spell.')return {attackOrSpell:true,target:'self'};
 const ally=/^An effect would deal ([a-z]+) damage to either you or an ally within range\.$/.exec(line),own=/^An effect would deal ([a-z, ]+) damage to you\.?$/.exec(line);
 return ally?{damageTypes:[ally[1]],target:'creature'}:own?{damageTypes:list(own[1]),target:'self'}:undefined;
}
interface Gain {readonly base:number;readonly types:readonly string[];readonly facts:Partial<ReactionSpellData>}
/** The resistance the main text gives, with the words it was read from. */
function gainOf(text:string,range:number):Gain&{readonly rest:string}|undefined{
 const read=(at:RegExp,gain:(m:RegExpExecArray)=>Gain)=>{const m=at.exec(text);return m?{...gain(m),rest:text.replace(m[0],' ')}:undefined;};
 return read(/It gains resistance (\d+) to ([a-z]+) damage, except ([a-z]+), until the beginning of its next turn\./,m=>({base:Number(m[1]),types:[m[2]],facts:{lasting:true,exceptMaterials:[m[3]]}}))??
  read(/The target gains ([a-z]+) resistance (\d+) against the triggering effect\./,m=>({base:Number(m[2]),types:[m[1]],facts:{}}))??
  read(/You gain resistance (\d+) to your choice of ([a-z, ]+) damage from the triggering effect\. The resistance applies only to the triggering effect's initial damage\./,m=>({base:Number(m[1]),types:list(m[2]),facts:{chooses:true,initialOnly:true}}))??
  read(/You gain resistance equal to (\d+) plus your Strength modifier against all damage from the triggering attack or effect\./,m=>({base:Number(m[1]),types:['all'],facts:{plusStrength:true}}))??
  read(/You teleport the target to an unoccupied square up to (\d+) feet closer to you\. The target gains resistance (\d+) to all damage against the triggering effect\./,m=>({base:Number(m[2]),types:['all'],facts:{teleport:{feet:Number(m[1]),closer:true}}}))??
  read(/You instantly teleport out of danger into an unoccupied space within range, and you gain resistance to all damage against the triggering damage equal to your level\. You can't Cast this Spell if there's no space to move into\./,()=>({base:0,types:['all'],facts:{equalsLevel:true,teleport:{feet:Number(range)}}}));
}
/** The spell as data, or why it cannot be read. */
export function readReactionSpell(spell:LinkedSource,effect:LinkedSource,text:string,flavor:readonly string[]=[]):{data:ReactionSpellData}|{refused:string}{
 const {system}=spell,said=/^Trigger (.+?(?:\.|damage to you))(?= [A-Z]) (.+)$/.exec(text),trigger=said&&triggerOf(said[1]);
 if(!said||!trigger)return {refused:'trigger'};
 if(system.publication?.remaster!==true||system.defense||system.area||Object.keys(system.damage??{}).length||system.duration?.sustained)return {refused:'does more than protect'};
 const [main,...lines]=said[2].split(/(?=Heightened \()/).map(t=>t.trim()),printed=Number(/^(\d+) feet$/.exec(String(system.range?.value))?.[1]),gain=gainOf(main,printed);
 if(!gain)return {refused:'what it gives'};
 const {base,types,facts,rest}=gain;
 let left=rest;
 for(const s of flavor){if(!left.includes(s))throw Error('Stale correction: '+s);left=left.replace(s,' ');}
 if(left.trim())return {refused:'left over: '+left.trim()};
 const raises=lines.length===1?/^Heightened \(\+(\d)\) The resistance increases by (\d+)\.$/.exec(lines[0]):null,every=Number(raises?.[1]),by=Number(raises?.[2]);
 if(!raises&&!(facts.equalsLevel&&!lines.length))return {refused:'heightening'};
 // The range of a spell on its caster alone is how far it takes them.
 const feet=trigger.target==='self'?0:printed;
 if(!Number.isSafeInteger(feet)||facts.teleport&&!Number.isSafeInteger(facts.teleport.feet)||trigger.target==='self'&&(system.range?.value&&!facts.teleport||system.target?.value))return {refused:'range'};
 const rules=(effect.system.rules??[]) as Record<string,unknown>[],resist=rules.filter(r=>r.key==='Resistance'),choice=rules.find(r=>r.key==='ChoiceSet');
 if(resist.length!==1||rules.length!==(facts.chooses?2:1)||!!choice!==!!facts.chooses)return {refused:'linked effect'};
 const [rule]=resist,offered=facts.chooses?(choice!.choices as {value:string}[]).map(c=>c.value):rule.type==='all-damage'?['all']:[rule.type];
 if(JSON.stringify([...offered].sort())!==JSON.stringify([...types].sort())||JSON.stringify(rule.exceptions??[])!==JSON.stringify(facts.exceptMaterials??[]))return {refused:'the linked effect resists something else'};
 const lowest=Number(system.level?.value),strength=' + @actor.abilities.str.mod',formula=String(rule.value);
 if(formula.endsWith(strength)!==!!facts.plusStrength||(formula==='@actor.level')!==!!facts.equalsLevel)return {refused:'the linked effect adds something else'};
 const ranks=[];
 for(let rank=lowest;rank<=10;rank++){
  if(facts.equalsLevel){ranks.push({rank,value:0});continue;}
  const value=base+by*Math.floor((rank-lowest)/every),published=resolveFoundryFormula(formula.replace(strength,''),{'item:level':rank});
  if(!published.ok||published.value!==value)return {refused:'the linked effect gives another number at rank '+rank};
  ranks.push({rank,value});
 }
 return {data:{...trigger,rangeFt:feet,resists:types,...facts,ranks}};
}

/** Offensive responses to a Strike, with the printed range, save, and result
 * parameters bound from the source. Other attack/damage origins stay explicit. */
export function readAttackResponseSpell(spell:LinkedSource){
 const s=spell.system,text=String(s.description?.value),range=/^(\d+) feet$/.exec(s.range?.value??'');
 if(!range||!s.publication?.remaster||s.time.value!=='reaction'||s.defense?.save?.statistic!=='will'||s.defense.save.basic||s.area||s.duration.sustained||s.rules?.length)return;
 const recoil=/Trigger<\/strong> An enemy you can see is about to make a ranged attack\./.test(text)&&/The triggering enemy attempts a Will save\./.test(text)&&/Critical Success<\/strong> The target is unaffected\./.test(text)&&/Success<\/strong> The recoil from their ranged attack causes the target to be @UUID\[[^\]]+\.Off-Guard\] until the beginning of their next turn\./.test(text)&&/Failure<\/strong> The recoil imposes a –(\d+) status penalty to the ranged attack and renders the target off-guard until the beginning of their next turn\./.exec(text),critical=/Critical Failure<\/strong> The recoil imposes a –(\d+) status penalty to the ranged attack and renders the target off-guard until the beginning of their next turn\. Until the start of their next turn, any additional ranged attacks made with the same weapon, spell, or ability take the same penalty\./.exec(text);
 if(recoil&&critical&&s.target.value==='1 creature'&&s.duration.value==='1 round'&&!s.heightening&&!Object.keys(s.damage??{}).length)return {kind:'before-ranged-attack' as const,rangeFt:Number(range[1]),failurePenalty:Number(recoil[1]),criticalPenalty:Number(critical[1]),ranks:Array.from({length:11-s.level.value},(_,i)=>({rank:i+s.level.value}))};
 const blood=/Trigger<\/strong> A creature deals piercing, slashing, or persistent bleed damage to you\./.test(text)&&/Requirements<\/strong> You can bleed\./.test(text)&&/The target takes (\d+)d(\d+) persistent bleed damage and must attempt a Will save\./.exec(text),weak=/Failure<\/strong> The target takes the full persistent bleed damage\. Until the bleeding stops, the target has weakness (\d+) to piercing and slashing damage\./.exec(text),height=/Heightened \(\+(\d+)\)<\/strong> The persistent bleed damage increases by (\d+)d(\d+)\./.exec(text),damage=Object.values(s.damage??{}) as {formula:string;type:string;category:string}[];
 if(blood&&weak&&height&&blood[2]===height[3]&&/Success<\/strong> The target takes half the persistent bleed damage\./.test(text)&&/Critical Failure<\/strong> As failure, but the target takes double the persistent bleed damage\./.test(text)&&s.target.value==='The triggering creature'&&s.duration.value==='varies'&&damage.length===1&&damage[0].type==='bleed'&&damage[0].category==='persistent'&&damage[0].formula===blood[1]+'d'+blood[2]&&s.heightening?.interval===Number(height[1]))return {kind:'after-blood-damage' as const,rangeFt:Number(range[1]),weakness:Number(weak[1]),ranks:Array.from({length:11-s.level.value},(_,i)=>({rank:i+s.level.value,formula:Number(blood[1])+Number(height[2])*Math.floor(i/Number(height[1]))+'d'+blood[2]}))};
}
