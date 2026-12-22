// A drink that lends its user a save activity for a while: an "Energy Breath"
// or a breath of gas. The activity itself is read by the same reader as a
// creature's, from its area, save, damage and recharge tags.
import type {Json} from '../src/lib/rules/core/contracts';
import {readSaveActivity} from './extract-prose-ir.mjs';
import {describes,saysMechanics} from './entry-linked-effect';

interface Item {readonly name:string;readonly system:Readonly<Record<string,any>>} // eslint-disable-line @typescript-eslint/no-explicit-any
export interface GrantedActivity {readonly seconds:number;readonly name:string;readonly data:Readonly<Record<string,Json>>}
const units:Readonly<Record<string,number>>={round:6,minute:60,hour:3600};
const span='for ([1-9]\\d*) (round|minute|hour)s?';
const visible=(html:string)=>html.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').replace(/ ([.,;])/g,'$1').trim();
/** Splits "You gain the X action for 1 hour" from the action it names, or a
 * sentence that lends one action from the sentences that describe it. */
function split(item:Item,html:string):{name:string;actions:number;traits:string[];seconds:number;before:string;activity:string}|undefined{
 const block=/<p>\s*<strong>([A-Z][\w' -]+)<\/strong>\s*<span class="action-glyph">([1-3])<\/span>\s*(?:\(([a-z, ]+)\))?/.exec(html);
 if(block){
  const intro=visible(html.slice(0,block.index)),given=new RegExp('\\b(?:grants you|you gain) the '+block[1]+' action '+span,'i').exec(intro);
  return given?{name:block[1],actions:Number(block[2]),traits:block[3]?.split(/, ?/)??[],seconds:Number(given[1])*units[given[2]],
   before:intro.replace(given[0],' ').replace(/ after you imbibe (?:the|this) concoction\./,'.'),activity:'<p>'+html.slice(block.index+block[0].length)}:undefined;
 }
 const lent=/\bFor ([1-9]\d*) (round|minute|hour)s? after you drink (?:it|the potion), you can (use a single action to )?(?=breathe out )/.exec(html);
 if(!lent)return;
 const uses=' Exhaling this dragon breath uses a single action.',rest=html.slice(lent.index+lent[0].length);
 if(!lent[3]&&!rest.includes(uses))return;
 return {name:item.name,actions:1,traits:[],seconds:Number(lent[1])*units[lent[2]],before:visible(html.slice(0,lent.index)),activity:'<p>You '+(lent[3]?rest:rest.replace(uses,''))};
}
/** The whole text or nothing. `html` is what follows the Activate line, without
 * the link to the item's own effect. */
export function readGrantedActivity(item:Item,html:string):GrantedActivity|{refused:string}{
 const part=split(item,html);
 if(!part)return {refused:'no lent action'};
 const unread=part.before.split(/(?<=\.)\s+/).filter(Boolean).find(s=>!describes(s)&&saysMechanics(s));
 if(unread)return {refused:'unread: '+unread};
 const own=((item.system.traits?.value??[]) as string[]).filter(t=>!['consumable','potion','elixir','alchemical'].includes(t));
 const read=readSaveActivity({type:'action',name:part.name,system:{actionType:{value:'action'},actions:{value:part.actions},traits:{value:[...new Set([...own,...part.traits])]},description:{value:part.activity.replace(/\bcloud of poison\b/g,'cloud')}}},undefined);
 return read.mechanics?{seconds:part.seconds,name:part.name,data:read.mechanics as unknown as Readonly<Record<string,Json>>}:{refused:String(read.reason)};
}
