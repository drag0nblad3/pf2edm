import type {ArchetypeDailyItem,CharacterSheet,Combatant,DailyResources} from '../types/pf2e';
import {ancestryIdentity} from './characterSourceFacts';

/** Fruit Leshy (Player Core): each day one fruit ripens. The leshy or an ally picks
 * it, and a living creature that eats it within the hour regains Hit Points. */
export const FRUIT_LESHY='heritages:L6zfGzLMDLHbZ7VV';
const KEY='leshy-fruit';
type Owner=Pick<Combatant,'playerAncestry'|'playerHeritage'|'daily'>&Partial<Pick<Combatant,'side'|'masterCombatantId'>>;
const isFruitLeshy=(ancestry:string|undefined,heritage:string|undefined)=>ancestryIdentity(ancestry??'')==='leshy'&&ancestryIdentity(heritage??'')==='fruit leshy';
const left=(daily:DailyResources|undefined)=>daily?.archetypeItems?.find(i=>i.key===KEY)?.current??1;
export const fruitDice=(level:number)=>Math.ceil(level/2);
const stock=(level:number):Omit<ArchetypeDailyItem,'current'>=>({key:KEY,label:'Leshy fruit',source:'Fruit Leshy',max:1,note:`Picked and eaten within the hour, it restores ${fruitDice(level)}d8 Hit Points.`});
export const leshyFruitLimit=(pc:Pick<CharacterSheet,'ancestry'|'heritage'|'level'>)=>isFruitLeshy(pc.ancestry,pc.heritage)?[stock(pc.level)]:[];
export const hasRipeFruit=(c:Owner)=>c.side==='pc'&&!c.masterCombatantId&&isFruitLeshy(c.playerAncestry,c.playerHeritage)&&left(c.daily)>0;
export const sheetHasRipeFruit=(pc:Pick<CharacterSheet,'ancestry'|'heritage'|'daily'>,daily:DailyResources|undefined)=>isFruitLeshy(pc.ancestry,pc.heritage)&&left(daily??pc.daily)>0;
/** Spend today's fruit, also for a character whose daily list was never written. */
export function pickRipeFruit(daily:DailyResources|undefined,level=1):DailyResources{
 const items=daily?.archetypeItems??[],mine=items.find(i=>i.key===KEY)??{...stock(level),current:1};
 return {...daily,archetypeItems:[...items.filter(i=>i.key!==KEY),{...mine,current:Math.max(0,mine.current-1)}]};
}
export const isLeshyFruit=(key:string)=>key===KEY;
