// Bounded spell utility shapes, read from the pinned prose and corroborated
// by its casting metadata. Native work remains in shared primitive handlers.
import type {LinkedSource} from './entry-linked-effect';

export type VigorRecovery={rangeFt:number;rounds:number;immunityRounds:number;recoveryTypes:string[];ranks:{rank:number;formula:string}[]};
export function readVigorRecovery(spell:LinkedSource):VigorRecovery|undefined{
 const sys=spell.system,m=/^<p>[^.]+\. The target gains (\d+)d(\d+) temporary Hit Points, which last for (\d+) minute\. The target is then temporarily immune to the temporary Hit Points from <em>[^<]+<\/em> for (\d+) minutes\. The target can also attempt an immediate flat check to recover from a single source of persistent (\w+) or (\w+) damage, with the DC reduction from appropriate assistance\.<\/p>\s*<hr \/>\s*<p><strong>Heightened \(\+1\)<\/strong> The amount of temporary Hit Points granted increases by (\d+)d\2\.<\/p>\s*<p>@UUID\[[^\]]+\]<\/p>$/.exec(sys.description?.value??''),range=/^(\d+) feet$/.exec(sys.range?.value??'');
 if(!m||!range||!sys.publication?.remaster||sys.target.value!=='1 creature'||sys.time.value!=='2'||!sys.traits.value.includes('cantrip')||sys.level.value!==1||sys.area||sys.defense||sys.requirements||sys.duration.value||sys.duration.sustained||sys.heightening||sys.rules?.length||Object.keys(sys.damage??{}).length||Object.keys(sys.overlays??{}).length||[m[5],m[6]].some(t=>!['acid','fire'].includes(t))||m[5]===m[6])return;
 return {rangeFt:Number(range[1]),rounds:Number(m[3])*10,immunityRounds:Number(m[4])*10,recoveryTypes:[m[5],m[6]],ranks:Array.from({length:10},(_,i)=>({rank:i+1,formula:(Number(m[1])+i*Number(m[7]))+'d'+m[2]}))};
}
export type VisibleTeleport={rangeFt:number;rank:number;visibility:'visible';higherRank:number};
export function readVisibleTeleport(spell:LinkedSource):VisibleTeleport|undefined{
 const sys=spell.system,m=/^<p>You instantly transport yourself and any items you're wearing and holding from your current space to an unoccupied space within range you can see\. If this would bring another creature with you—even if you're carrying it in an extradimensional container—the spell is lost\.<\/p>\s*<hr \/>\s*<p><strong>Heightened \((\d+)th\)<\/strong> The range increases to 1 mile\. You don't need to be able to see your destination, as long as you have been there in the past and know its relative location and distance from you\. You are then temporarily immune for 1 hour\.<\/p>$/.exec(sys.description?.value??''),range=/^(\d+) feet$/.exec(sys.range?.value??''),base=Number(sys.level?.value);
 if(!m||!range||!sys.publication?.remaster||!Number.isInteger(base)||base<1||base>9||Number(m[1])!==base+1||sys.heightening?.type!=='fixed'||sys.heightening.levels?.[m[1]]?.range?.value!=='1 mile'||Object.keys(sys.heightening.levels).length!==1||sys.target.value||sys.area||sys.defense||sys.requirements||sys.duration.value||sys.duration.sustained||sys.rules?.length||Object.keys(sys.damage??{}).length||Object.keys(sys.overlays??{}).length||sys.time.value!=='2'||!sys.traits.value.includes('teleportation'))return;
 return {rangeFt:Number(range[1]),rank:base,visibility:'visible',higherRank:Number(m[1])};
}

