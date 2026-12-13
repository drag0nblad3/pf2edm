import type {CharacterSheet,DailyResources,SessionNode} from '../../types/pf2e';
import type {RestClock} from '../restTracking';
import {advanceMinutes} from '../restTracking';
import {canParticipate} from './challengeChecks';
import {ownedArchetypeGrant} from '../rules/imports/archetypeGrants';
import {settleSpiritBond,severSpiritBond,reconcileSpiritBond,type SpiritBondObservation} from '../rules/integration/rivethunSpiritBond';

export type CampaignSpiritSelection={kind:'creature';targetId:string;adjacentAndWilling:true}|{kind:'terrain';currentTerrain:true};
type Scene=Pick<SessionNode,'id'|'type'|'location'>;
export function spiritBondSceneAllowed(scene:Scene,availability:string){
 return ['exploration','hub','conversation'].includes(scene.type)&&availability!=='none';
}
export function campaignSpiritOwners(party:readonly CharacterSheet[]){
 return party.filter(p=>canParticipate(p)&&!!ownedArchetypeGrant({...p,side:'pc'},'emissary'));
}
export function terrainSpiritId(sessionId:string,sceneId:string){
 return JSON.stringify(['campaign-terrain',sessionId,sceneId]);
}
/** Abstract exploration maps represent the whole party with one token.
 * Adjacency and willingness are explicit table confirmations; the activity
 * controller independently owns the selected roster, scene and game clock. */
export function planCampaignSpiritBond(input:{party:readonly CharacterSheet[];ownerId:string;selection:CampaignSpiritSelection;sessionId:string;scene:Scene;availability:string;clock:RestClock;nowSeconds:number|undefined}):
 {ownerId:string;daily:DailyResources;clock:RestClock;note:string}|undefined{
 const {party,ownerId,selection,sessionId,scene,availability,clock,nowSeconds}=input;
 if(!spiritBondSceneAllowed(scene,availability)||!sessionId||!scene.id||typeof nowSeconds!=='number'||!Number.isSafeInteger(nowSeconds)||nowSeconds<0||
    new Set(party.map(p=>p.id)).size!==party.length)return;
 const owner=campaignSpiritOwners(party).find(p=>p.id===ownerId);
 if(!owner)return;
 let observed:SpiritBondObservation,label:string;
 if(selection.kind==='creature'){
  const target=party.find(p=>p.id===selection.targetId&&p.id!==owner.id&&canParticipate(p));
  if(!target||selection.adjacentAndWilling!==true)return;
  observed={kind:'creature',targetId:target.id,distanceFt:5,willing:true};
  label=target.name;
 }else if(selection.kind==='terrain'&&selection.currentTerrain===true&&scene.location.trim()){
  observed={kind:'terrain',targetId:terrainSpiritId(sessionId,scene.id),distanceFt:0,currentTerrain:true};
  label=scene.location;
 }else return;
 const note=owner.name+' bonds with the spirit of '+label+' (10 min).';
 let end:RestClock;
 try{end=advanceMinutes(clock,10,note);}catch{return;}
 const daily=settleSpiritBond(owner,{day:clock.day,nowSeconds},{day:end.day,nowSeconds:nowSeconds+600},observed,observed);
 return daily?{ownerId,daily,clock:end,note}:undefined;
}
/** Voluntary dismissal, or explicit confirmation of actual separation.
 * Unknown/estimated travel distance cannot automatically sever a bond. */
export function planCampaignSpiritSeverance(owner:CharacterSheet,mode:'voluntary'|'separated',clock:RestClock,nowSeconds:number|undefined):DailyResources|undefined{
 if(!campaignSpiritOwners([owner]).length||!owner.daily?.rivethunSpiritBond)return;
 if(mode==='voluntary')return severSpiritBond(owner);
 if(mode!=='separated'||typeof nowSeconds!=='number'||!Number.isSafeInteger(nowSeconds)||nowSeconds<0)return;
 const bond=owner.daily.rivethunSpiritBond;
 return reconcileSpiritBond(owner,{day:clock.day,nowSeconds},{kind:bond.kind,targetId:bond.targetId,distanceFt:5281});
}
