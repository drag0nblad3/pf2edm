// Abilities that are nothing but the creature's own Strikes: several of them in
// one activity (Draconic Frenzy), or what a critical hit restores (Draconic
// Momentum). The whole text must fit; anything else said leaves it unread.
import type {Json} from '../src/lib/rules/core/contracts';
import type {SourceDoc} from './compile-entries';
import type {SpellSlots} from '../src/lib/rules/imports/compiledCreatureStrikes';

const COUNT:Readonly<Record<string,number>>={one:1,two:2,three:3,four:4,five:5,six:6};
const n='('+Object.keys(COUNT).join('|')+')',who='(?:The|An?) [\\w\' -]+?|They',map="(?:[Tt]heir |[Tt]he |[Ii]ts )?(?:[\\w' -]+['’]s? )?(?:current )?";
/** Several Strikes with their weapons in printed order. */
export interface StrikeSeries {
 weapons:string[];
 /** Fewer are allowed after "up to". */
 min:number;
 penalty:number;
 /** `each` Strike counts toward the multiple attack penalty, or all count as `one`. */
 count:'each'|'one';
 /** `deferred`: the penalty grows only once every Strike is made, each at another creature. */
 timing:'sequential'|'deferred';
 /** Only while it is not flying: in the air it would fall afterwards. */
 grounded?:true;
}
const stem=(s:string)=>s.toLowerCase().replace(/s$/,'');
/** The Strike a text means: "claw" is the one named Claw or Claws. */
function named(name:string,strikes:readonly string[]):string|undefined{
 const own=strikes.filter(s=>stem(s)===stem(name));
 return own.length===1?own[0]:undefined;
}
const repeated=(name:string|undefined,times:number)=>name===undefined?undefined:Array<string>(times).fill(name);
const flat=(rows:(string[]|undefined)[])=>rows.every(r=>r!==undefined)?rows.flat() as string[]:undefined;
type Rule={key?:unknown;selector?:unknown;value?:unknown;predicate?:unknown;domain?:unknown;option?:unknown;toggleable?:unknown;outcome?:unknown};
/** Foundry's switch for the printed penalty: it must name the same Strikes and number. */
function agrees(series:StrikeSeries|undefined,rules:readonly Rule[]){
 if(!series||!rules.length)return series;
 const [toggle,...modifiers]=rules,slug=(w:string)=>w.toLowerCase().replace(/\s+/g,'-')+'-attack';
 return toggle.key==='RollOption'&&toggle.toggleable===true&&modifiers.every(m=>m.key==='FlatModifier'&&m.value===series.penalty&&JSON.stringify(m.predicate)===JSON.stringify([toggle.option]))&&
  JSON.stringify(modifiers.map(m=>m.selector).sort())===JSON.stringify([...new Set(series.weapons.map(slug))].sort())?series:undefined;
}
/** `melee` names the Strikes that are never thrown or shot. */
export const readStrikeSeries=(text:string,strikes:readonly string[],rules:readonly unknown[]=[],melee:readonly string[]=[])=>agrees(readSeries(text,strikes,melee),rules as readonly Rule[]);
function readSeries(text:string,strikes:readonly string[],melee:readonly string[]):StrikeSeries|undefined{
 const s=text.replace(/\s+/g,' ').replace(/[–—−]/g,'-').trim();
 // "Makes two claw Strikes and one tail Strike in any order."
 const mixed=new RegExp('^(?:'+who+') makes? ((?:'+n+' [\\w ]+? strikes?(?:,? and |, )?)+) in any order\\.$','i').exec(s);
 if(mixed){
  const parts=mixed[1].split(/,? and |, /).map(p=>new RegExp('^'+n+' ([\\w ]+?) strikes?$','i').exec(p));
  const weapons=flat(parts.map(p=>p?repeated(named(p[2],strikes),COUNT[p[1].toLowerCase()]):undefined));
  return weapons&&weapons.length>1?{weapons,min:weapons.length,penalty:0,count:'each',timing:'sequential'}:undefined;
 }
 // "Makes four fist Strikes", and nothing about the penalty but that it grows.
 const same=new RegExp('^(?:'+who+') makes '+n+" ([\\w ]+?) Strikes\\.(?: (?:Its|Their|The [\\w' -]+['’]s?) multiple attack penalty increases normally with each attack\\.)?$").exec(s);
 if(same){
  const weapons=repeated(named(same[2],strikes),COUNT[same[1]]);
  return weapons&&weapons.length>1?{weapons,min:weapons.length,penalty:0,count:'each',timing:'sequential'}:undefined;
 }
 // "Makes two melee Strikes", with the only one it has; "makes two wing Strikes, then falls if it's flying".
 const quick=new RegExp('^(?:'+who+') makes (two) ([\\w ]+?) Strikes(?:\\. (?:'+who+") applies their multiple attack penalty to these Strikes normally\\.|(, then falls if it['’]s flying\\. It can['’]t Fly until the end of its turn\\.))$").exec(s);
 if(quick){
  const weapons=repeated(quick[2]==='melee'?melee.length===1?melee[0]:undefined:named(quick[2],strikes),2);
  return weapons&&{weapons,min:2,penalty:0,count:'each',timing:'sequential',...(quick[3]?{grounded:true as const}:{})};
 }
 const later="(?:, but|,? and) (?:the|its|their) (?:multiple attack )?penalty doesn['’]t increase until after [^.]+\\.";
 const mapEach=new RegExp('^(?:These|Both|All) (?:(?:four )?(?:attacks|Strikes) )?(?:all |both )?count toward '+map+'multiple attack penalty'+later+'$');
 const mapOne=new RegExp('^(?:These (?:attacks|Strikes) count|This counts) as (?:only )?one attack for '+map+'multiple attack penalty(?:'+later+'|, increasing only after all the attacks are made\\.)$');
 const counted=(rest:string):'each'|'one'|undefined=>mapEach.test(rest)?'each':mapOne.test(rest)?'one':undefined;
 // "Makes up to four vine Strikes, each against a different target." ("Diferent" is printed.)
 const spread=new RegExp('^(?:'+who+') makes? (up to )?'+n+' ([\\w ]+?) Strikes(?: at a -(\\d) penalty)?, each against a diff?erent (?:target|creature)(?:\\.|;) (.+)$').exec(s);
 if(spread){
  const weapons=repeated(named(spread[3],strikes),COUNT[spread[2]]),count=counted(spread[5].replace(/^this/,'This'));
  return weapons&&count&&weapons.length>1?{weapons,min:spread[1]?1:weapons.length,penalty:spread[4]?-Number(spread[4]):0,count,timing:'deferred'}:undefined;
 }
 // "Makes a Strike with its dragon jaws, lion jaws, and goat horns, each at a -2 penalty and targeting a different creature."
 const one=new RegExp('^(?:'+who+') makes a Strike with (?:its|their) ([\\w, ]+?), each at a -(\\d) penalty and targeting a different creature\\. (.+)$').exec(s);
 const weapons=one&&flat(one[1].split(/,? and |, /).map(w=>repeated(named(w,strikes),1))),count=one&&counted(one[3]);
 if(one&&weapons&&count&&weapons.length>1)return {weapons,min:weapons.length,penalty:-Number(one[2]),count,timing:'deferred'};
}
const LIMBS:Readonly<Record<string,number>>={'both its two':2,'all three of its':3,'all four of its':4};
/** "Attacks a single target with both its two leaves … On a failure, the flytrap deals the damage from one leaf Strike." */
export function readFocusedStrike(text:string,strikes:readonly string[]):{weapon:string;limbs:number;formula:string;type?:string}|undefined{
 const said=/^The ([\w -]+) attacks a single target with (both its two|all (?:three|four) of its) leaves\. The \1 makes one leaf Strike\. On a success, the \1 deals the damage from one leaf Strike plus an additional (\d)(d\d+)(?: ([a-z]+))? damage for every leaf beyond the first\. On a failure, the \1 deals the damage from one leaf Strike(?:, but it can['’]t use Improved Grab)?\. It deals no damage on a critical failure\. This counts toward the \1['’]s multiple attack penalty as a number of attacks equal to the number of leaves the \1 has\.$/.exec(text.replace(/\s+/g,' ').trim());
 const weapon=said&&named('leaf',strikes),limbs=LIMBS[said?.[2]??''];
 return said&&weapon&&limbs?{weapon,limbs,formula:Number(said[3])*(limbs-1)+said[4],...(said[5]?{type:said[5]}:{})}:undefined;
}
/** "Requirements The crocodile must have a creature Grabbed Effect … It makes a jaws Strike with a +2 circumstance bonus … against the grabbed creature. If it hits, it also knocks the creature Prone. If it fails, it releases the creature." */
export function readHeldStrike(text:string,strikes:readonly string[]):{weapon:string;bonus:number;holds:string[]}|undefined{
 const said=/^Requirements [\w' -]+? (?:must have|has) a creature (Grabbed(?: or Restrained)?)\.? Effect [\w' -]+, twisting (?:its|her|his|their) victim\. (?:It|She|He|They) makes? an? ([\w ]+?) Strike with a \+(\d) circumstance bonus to the attack roll against the grabbed(?: or restrained)? creature\. If it hits, (?:it|she|he|they) also knocks? the creature Prone\. If it fails, (?:it|she|he|they) releases? the creature\.$/.exec(text.replace(/@UUID\[[^\]]*\.Item\.([^\]]*)\](?:\{([^}]*)\})?/g,(_,n,l)=>l??n).replace(/\s+/g,' ').trim());
 const weapon=said&&named(said[2],strikes);
 return said&&weapon?{weapon,bonus:Number(said[3]),holds:said[1].split(' or ')}:undefined;
}
/** "Trigger A creature hits or touches the flytrap. Effect The flytrap makes a leaf Strike against the triggering creature." */
export function readHitRetaliation(text:string,strikes:readonly string[]):{weapon:string;grabs?:true;unplayed:string[]}|undefined{
 const said=/^Trigger A creature hits( or touches)? the ([\w -]+)\. Effect The \2 makes an? ([\w ]+) Strike against the triggering creature\.( If it hits, the creature is Grabbed in that \3\.)?$/.exec(text.replace(/\s+/g,' ').trim());
 const weapon=said&&named(said[3],strikes);
 return said&&weapon?{weapon,...(said[4]?{grabs:true as const}:{}),unplayed:said[1]?['A touch that is not an attack is a trigger too.']:[]}:undefined;
}
/** "The formation gains a +2 circumstance bonus to AC and Reflex until the start of their next turn", after at most one sentence that only shows it. */
/** Young that a Strike without damage of its own leaves on its target. */
export function readAttachedYoung(text:string,slug:string,items:readonly SourceDoc[]){
 const m=/^The larvae launched from the [\w -]+ attach themselves to the target and begin to feed\. Once a larva is attached, the target becomes Drained (\d)\. While the larva remains attached, the target cannot recover from persistent bleed\. To remove the larva, the target can attempt to \[\[\/act escape dc=(\d+)\]\]\. Additionally, any area damage dealt to the target destroys all attached larvae\.$/.exec(text);
 const spits=items.filter(i=>i.type==='melee'&&(i.system.attackEffects as {value?:string[]}|undefined)?.value?.includes(slug));
 if(!m||spits.length!==1)return;
 const {name,system:s}=spits[0] as unknown as {name:string;system:{bonus:{value:number};range?:{increment?:number|null;max?:number|null};damageRolls:Record<string,{damage:string;damageType:string;category?:string|null}>;traits:{value:string[]};rules:unknown[]}},rolls=Object.values(s.damageRolls);
 if(rolls.length!==1||rolls[0].category!=='persistent'||rolls[0].damageType!=='bleed'||!/^\d+d\d+$/.test(rolls[0].damage)||!s.range?.increment||s.traits.value.length||s.rules.length)return;
 return {weapon:{id:spits[0].id.split('/item:')[1],name,attackBonus:s.bonus.value,rangeIncrementFt:s.range.increment},bleed:rolls[0].damage,drained:Number(m[1]),escapeDC:Number(m[2])};
}
/** "Strides, trailing hoofprints in each square they exit. The hoofprints burn for 1 minute." */
export function readTrail(text:string):{formula:string;damageType:string;rounds:number}|undefined{
 const m=/^The [\w -]+ Strides, trailing ([a-z]+) in each square (?:it|they) exits?\. The \1 burn for 1 minute\. A creature on the ground that enters a square with burning \1 or begins its turn in one takes @Damage\[(\d+d\d+)\[([a-z]+)\]\] damage\.$/.exec(text);
 return m?{formula:m[2],damageType:m[3],rounds:10}:undefined;
}
/** "Strides up to double its Speed in a straight line. Its movement during this Stride doesn't trigger reactions. …" */
export function readRush(text:string):{save:string;dc:number;recharge:number;outcomes:Record<string,Json>}|undefined{
 const said=/^(?:[^.@\d]+\. )?The ([\w -]+) Strides up to double its Speed in a straight line\. Its movement during this Stride doesn['’]t trigger reactions\. Any creature the \1 was adjacent to at any point during this Stride must attempt a @Check\[(fortitude|reflex|will)\|dc:(\d+)\|basic\] save\. If it critically fails, it['’]s knocked Prone[^.@\d]*\. The \1 can['’]t use [\w ]+ for \[\[\/gmr 1d(4|6) #rounds\]\]\{1d\4 rounds\}\.$/.exec(text.replace(/\s+/g,' ').trim());
 // A basic save against no damage: only a critical failure does anything.
 const none={damageMultiplier:0,conditions:[]};
 return said?{save:said[2],dc:Number(said[3]),recharge:Number(said[4]),outcomes:{criticalSuccess:none,success:none,failure:none,criticalFailure:{damageMultiplier:0,conditions:[{name:'Prone'}]}}}:undefined;
}
/** "Emits a cloud of thick black smoke in a 10-foot burst adjacent to them. The cloud remains for 1 minute. …" */
export function readCloud(text:string,level:number,seconds:number):Record<string,Json>|undefined{
 const said=/^Effect The ([\w -]+) emits a cloud of [\w ]*smoke in a @Template\[burst\|distance:(\d+)\] adjacent to them\. The cloud remains for 1 minute\. All creatures within the smoke become Concealed, and all creatures outside the smoke become concealed to creatures within it\. A creature that enters or begins its turn within the smoke (?:it )?must succeed at a @Check\[(fortitude|reflex|will)\|dc:(\d+)\] save or become Sickened (\d) \(Sickened (\d) on a critical failure\)\.$/.exec(text.replace(/\s+/g,' ').trim());
 if(!said||seconds%6)return;
 const result=(value?:number)=>({damageMultiplier:0,conditions:value?[{name:'Sickened',value}]:[]});
 return {save:said[3],basic:false,dc:Number(said[4]),target:{kind:'area',shape:'burst',rangeFt:5},on:['enter','start'],initial:false,rounds:10,concealment:true,smoke:true,cooldownRounds:seconds/6,
  ranks:[{rank:Math.ceil(level/2),sizeFt:Number(said[2]),damage:[],outcomes:{criticalSuccess:result(),success:result(),failure:result(Number(said[5])),criticalFailure:result(Number(said[6]))}}]};
}
/** "The brimorak ignores the concealed condition from smoke." */
export const readSmokeVision=(text:string):boolean=>/^(?:Smoke doesn['’]t impair (?:an? |the )?[\w ]+['’]s vision; (?:they|it) ignores?|The [\w ]+ ignores) (?:the Concealed condition|Concealment) from smoke(?:, including the ash they create with their Breath Weapon)?\.$/.test(text.replace(/\s+/g,' ').trim());
/** "Dousing a brimorak with water, … causes no physical harm to the fiend but deals 3d6 mental damage. Fully immersing …" */
export function readWaterAversion(text:string):{formula:string;type:string;unplayed:string[]}|undefined{
 const said=/^Dousing an? ([\w -]+) with water, either ordinary water or from a water effect, causes no physical harm to the [a-z]+ but deals @Damage\[(\d+d\d+)\[([a-z]+)\]\] damage\.( Fully immersing the \1 in water deals @Damage\[\d+d\d+\[\3\]\] damage per round\.)$/.exec(text.replace(/\s+/g,' ').trim());
 return said?{formula:said[2],type:said[3],unplayed:['Ordinary water, or a water effect that deals no damage.',said[4].trim()]}:undefined;
}
/** "Trigger The dweomercat is targeted by a spell or is within the area of a spell as it's cast Effect … Arcane … Divine … Occult … Primal …" */
export function readSpellAnswer(text:string):Record<string,Json>|undefined{
 const said=/^Trigger The ([\w -]+) is targeted by a spell or is within the area of a spell as it['’]s cast Effect The \1['’]s [^.@\d]+ as it gains an effect related to the tradition of the triggering spell\. This effect occurs before the \1 is affected by the triggering spell\. The effect lasts for 1 minute, until the \1 uses this ability again, or until the \1 Dismisses the effect, whichever comes first\. Arcane [^.@\d]*deals @Damage\[(\d+d\d+)\[([a-z]+)\]\] damage to the triggering spellcaster \(@Check\[(fortitude|reflex|will)\|dc:(\d+)\|basic\] save\)\. Divine The \1 gains a \+(\d) status bonus to all skill checks\. Occult The \1 becomes Invisible\. This effect ends if the \1 uses a hostile action, in addition to the normal end conditions\. Primal The \1 gains (\d+) temporary Hit Points\.(?: Effect: [\w ]+)?$/.exec(text.replace(/\s+/g,' ').trim());
 return said?{rounds:10,arcane:{formula:said[2],type:said[3],save:said[4],dc:Number(said[5])},divine:Number(said[6]),occult:'Invisible',primal:Number(said[7])}:undefined;
}
/** "Casts translocate, then can make a melee Strike …" and "Burrows, then Leaps out of the ground … makes a melee Strike". `strikes`: its melee Strikes by average damage. */
export function readLanding(text:string,strikes:readonly {name:string;average:number}[]):{weapon:string;any:true;mode:'teleport'|'leap';leapFt?:number;critical?:'Prone';cost?:3;unplayed:string[]}|undefined{
 const t=text.replace(/\s+/g,' ').trim(),best=[...strikes].sort((a,b)=>b.average-a.average)[0];
 if(!best||strikes.filter(s=>s.name===best.name).length!==1)return;
 const cast=/^Prerequisites The ([\w -]+) has at least one Translocate spell remaining Effect The \1 casts translocate ?, then can make a melee Strike against one creature adjacent to it at the end of its teleport\. If the \1 ends its teleport adjacent to a creature under an ongoing spell effect or who cast a spell since the \1['’]s last turn, this does not expend a casting of translocate ?\.$/.exec(t);
 if(cast)return {weapon:best.name,any:true,mode:'teleport',unplayed:[]};
 const leap=/^Requirements The ([\w -]+) is burrowed Effect The \1 Burrows, then Leaps out of the ground, landing at a point within (\d+) feet\. The \1 makes a melee Strike against a creature within reach when they land\. If the Strike is a critical hit, the target is knocked Prone\.$/.exec(t);
 return leap?{weapon:best.name,any:true,mode:'leap',leapFt:Number(leap[2]),critical:'Prone',cost:3,unplayed:[]}:undefined;
}
/** "A weapon that hits the living tar is stuck to the ooze. Removing it requires a successful Athletics check to Break Open. …" */
export function readAdhesive(text:string):{dc:number;unplayed:string[]}|undefined{
 const said=/^A weapon that hits the ([\w -]+) is stuck to the ooze\. Removing it requires a successful @Check\[athletics\|dc:(\d+)[^\]]*\] check to Break Open\. The \1 can have any number of objects or creatures stuck to it at a time\. (It can release a stuck object with an Interact action), and (the adhesive dissolves 1 minute after the ooze dies, releasing all stuck objects and creatures\.)$/.exec(text.replace(/\s+/g,' ').trim());
 return said?{dc:Number(said[2]),unplayed:[said[3]+'.',said[4]]}:undefined;
}
/** "Shifts their form to a cloud of crystalline dust … They gain a fly Speed of 40 feet …" */
export function readDustForm(text:string):{flyFt:number;unplayed:string[]}|undefined{
 const said=/^The ([\w -]+) shifts their form to a cloud of [^.@\d]+\. They gain a fly Speed of (\d+) feet and (can fit through even tiny apertures), similar to Vapor Form\. They can cast spells but can['’]t make melee or ranged attacks\. The \1 can Dismiss this form to return to humanoid form\.$/.exec(text.replace(/\s+/g,' ').trim());
 return said?{flyFt:Number(said[2]),unplayed:['They '+said[3]+'.']}:undefined;
}
export function readGuard(text:string,rules:readonly unknown[]=[]):{ac:number;reflex?:true;acAgainstRanged?:number}|undefined{
 const said=/^(?:([^.]+)\. )?(?:It|They|The [\w ]+?|[A-Z]\w+) gains? a \+([12]) circumstance bonus to AC( and Reflex(?: saves)?)? until the start of (?:its|their) next turn\.?(?: This bonus increases to \+(\d) against physical ranged attacks\.)?$/.exec(text.replace(/\s+/g,' ').trim());
 if(!said||/\d|\b(?:until|bonus|damage|adjacent|saves?|requirements?|frequency|trigger|strikes?|strides?|steps?)\b/i.test(said[1]??''))return;
 // Foundry's switch must state the same bonus, and the same higher one.
 const [toggle,bonus,more,...rest]=rules as readonly (Rule&{type?:unknown;mode?:unknown})[],both=JSON.stringify(said[3]?['ac','reflex']:['ac']);
 if(rules.length&&(rest.length||!bonus||toggle.key!=='RollOption'||toggle.toggleable!==true||bonus.key!=='FlatModifier'||bonus.type!=='circumstance'||bonus.value!==Number(said[2])||JSON.stringify([bonus.selector].flat())!==both||JSON.stringify(bonus.predicate)!==JSON.stringify([toggle.option])||
  !!more!==!!said[4]||more&&(more.key!=='AdjustModifier'||more.mode!=='upgrade'||more.value!==Number(said[4]))))return;
 return {ac:Number(said[2]),...(said[3]?{reflex:true as const}:{}),...(said[4]?{acAgainstRanged:Number(said[4])}:{})};
}
/** "The vordine makes a trident Strike, increasing their reach to 10 feet for that Strike. If there is an unholy ally between …, an additional 1d6 spirit damage." */
export function readLongStrike(text:string,strikes:readonly string[],rules:readonly unknown[]=[]):{weapon:string;reachFt:number;through:{trait:string;formula:string;type:string}}|undefined{
 const said=/^The ([\w -]+) makes an? ([\w ]+?) Strike, increasing (?:their|its) reach to (\d+) feet for that Strike\. If there is an? ([a-z]+) ally between the \1 and (?:their|its) target, that creature['’]s energy causes the Strike to deal an additional (\d+d\d+) ([a-z]+) damage\.$/.exec(text.replace(/\s+/g,' ').trim());
 const weapon=said&&named(said[2],strikes);
 // Foundry's switch must add the same reach and the same dice.
 const [,reach,dice]=rules as readonly (Rule&{property?:unknown;diceNumber?:unknown;dieSize?:unknown;damageType?:unknown})[];
 if(rules.length&&(rules.length!==3||reach.key!=='ItemAlteration'||reach.property!=='traits'||reach.value!=='reach-'+said?.[3]||dice.key!=='DamageDice'||dice.damageType!==said?.[6]||''+dice.diceNumber+dice.dieSize!==said?.[5]))return;
 return said&&weapon&&Number(said[3])%5===0?{weapon,reachFt:Number(said[3]),through:{trait:said[4],formula:said[5],type:said[6]}}:undefined;
}
/** "Trigger The dragon is critically hit by a melee weapon without reach or an unarmed attack that deals slashing or piercing damage … dealing 5d6 piercing damage (basic Reflex save)." */
export function readCriticalRecoil(text:string):{trigger:string[];save:string;dc:number;formula:string;type:string;persistent?:{formula:string;type:string}}|undefined{
 const said=/^Trigger The ([\w -]+) is critically hit by a melee weapon without reach or an unarmed attack that deals ([a-z]+) or ([a-z]+) damage Effect (?:[^.@\d]+\. )?The [\w ]+ impales the triggering creature, dealing @Damage\[(\d+d\d+)\[([a-z]+)\]\] damage \(@Check\[(fortitude|reflex|will)\|dc:(\d+)\|basic\] save\)\.(?: The triggering creature also takes @Damage\[(\d+d\d+)\[persistent,([a-z]+)\]\] damage on a critical failure\.)?(?: Regardless of the outcome, the [\w ]+ crumbles to dust\.)?$/.exec(text.replace(/\s+/g,' ').trim());
 return said?{trigger:[said[2],said[3]],save:said[6],dc:Number(said[7]),formula:said[4],type:said[5],...(said[8]?{persistent:{formula:said[8],type:said[9]}}:{})}:undefined;
}
/** "When the coarti takes damage from their holy weakness …, but their Despairing Shriek recharges." */
export function readWeaknessAnswer(text:string,abilities:readonly string[]):{weakness:string;bleed:string;ability:string}|undefined{
 const said=/^When the ([\w -]+) takes damage from their (holy|unholy) weakness, [^.@\d]+\. They take @Damage\[(\d+d\d+)\[persistent,bleed\]\] damage and are Dazzled as long as the persistent damage continues, but their ([\w ]+) recharges\.$/.exec(text.replace(/\s+/g,' ').trim());
 return said&&abilities.filter(a=>a===said[4]).length===1?{weakness:said[2],bleed:said[3],ability:said[4]}:undefined;
}
/** "The sarglagon interposes themself, giving the creature or object standard cover against the attack (+2 …), or greater cover (+4 …) if the sarglagon was already granting it lesser cover."
 * Also "The bramble champion interposes with its hammer, giving the ally a +2 circumstance bonus to AC against the triggering attack." */
export function readInterpose(text:string):{ac:number;greaterAc:number;unplayed:string[]}|undefined{
 const s=text.replace(/\s+/g,' ').trim();
 const said=/^Trigger A creature or object within the ([\w -]+)['’]s reach is targeted by an attack Effect The \1 interposes themself, giving the creature or object Standard Cover against the attack \(\+(\d) circumstance bonus to AC\), or Greater Cover \(\+(\d) circumstance bonus to AC\) if the \1 was already granting it lesser cover\.$/.exec(s);
 if(said)return {ac:Number(said[2]),greaterAc:Number(said[3]),unplayed:['It can protect an object, and against a spell attack.']};
 const ally=/^Trigger An ally within the ([\w -]+)['’]s reach is targeted by an attack, and the \1 can see the attacker Effect The \1 interposes with its [\w ]+, giving the ally a \+(\d) circumstance bonus to AC against the triggering attack\.$/.exec(s);
 return ally?{ac:Number(ally[2]),greaterAc:Number(ally[2]),unplayed:['It can protect against a spell attack.']}:undefined;
}
/** "A critical hit damages the construct's controls, making it Clumsy 1 until repaired. Additional critical hits increase this value, up to Clumsy 4." */
export function readCriticalVulnerability(text:string):{condition:string;value:number;max:number}|undefined{
 const said=/^A critical hit damages the [\w -]+['’]s controls, making it (Clumsy|Enfeebled|Stupefied|Drained) (\d) until repaired\. Additional critical hits increase this value, up to \1 (\d)\.$/.exec(text.replace(/\s+/g,' ').trim());
 return said&&Number(said[2])>=1&&Number(said[3])>=Number(said[2])?{condition:said[1],value:Number(said[2]),max:Number(said[3])}:undefined;
}
/** "A giant bee is Slowed 1 for 1 round if it starts its turn in heavy smoke." */
export function readSmokeSusceptibility(text:string):{condition:string;value:number;rounds:number}|undefined{
 const said=/^An? [\w -]+ is (Slowed|Sickened|Dazzled) (\d) for (\d+) rounds? if it starts its turn in heavy smoke\.$/.exec(text.replace(/\s+/g,' ').trim());
 return said&&Number(said[2])>=1&&Number(said[3])>=1?{condition:said[1],value:Number(said[2]),rounds:Number(said[3])}:undefined;
}
/** "Whenever a living creature touches or is touched by a Binji (including via a successful unarmed melee Strike), it must succeed at a Reflex DC 15 save or become infested … Stupefied 1 …" */
export function readContactSave(text:string):{save:'fortitude'|'reflex'|'will';dc:number;condition:string;value:number;livingOnly:true;unplayed:string[]}|undefined{
 const said=/^Whenever a living creature touches or is touched by an? [\w -]+ \(including via a successful unarmed melee Strike\), it must succeed at a @Check\[(fortitude|reflex|will)\|dc:(\d+)\] save or [^.]+\. While [^,]+, the targeted creature [^.]* is (Stupefied|Sickened|Clumsy|Enfeebled|Dazzled) (\d), though ([^.]+)\. ([^.]+)\.$/.exec(text.replace(/\s+/g,' ').trim());
 return said?{save:said[1] as 'fortitude'|'reflex'|'will',dc:Number(said[2]),condition:said[3],value:Number(said[4]),livingOnly:true,unplayed:['A touch that is not an unarmed Strike.',said[5]+'.',said[6]+'.']}:undefined;
}
/** "Trigger An ally Takulu can see and who can hear Takulu makes a skill check or an attack roll Effect Takulu grants the ally a +2 circumstance bonus to the triggering check." */
export function readAllyCheckBonus(text:string):{bonus:number;type:'circumstance'|'status';unplayed:string[]}|undefined{
 const said=/^Trigger An ally ([\w -]+) can see and who can hear \1 makes a skill check or an attack roll Effect \1 grants the ally a \+(\d) (circumstance|status) bonus to the triggering check\.$/.exec(text.replace(/\s+/g,' ').trim());
 return said?{bonus:Number(said[2]),type:said[3] as 'circumstance'|'status',unplayed:['It can also boost an ally skill check.']}:undefined;
}
/** "Trigger A Medium creature within Urbel's reach leaves a square during its move action Effect … He attempts an Acrobatics check against the creature's Reflex DC. On a success, the target falls and lands Prone." */
export function readMoveTrip(text:string):{size:string;skill:string;defense:'reflex'|'fortitude'|'will';condition:'Prone'}|undefined{
 const said=/^Trigger An? (Tiny|Small|Medium|Large|Huge|Gargantuan) creature within ([\w -]+)['’]s reach leaves a square during its move action Effect [^.]+\. (?:He|She|It|They) attempts? an? @Check\[([a-z]+)\|defense:(reflex|fortitude|will)\] check against the creature['’]s (?:Reflex|Fortitude|Will) DC\. On a success, the target falls and lands Prone\.$/.exec(text.replace(/\s+/g,' ').trim());
 return said?{size:said[1],skill:said[3],defense:said[4] as 'reflex'|'fortitude'|'will',condition:'Prone'}:undefined;
}
/** "If the fly's last action was a successful proboscis Strike, it sucks its target's blood. The target takes 1d4 bleed (or 1d6 bleed if the target is an animal)." */
export function readFollowupBleed(text:string,strikes:readonly string[]):{weapon:string;formula:string;trait?:string;traitFormula?:string}|undefined{
 const said=/^If the [\w -]+['’]s last action was a successful ([\w ]+?) Strike, [^.]+\. The target takes @Damage\[(\d+d\d+)\[bleed\]\](?: \(or @Damage\[(\d+d\d+)\[bleed\]\] if the target is an? ([a-z]+)\))?\.$/.exec(text.replace(/\s+/g,' ').trim());
 const weapon=said&&named(said[1],strikes);
 return said&&weapon?{weapon,formula:said[2],...(said[3]&&said[4]?{trait:said[4],traitFormula:said[3]}:{})}:undefined;
}
/** "A gnagrif ignores difficult terrain caused by rocks or rubble, including squares affected by their Stomp Around." */
export const readRubbleStride=(text:string):boolean=>/^An? [\w -]+ ignores difficult terrain caused by rocks or rubble(?:, including squares affected by their [\w ]+)?\.$/.test(text.replace(/\s+/g,' ').trim());
/** "While within the guild or presiding over guild business, the guildmaster gains a +2 circumstance bonus to weapon attack rolls and deals an additional 2d6 damage on a successful weapon attack." */
export function readGuildDuty(text:string,rules:readonly unknown[]):{attack:number;formula:string}|undefined{
 const said=/^While within the guild or presiding over guild business, the [\w ]+ gains a \+(\d) circumstance bonus to weapon attack rolls and deals an additional (\d+)(d\d+) damage on a successful weapon attack\.$/.exec(text.replace(/\s+/g,' ').trim());
 const [toggle,bonus,dice]=rules as readonly (Rule&{type?:unknown;diceNumber?:unknown;dieSize?:unknown})[],on=JSON.stringify([toggle?.option]);
 return said&&rules.length===3&&toggle.key==='RollOption'&&toggle.toggleable===true&&bonus.key==='FlatModifier'&&bonus.type==='circumstance'&&bonus.selector==='attack'&&bonus.value===Number(said[1])&&JSON.stringify(bonus.predicate)===on&&
  dice.key==='DamageDice'&&dice.selector==='weapon-damage'&&dice.diceNumber===Number(said[2])&&dice.dieSize===said[3]&&JSON.stringify(dice.predicate)===on?{attack:Number(said[1]),formula:said[2]+said[3]}:undefined;
}
/** A leader's call: "themself and all orc allies within 60 feet a +1 status bonus to attack and damage rolls until the start of the …'s next turn." */
export function readRally(text:string):{value:number;rangeFt:number;members:string}|undefined{
 const said=/^[^.@\d]+ themself and all ([a-z-]+?)(?:-member)? allies within (?:@Template\[emanation\|distance:(\d+)\]\{\2 feet\}|(\d+) feet)(?: who can hear them)?(?:, granting them)? a \+(\d) status bonus to attack(?: rolls)? and damage rolls until the start of the [\w ]+['’]s next turn\.(?: Effect: [\w ]+(?: \([\w ]+\))?)?$/.exec(text.replace(/\s+/g,' ').trim());
 return said?{value:Number(said[4]),rangeFt:Number(said[2]??said[3]),members:said[1]}:undefined;
}
/** Oozes: what cuts them in two, and the Hit Points they need for it. */
export function readSplit(text:string):{types:string[];minHp:number}|undefined{
 const s=text.replace(/\s+/g,' ').trim(),alike='it splits into two identical (?:oozes|slimes),? (?:each )?with half the original[\'’]s (?:HP|Hit Points)\\. One [\\w ]+ is in the same space as the original, and the other (?:is|appears) in an adjacent,? unoccupied space\\. If no adjacent space is unoccupied, ';
 const said=new RegExp("^Whenever an? [\\w ]+ would take (\\w+) damage \\(if it weren['’]t immune\\) and has at least (\\d+) (?:HP|Hit Points), "+alike+"move smaller creatures and objects out of the way to make a space or the split is canceled at the GM['’]s discretion\\.$").exec(s);
 const hit=new RegExp('^When an? [\\w ]+ that has (\\d+) or more HP is hit by an attack that would deal (\\w+) or (\\w+) damage, '+alike+'it automatically pushes creatures and objects out of the way to fill a space \\(the GM decides if an object or creature is too big or sturdy to push\\)\\.$').exec(s);
 return said?{types:[said[1]],minHp:Number(said[2])}:hit?{types:[hit[2],hit[3]],minHp:Number(hit[1])}:undefined;
}
/** "After the golem casts a holy spell, their Strikes deal an additional 1d8 spirit damage and gain the divine and holy traits." */
export function readAfterHolyCast(text:string,rules:readonly unknown[]):{formula:string;type:string;traits:string[]}|undefined{
 const said=/^After the ([\w' -]+) casts a holy spell, (?:their|its) Strikes deal an additional (\d)(d\d+) ([a-z]+) damage and gain the ([a-z]+ and [a-z]+) traits\. These benefits last until the end of the \1['’]s next turn\.$/.exec(text.replace(/\s+/g,' ').trim()),dice=rules.filter(r=>(r as {key?:unknown}).key==='DamageDice') as {diceNumber?:unknown;dieSize?:unknown;damageType?:unknown}[];
 return said&&dice.length===1&&dice[0].diceNumber===Number(said[2])&&dice[0].dieSize===said[3]&&dice[0].damageType===said[4]?{formula:said[2]+said[3],type:said[4],traits:said[5].split(' and ')}:undefined;
}
/** "The lion Strides and makes a Strike at the end of that movement": with whichever
 * of its melee Strikes deals the most damage. `strikes` are its own, by average damage. */
export function readPounce(text:string,strikes:readonly {name:string;average:number}[]):{weapon:string;any:true;unplayed:string[]}|undefined{
 const said=/^The [\w ]+ Strides (?:and|and then) makes a (talon )?Strike(?: at the end of that movement)?\. (If (?:the [\w ]+|it) began this action Hidden, (?:it|they) remains? hidden until after (?:this ability['’]s Strike|the ability['’]s Strike|the attack|the Strike)\.)$/.exec(text.replace(/\s+/g,' ').trim());
 const own=strikes.filter(s=>!said?.[1]||s.name.toLowerCase()===said[1].trim()),best=[...own].sort((a,b)=>b.average-a.average)[0];
 return said&&best&&strikes.filter(s=>s.name===best.name).length===1?{weapon:best.name,any:true,unplayed:[said[2]]}:undefined;
}
/** "Trigger The dragon is critically hit with a weapon or unarmed attack": a flat check that softens the blow. */
export function readCriticalWard(text:string):{dc:number}|undefined{
 const said=/^Trigger The ([\w -]+) is critically hit with a weapon or unarmed attack[;.]? Effect (?:[^.@\d]+\. )?The \1 attempts a @Check\[flat\|dc:(\d+)\]\. On a success, the triggering attack becomes a normal hit\.$/.exec(text.replace(/\s+/g,' ').trim());
 return said?{dc:Number(said[2])}:undefined;
}
/** "DC 22 Reflex, 4d6 acid damage, Escape DC 22, Rupture 15", and the glossary's own rule for the rest. */
export function readEngulf(html:string):{dc:number;formula:string;type:string;escape:number;rupture:number;unplayed:string[]}|undefined{
 const said=/^@Check\[reflex\|dc:(\d+)[^\]]*\], @Damage\[\(?(\d+d(?:4|6|8|10|12))\)?\[([a-z]+)\]\] damage, \[\[\/act escape dc=(\d+)\]\], Rupture (\d+)\s*@Localize\[PF2E\.NPC\.Abilities\.Glossary\.Engulf\]$/.exec(html.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim());
 return said?{dc:Number(said[1]),formula:said[2],type:said[3],escape:Number(said[4]),rupture:Number(said[5]),unplayed:['One that is pushed along in front.']}:undefined;
}
/** "A chimera gains 2 extra reactions each round that it can use only to make Reactive Strikes. It must use a different head for each reaction …" */
export function readExtraReactions(text:string,strikes:readonly string[]):{count:number;heads:string[];unplayed:string[]}|undefined{
 const said=/^An? [\w -]+ gains (an|\d) extra reactions? each round that it can use only to make (?:a )?Reactive Strikes?\. It must use a different head for each (?:reaction|one it attempts), and it can['’]t (?:use more than one on|make more than one Reactive Strike for) the same triggering action\.( If it loses one of its heads, it also loses one of these extra reactions\.)?$/.exec(text.replace(/\s+/g,' ').trim());
 const count=said?.[1]==='an'?1:Number(said?.[1]),named=strikes.filter(s=>/\b(?:jaws|horns?|beak|fangs|maw)$/i.test(s)),heads=named.length===1?[]:named;
 // One reaction of its own, and one for every other head.
 return said&&count>0&&(heads.length?heads.length===count+1:named.length===1&&count===1)?{count,heads,unplayed:said[2]?[said[2].trim()]:[]}:undefined;
}
/** "Each time an adjacent creature deals slashing or piercing damage to the brimorak, the attacker is sprayed with …" */
export function readWoundSpray(text:string):{always:true;trigger:string[];save:string;dc:number;formula:string;type:string}|undefined{
 const said=/^Each time an adjacent creature deals ([a-z]+) or ([a-z]+) damage to the ([\w -]+), the attacker is sprayed with the \3['’]s [\w ]+, which deals @Damage\[(\d+d\d+)\[([a-z]+)\]\] damage \(@Check\[(fortitude|reflex|will)\|dc:(\d+)\|basic\] save\)\.$/.exec(text.replace(/\s+/g,' ').trim());
 return said?{always:true,trigger:[said[1],said[2]],save:said[6],dc:Number(said[7]),formula:said[4],type:said[5]}:undefined;
}
/** "Strides and then makes a shield bash Strike. If the attack hits, the target is pushed 10 feet." */
export function readStrideStrike(text:string,strikes:readonly string[],rules:readonly unknown[]=[]):{weapon:string;damageBonus?:number;pushFt?:number}|undefined{
 const said=new RegExp('^(?:'+who+") Strides(?: or Climbs)?(?:,| and|,? and then|, then) makes? an? ([\\w ]+?) Strike(?: with a \\+(\\d) circumstance bonus to damage)?\\.(?: If the (?:attack|[Ss]trike) hits, (?:the target is pushed|(?:the|an?) [\\w' -]+? automatically pushes the target) (\\d+) feet\\.)?$").exec(text.replace(/\s+/g,' ').trim());
 const weapon=said&&named(said[1],strikes),bonus=Number(said?.[2]??0);
 // Foundry's switch for the bonus must name the same Strike and number.
 const [toggle,modifier]=rules as readonly (Rule&{type?:unknown})[],told=!rules.length||rules.length===2&&bonus>0&&toggle.key==='RollOption'&&toggle.toggleable===true&&modifier.key==='FlatModifier'&&modifier.type==='circumstance'&&modifier.value===bonus&&
  modifier.selector===weapon?.toLowerCase().replace(/\s+/g,'-')+'-damage'&&JSON.stringify(modifier.predicate)===JSON.stringify([toggle.option]);
 return weapon&&told?{weapon,...(said[2]?{damageBonus:Number(said[2])}:{}),...(said[3]?{pushFt:Number(said[3])}:{})}:undefined;
}
/** What scoring a critical hit with any Strike makes ready again. A creature
 * may regain a spell slot instead when its stat block prints one pool of them. */
export function readCriticalRecharge(text:string,abilities:readonly string[],rules:readonly unknown[]=[],slots?:SpellSlots):{ability:string;slots?:SpellSlots;unplayed:string[]}|undefined{
 const s=text.replace(/\s+/g,' ').trim();
 // Foundry only shows a note on a critical hit.
 const [note]=rules as readonly Rule[];
 if(rules.length&&(rules.length>1||note.key!=='Note'||note.selector!=='strike-attack-roll'||JSON.stringify(note.outcome)!=='["criticalSuccess"]'))return;
 const plain=/^The \w+ recharges their ([\w ]+) whenever they score a critical hit with a Strike\.$/.exec(s)??/^When(?:ever)? the \w+ scores a critical hit with a Strike, they recharge (?:their )?([\w ]+)\.$/.exec(s);
 const either=/^Whenever they score a critical hit with a Strike, the \w+ chooses to either recharge ([\w ]+?) (or regain [\w ]+)\.$/.exec(s);
 const ability=(plain??either)?.[1];
 return ability&&abilities.filter(a=>a===ability).length===1?{ability,...(either&&slots?{slots}:{}),unplayed:either&&!slots?[either[2]]:[]}:undefined;
}
/** A spontaneous caster's one pool of slots, all of one rank, and what it can cast from them. */
export function readSpellSlots(items:readonly SourceDoc[]):SpellSlots|undefined{
 const entries=items.filter(i=>i.type==='spellcastingEntry'&&i.system.prepared?.value==='spontaneous');
 if(entries.length!==1)return;
 const [entry]=entries,{spelldc,tradition}=entry.system,pools=Object.entries((entry.system.slots??{}) as Record<string,{max?:number}>).filter(([k,v])=>k!=='slot0'&&v.max);
 const rank=Number(/^slot(\d+)$/.exec(pools[0]?.[0]??'')?.[1]),count=pools[0]?.[1].max;
 if(pools.length!==1||!Number.isSafeInteger(rank)||!Number.isSafeInteger(count)||!Number.isSafeInteger(spelldc?.dc)||!Number.isSafeInteger(spelldc?.value)||!['arcane','divine','occult','primal'].includes(tradition?.value))return;
 const spells=items.flatMap(i=>{
  const id=/^Compendium\.pf2e\.spells-srd\.Item\.(\w+)$/.exec((i as {sourceIdReference?:string}).sourceIdReference??'')?.[1],at=i.system.location;
  return i.type==='spell'&&id&&at?.value===entry.sourceId&&(at.heightenedLevel??i.system.level?.value)===rank&&!i.system.traits?.value?.includes('cantrip')?[{name:i.name,itemId:i.sourceId,spellSourceId:'spells:'+id}]:[];
 });
 return spells.length?{entryId:entry.sourceId,rank,count:count!,dc:spelldc.dc,attack:spelldc.value,tradition:tradition.value,spells}:undefined;
}

/** Extra damage on a Strike made right after casting a spell (Addling Strike).
 * Foundry's own die must be the one the sentence states. */
export function readAfterCast(text:string,rules:readonly unknown[]):{formula:string;type:string;trait:string}|undefined{
 const said=/^Requirements The [\w' -]+['’]s most recent action was to Cast a Spell Effect The [\w' -]+ Strikes\. This Strike gains the ([a-z]+) trait and deals an additional (\d)(d\d+) ([a-z]+) damage\.$/.exec(text.replace(/\s+/g,' ').trim()),dice=rules.filter(r=>(r as {key?:unknown}).key==='DamageDice') as {diceNumber?:unknown;dieSize?:unknown;damageType?:unknown}[];
 return said&&dice.length===1&&dice[0].diceNumber===Number(said[2])&&dice[0].dieSize===said[3]&&dice[0].damageType===said[4]?{formula:said[2]+said[3],type:said[4],trait:said[1]}:undefined;
}