export type FixedRuneSpell={rangeFt:number;rank:number;potencyFloor:number;rune:string;metalTargetFormula:string;rounds:number};
export function readFixedRuneSpell(spell:LinkedSource,effect?:LinkedSource):FixedRuneSpell|undefined{
 const s=spell.system,m=/^<p>[^.]+\. The target becomes a <em>\+(\d+) (\w+) weapon<\/em>\. If any target of an attack with the weapon is wearing metal armor or is primarily made of metal, the electricity damage die from the <em>\2<\/em> rune is 1d(\d+)\.<\/p>\s*<p>@UUID\[[^\]]+\]<\/p>$/.exec(s.description?.value??''),duration=/^(\d+) minute$/.exec(s.duration?.value??'');
 if(!m||!duration||!effect||!s.publication?.remaster||s.range.value!=='touch'||s.target.value!=='1 metal weapon that is unattended or is wielded by you or a willing ally'||s.time.value!=='2'||s.defense||s.area||s.requirements||s.duration.sustained||s.heightening||s.rules?.length||Object.keys(s.damage??{}).length||Object.keys(s.overlays??{}).length)return;
 const rules=effect.system.rules??[],potency=rules.find((r:any)=>r.key==='ItemAlteration'),choice=rules.find((r:any)=>r.key==='ChoiceSet'),option=rules.find((r:any)=>r.key==='RollOption'),rune=rules.find((r:any)=>r.key==='AdjustStrike'),damage=rules.find((r:any)=>r.key==='DamageAlteration');
 if(rules.length!==5||choice?.choices?.ownedItems!==true||choice.choices.types?.join()!=='weapon'||choice.flag!=='weapon'||potency?.itemId!=='{item|flags.system.rulesSelections.weapon}'||potency.mode!=='upgrade'||potency.property!=='runes-potency'||potency.value!==Number(m[1])||option?.option!=='target:metal'||rune?.definition?.join()!=='item:id:{item|flags.system.rulesSelections.weapon}'||rune.mode!=='add'||rune.property!=='property-runes'||rune.value!==m[2]||damage?.mode!=='upgrade'||damage.predicate?.join()!=='target:metal'||damage.property!=='dice-faces'||damage.selectors?.join()!=='strike-damage'||damage.slug!==m[2]||damage.value!==Number(m[3]))return;
 return {rangeFt:5,rank:s.level.value,potencyFloor:Number(m[1]),rune:m[2],metalTargetFormula:'1d'+m[3],rounds:Number(duration[1])*10};
}

/** A failed activity requirement hurts at the recipient's turn end, never
 * immediately on the save. Read every printed degree and cross-check rank dice. */
export function readActionObligation(spell:LinkedSource){
 const s=spell.system,html=s.description?.value??'',m=/^<p>[^.]+\. During the duration, the target must Stride, Fly, or Swim at least once each turn or take (\d+d\d+) mental damage at the end of its turn\. The GM might decide to add additional move actions to the list for creatures that possess only a more unusual form of movement\. The duration of this effect depends on the target's Will save\.<\/p>\s*<hr \/>\s*<p><strong>Critical Success<\/strong> The spell has no effect\.<\/p>\s*<p><strong>Success<\/strong> The duration is (\d+) round\.\s*<\/p>\s*<p><strong>Failure<\/strong> The duration is (\d+) rounds\.<\/p>\s*<p><strong>Critical Failure<\/strong> The duration is (\d+) rounds\.<\/p>\s*<hr \/>\s*<p><strong>Heightened \(\+1\)<\/strong> The damage increases by (\d+d\d+)\.<\/p>$/.exec(html),range=/^(\d+) feet$/.exec(s.range?.value??'');
 if(!m||!range||!s.publication?.remaster||s.target.value!=='1 creature'||s.time.value!=='2'||s.area||s.defense?.save?.statistic!=='will'||s.defense.save.basic!==false||s.duration.value!=='varies'||s.duration.sustained||s.level.value!==1||!s.traits.value.includes('mental')||!s.traits.value.includes('nonlethal')||s.rules?.length||s.requirements||Object.keys(s.overlays??{}).length)return;
 const entries=Object.entries(s.damage??{});if(entries.length!==1)return;
 const [id,damage]=entries[0] as [string,{formula:string;type:string;category:unknown}];
 if(damage.formula!==m[1]||damage.type!=='mental'||damage.category!==null||s.heightening?.type!=='interval'||s.heightening.interval!==1||s.heightening.damage?.[id]!==m[5])return;
 const a=/^(\d+)d(\d+)$/.exec(m[1]),b=/^(\d+)d(\d+)$/.exec(m[5]);if(!a||!b||a[2]!==b[2])return;
 return {rangeFt:Number(range[1]),actions:['stride','fly','swim'],damageType:'mental',nonlethal:true,rounds:{success:Number(m[2]),failure:Number(m[3]),criticalFailure:Number(m[4])},ranks:Array.from({length:10},(_,i)=>({rank:i+1,formula:(Number(a[1])+i*Number(b[1]))+'d'+a[2]}))};
}

