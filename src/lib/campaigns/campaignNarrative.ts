import type {CampaignState,KnownNpcRecord} from '../../types/pf2e';
import {campaignFlagMetadata} from '../../data/campaigns/definitions';

/** Only authored relationship consequences, once per newly earned flag.
 * Recognition belongs to participants in that chapter, not every roster member.
 * A recognition entry records the earned consequence, not an invented meeting. */
export function settleNarrativeFlags(campaign:CampaignState,flags:readonly string[],partyIds:readonly string[]){
 const npcs=campaign.knownNpcs.map(n=>({...n,recognizedCharacters:{...n.recognizedCharacters}}));
 const members=new Set(campaign.roster.filter(pc=>partyIds.includes(pc.id)).map(pc=>pc.id));
 const changed=new Set<string>();
 for(const flag of new Set(flags)){
  if(campaign.worldFlags.includes(flag))continue;
  const meta=campaignFlagMetadata(campaign,flag);
  for(const update of meta?.npcUpdates??[]){
   let npc=npcs.find(n=>n.id===update.npcId);
   if(!npc&&update.addNpcIfMissing){
    npc={...update.addNpcIfMissing,recognizedCharacters:{}};
    npcs.push(npc);
    changed.add(npc.id);
   }
   if(!npc)continue;
   if(update.newAttitude&&npc.attitude!==update.newAttitude){npc.attitude=update.newAttitude;changed.add(npc.id);}
   if(update.note&&!npc.summary.includes(update.note)){npc.summary=[npc.summary,update.note].filter(Boolean).join(' ');changed.add(npc.id);}
   for(const id of members){
    const recognition=update.note??meta!.title;
    const prior=npc.recognizedCharacters[id];
    if(!prior?.includes(recognition)){
     npc.recognizedCharacters[id]=[prior,recognition].filter(Boolean).join(' ');
     changed.add(npc.id);
    }
   }
  }
 }
 return {npcs,ties:npcs.filter(n=>changed.has(n.id)).map(n=>n.name+' ('+n.attitude+')')};
}
