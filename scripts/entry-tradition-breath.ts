// "The chimera's dragon head is linked to one of the traditions of magic, which
// determines the area of its Dragon Breath …". The stat block prints a list and
// leaves the choice open; Foundry's own default settles it. What remains is an
// ordinary breath in the words extract-prose-ir.mjs reads.
import type {SourceDoc} from './compile-entries';
export function readTraditionBreath(item:SourceDoc):{item:SourceDoc;gains:string[];unplayed:string[]}|undefined{
 const sys=item.system as any,rules=(sys.rules??[]) as any[],[choice,...rest]=rules,pick=choice?.selection;
 if(item.type!=='action'||sys.traits?.value?.length||choice?.key!=='RollOption'||!choice.alwaysActive||typeof pick!=='string'||!/-head$/.test(choice.option))return;
 // Every other element only gives the ability the trait of the chosen tradition.
 if(!rest.every(r=>r.key==='ItemAlteration'&&r.mode==='add'&&r.property==='traits'&&r.predicate?.length===2&&r.predicate[0]==='item:slug:'+item.name.toLowerCase().replace(/ /g,'-')&&/^[a-z]+-head:[a-z]+$/.test(String(r.predicate[1]))))return;
 const gains=rest.filter(r=>r.predicate[1]===choice.option+':'+pick).map(r=>String(r.value));
 const html=String(sys.description?.value??'').replace(/\s*\n\s*/g,''),lead=/^<p>The ([\w -]+) breathes a cone or line that deals (\d+d\d+) damage to all creatures in the area \(DC (\d+) basic save of a type indicated below\)\. The \1['’]s [\w ]+ is linked to one of the traditions of magic, which determines the area of its [\w ]+, the type of damage it deals, and the type of save to avoid it\. This ability gains the related traits\.<\/p>(<p>The \1 can['’]t use [\w ]+ again for \[\[\/gmr 1d\d+ #[\w ]+\]\]\{1d\d+ rounds\}\.<\/p>)<ul>(.*)<\/ul>$/.exec(html);
 const rows=lead?.[5].split('</li>').map(r=>/^<li><strong>(\w+)<\/strong> (.*)$/.exec(r.trim())).filter(r=>!!r)??[];
 const own=rows.filter(r=>r[1].toLowerCase()===pick),said=own.length===1?/^(@Template\[(?:line|cone)\|distance:\d+\]) of @Damage\[(\d+d\d+)\[([a-z]+)\][^\]]*\]\{\3\} \((@Check\[[a-z]+\|dc:(\d+)\|basic[^\]]*\])\)$/.exec(own[0][2].trim()):undefined;
 if(!lead||!said||said[2]!==lead[2]||said[5]!==lead[3]||!gains.length)return;
 return {gains,unplayed:['The other traditions of its head: '+rows.filter(r=>r!==own[0]).map(r=>r[1].toLowerCase()).join(', ')+'.'],
  item:{...item,system:{...sys,rules:[],traits:{...sys.traits,value:gains},description:{value:'<p>Each creature in a '+said[1]+' takes @Damage['+said[2]+'['+said[3]+']] damage ('+said[4]+' save).</p>'+lead[4]}}} as SourceDoc};
}
/** "A chimera's dragon head deals an extra 2d6 damage of a type matching the
 * damage dealt by its Dragon Breath." The dice that Foundry adds to that head's
 * Strike for the same default. */
export function readTraditionBite(item:SourceDoc,root:SourceDoc):{type:'DamageDice';data:Record<string,string|number|boolean>;predicate:{all:{option:string}[]}}[]|undefined{
 const text=String(item.system.description?.value??'').replace(/<[^>]*>/g,'').trim(),said=/^A ([\w -]+)['’]s dragon head deals an extra @Damage\[(\d)d(\d+)\[untyped\]\] damage of a type matching the damage dealt by its Dragon Breath\.$/.exec(text);
 const breath=(root.items??[]).filter(i=>i.name==='Dragon Breath'),read=breath.length===1?readTraditionBreath(breath[0]):undefined;
 if(!said||!read)return;
 const pick=(breath[0].system.rules as any[])[0],type=/\[([a-z]+)\]/.exec(String(read.item.system.description?.value).split('@Damage[')[1])?.[1];
 const dice=(item.system.rules as any[]).filter(r=>r.key==='DamageDice'&&JSON.stringify(r.predicate)===JSON.stringify([pick.option+':'+pick.selection])),[own]=dice;
 const strike=(root.items??[]).filter(i=>i.type==='melee'&&i.name.toLowerCase().replace(/ /g,'-')+'-damage'===own?.selector);
 if(!type||dice.length!==1||strike.length!==1||own.damageType!==type||own.diceNumber!==Number(said[2])||own.dieSize!=='d'+said[3])return;
 return [{type:'DamageDice',data:{selector:'strike-damage',count:own.diceNumber,sides:Number(said[3]),type,category:'ordinary',criticalOnly:false},predicate:{all:[{option:'item:slug:'+own.selector.slice(0,-'-damage'.length)}]}}];
}