/** A temporary shield created on cast and renewed by the first Sustain each round. */
export function readRenewableShield(spell:LinkedSource){
 const s=spell.system,m=/^<p>You create an expendable shield of [^.]+\. When you Cast the Spell or the first time each round you Sustain this spell on subsequent rounds, you can Raise this Shield, granting you a \+(\d+) circumstance bonus to AC\. While this spell is in effect, you gain the Shield Block reaction, but only with the [^.]+\. The [\w ]+ has Hardness (\d+) and (\d+) HP \(with no Broken Threshold\)\. This shield also gains a \+(\d+) circumstance bonus to its Hardness against attacks that deal piercing or slashing damage\. If the shield is destroyed, it's recreated already raised in a free hand when you Sustain the Spell\.<\/p><hr \/><p><strong>Heightened \(\+(\d+)\)<\/strong> The shield's Hardness increases by (\d+)\.<\/p>$/.exec(s.description?.value??'');
 if(!m||!s.publication?.remaster||s.time.value!=='1'||s.range.value||s.target.value||s.area||s.defense||s.requirements!=='You have a free hand.'||s.duration.value!=='sustained up to 1 minute'||s.level.value!==1||s.heightening||s.rules?.length||Object.keys(s.damage??{}).length||Object.keys(s.overlays??{}).length)return;
 return {acBonus:Number(m[1]),hp:Number(m[3]),hardnessBonus:Number(m[4]),bonusTypes:['piercing','slashing'],rounds:10,ranks:Array.from({length:10},(_,i)=>({rank:i+1,hardness:Number(m[2])+Number(m[6])*Math.floor(i/Number(m[5]))}))};
}

/** On a held weapon, count actual successful Strike receipts this turn. */
export function readWeaponEndTurnDamage(spell:LinkedSource){
 const s=spell.system,m=/^<p>You channel energy into the target weapon,[^.]+\. If a creature is wielding the weapon at the end of its turn, the weapon discharges a burst of sound targeting one creature adjacent to the wielder\. The sonic damage dealt is equal to the number of successful Strikes with the target weapon that the wielder made that turn \(to a maximum of (\d+) sonic damage if the wielder hits with four Strikes\)\.<\/p>\s*<p>1: @Damage\[[^\]]+\]\], 2: @Damage\[[^\]]+\]\], 3: @Damage\[[^\]]+\]\], 4: @Damage\[[^\]]+\]\]<\/p><hr \/><p><strong>Heightened \(\+(\d+)\)<\/strong> The sonic damage increases by (\d+) per Strike \(and the maximum damage increases by (\d+)\)\.<\/p>$/.exec(s.description?.value??'');
 if(!m||Number(m[1])!==4||Number(m[4])!==Number(m[1])*Number(m[3])||!s.publication?.remaster||s.time.value!=='2'||s.range.value!=='touch'||s.target.value!=='1 weapon'||s.area||s.defense||s.requirements||s.duration.value!=='1 minute'||s.duration.sustained||s.level.value!==1||s.heightening||s.rules?.length||Object.keys(s.damage??{}).length||Object.keys(s.overlays??{}).length||!s.traits.value.includes('sonic'))return;
 return {rangeFt:5,damageType:'sonic',rounds:10,maximumHits:Number(m[1]),ranks:Array.from({length:10},(_,i)=>({rank:i+1,perHit:1+Number(m[3])*Math.floor(i/Number(m[2]))}))};
}

/** An optional fortune that cancels one misfortune; immunity begins on use. */
export function readMisfortuneCancellation(spell:LinkedSource,linked?:LinkedSource){
 const s=spell.system,m=/^<p>[^<]+<\/p>\s*<p>Once during the spell's duration, before rolling a check, you can cancel out a misfortune effect on that roll, as normal when a fortune and misfortune effect apply to the same roll\. After canceling out the misfortune effect, the spell ends, and you are then temporarily immune to <em>[^<]+<\/em> for (\d+) minutes\.<\/p>\s*<p>@UUID\[[^\]]+\]<\/p>$/.exec(s.description?.value??''),duration=/^(\d+) minute$/.exec(s.duration?.value??'');
 const rules=linked?.system.rules;
 if(!m||!duration||!s.publication?.remaster||!s.traits.value.includes('cantrip')||!s.traits.value.includes('fortune')||s.time.value!=='2'||s.target.value||s.range.value||s.area||s.defense||s.duration.sustained||s.heightening||s.requirements||Object.keys(s.damage??{}).length||s.rules?.length||!rules||rules.length!==1||rules[0].key!=='RollOption'||rules[0].option!=='fortune'||rules[0].removeAfterRoll!==true||rules[0].toggleable!==true)return;
 return {rounds:Number(duration[1])*10,immunityRounds:Number(m[1])*10};
}
