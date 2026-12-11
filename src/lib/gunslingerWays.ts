import type {ImportedFeat,SkillKey} from '../types/pf2e';

// Pinned Guns & Gears class-feature and action records. Start with the
// two-handed crossbow ways supported by the existing starting gear catalog.
// A granted action is not evidence of its runtime implementation.
const ways={
 'Way of the Sniper':{id:'QWXvksGJhOjXbBqi',skill:'stealth',reload:['Covered Reload','gBhWEy3ToxQeCLQm'],deed:['One Shot, One Kill','Tlrde2xh7AhesXNB']},
 'Way of the Vanguard':{id:'vB0yVFxJVZwalt2g',skill:'athletics',reload:['Clear a Path','tw1KDRPdBAkg5DlS'],deed:['Living Fortification','9MJcQEMVVrmMyGyq']},
} as const satisfies Record<string,{id:string;skill:SkillKey;reload:readonly [string,string];deed:readonly [string,string]}>;
export const GUNSLINGER_WAYS=Object.keys(ways);
export function gunslingerWay(className:string,subclass:string){
 if(className!=='Gunslinger'||!Object.hasOwn(ways,subclass))return undefined;
 return ways[subclass as keyof typeof ways];
}
export function gunslingerWayFeatures(className:string,subclass:string):ImportedFeat[]{
 const way=gunslingerWay(className,subclass);if(!way)return [];
 const record=(name:string,id:string,actions:ImportedFeat['actions']):ImportedFeat=>({
  id:'gunslinger-way:'+id,publishedFeatSourceId:id,name,level:1,category:'Feature',actions,traits:['gunslinger'],
  sourceBook:'Pathfinder Guns & Gears',ruleStatus:'resolved',
  summary:'Source-bound way grant; action execution is not yet automated.',
 });
 return [record(subclass,'class-features:'+way.id,'passive'),
  record(way.reload[0],'actions:'+way.reload[1],1),record(way.deed[0],'actions:'+way.deed[1],'free')];
}
