import type {CompanionProfile} from '../types/pf2e';
import {parseCompanionSpriteUri} from '../data/companionSpriteMetadata';

/** Generated preview IDs change on rebuild. Use kind, subtype and occurrence instead. */
export function builderCompanionArtKeys(companions:readonly CompanionProfile[]):string[]{
 const counts=new Map<string,number>();
 return companions.map(comp=>{
  const base=JSON.stringify([comp.kind,comp.subtype,Boolean(comp.constructPrototype)]);
  const count=counts.get(base)??0;
  counts.set(base,count+1);
  return JSON.stringify([base,count]);
 });
}

export function applyBuilderCompanionArt(companions:CompanionProfile[],choices?:Readonly<Record<string,string>>):CompanionProfile[]{
 const keys=builderCompanionArtKeys(companions);
 return companions.map((comp,i)=>{
  const url=choices?.[keys[i]];
  return parseCompanionSpriteUri(url)?{...comp,portraitUrl:url,companionSpriteOverride:true}:comp;
 });
}
