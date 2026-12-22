// Closed grammar for the bestiary's maneuver abilities: Grab, Knockdown, Push
// and their Improved versions. The whole glossary text must match.
import {triggerOptions as o} from '../src/lib/rules/core/triggerOptions.mjs';
const checks=['grapple','trip','shove'];
/** What the glossary text states, or undefined. `free` is set by a Trigger line
 * in place of a Requirements line.
 * @param {string} text @param {string} name
 * @returns {{free:boolean,triggers:any[],effects:any[]}|undefined} */
export function parseManeuver(text,name){
 const own=name.toLowerCase(),line=text.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
 const head=new RegExp("^(trigger|requirements) the monster's last action was a successful strike that lists "+own+" in its damage entry(, or the monster has a creature grabbed or restrained)? effect (.+)$").exec(line);
 if(!head)return;
 const free=head[1]==='trigger',holds=!!head[2],[attempt,penalty,extra,...rest]=head[3].replace(/\.$/,'').split('. ');
 const made=/^(if used after a strike, )?the monster attempts to \[\[\/act ([a-z]+)\]\] the creature( using the body part it attacked with)?( as a free action)?$/.exec(attempt);
 if(!made||rest.length||!checks.includes(made[2])||!!made[1]!==holds||!!made[3]!==holds||made[4]&&!free||
  !/^this attempt neither applies nor counts toward the (?:creature|monster)'s multiple attack penalty$/.test(penalty??''))return;
 const check=made[2],extend='the monster can instead use '+own+(free?' as an action':'')+" and choose one creature it's grabbing or restraining with an appendage that has "+own+" to automatically extend that condition to the end of the monster's next turn";
 const listed='if '+own+' lists a distance, change the distance the creature is pushed on a success to that distance';
 if(extra!==(check==='grapple'?extend:check==='shove'?listed:undefined)||holds!==(check==='grapple'))return;
 return {free,triggers:free?[{event:'check.degree',predicate:{all:[{option:o.self},{option:o.attack},{option:o.listedAbility},{option:o.hit}]}}]:[],
  effects:[{id:'maneuver',type:'strike.maneuver',data:{target:'struck-creature',after:'strike-listing-this',check,attackPenalty:'separate',
   ...(check==='grapple'?{extendsHold:'end-of-next-turn'}:check==='shove'?{distanceFt:5}:{})}}]};
}
/** The distance an ability's name lists after the glossary name, such as
 * "Push 10 feet". 0 when it lists none, undefined when it says anything else.
 * @param {string} rest */
export const listedDistance=rest=>rest===''?0:Number(/^ ([1-9]\d*) feet$/i.exec(rest)?.[1])||undefined;
