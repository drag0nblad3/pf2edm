import type {CampaignState,CampaignVaultItem,CharacterSheet} from '../../../types/pf2e';
import {ICONIC_LEVEL_CAP} from '../../iconicLevelPlans';
import type {AdventurePathModule,SubsystemActionResult} from './types';

const LEVEL_XP=1000;
type Chapters=AdventurePathModule['sessions'];

/** XP a character can still gain between chapters without passing the level
 * limit of any chapter left to play, counting the XP those chapters award.
 * Campus work can be repeated; without this a party could outlevel the story
 * and be refused entry to its next session. */
export function subsystemXpHeadroom(pc:Pick<CharacterSheet,'level'|'xp'>,campaign:Pick<CampaignState,'completedSessions'>,sessions:Chapters):number{
  if(pc.level>=ICONIC_LEVEL_CAP)return 0;
  const completed=new Set(campaign.completedSessions.map(record=>record.sessionNumber));
  const remaining=[...(sessions??[])].filter(s=>!completed.has(s.sessionNumber)).sort((a,b)=>a.sessionNumber-b.sessionNumber);
  const progress=pc.level*LEVEL_XP+pc.xp;
  let headroom=Infinity,storyXp=0;
  for(const session of remaining){
    if(session.levelRange.max<ICONIC_LEVEL_CAP)
      headroom=Math.min(headroom,(session.levelRange.max+1)*LEVEL_XP-1-storyXp-progress);
    storyXp+=session.advancementXp??LEVEL_XP;
  }
  return Math.max(0,headroom);
}

/** Apply everything a subsystem action hands out besides its own state, and
 * say what the party actually received. */
export function applySubsystemRewards<TState extends Record<string,unknown>>(
  module:AdventurePathModule<TState>,campaign:CampaignState,subsystemId:string,outcome:SubsystemActionResult<TState>,
):{campaign:CampaignState;notes:string[]}{
  const notes:string[]=[];
  let next=campaign;
  const award=Math.max(0,Math.floor(outcome.xpAwarded??0));
  if(award){
    const gains:number[]=[];
    next={...next,roster:next.roster.map(pc=>{
      if(!next.activePartyIds.includes(pc.id))return pc;
      const gain=Math.min(award,subsystemXpHeadroom(pc,next,module.sessions));
      gains.push(gain);
      if(!gain)return pc;
      const xp=pc.xp+gain;
      return {...pc,xp,pendingLevelUp:pc.pendingLevelUp||xp>=LEVEL_XP};
    })};
    const most=Math.max(0,...gains);
    if(gains.length)notes.push(!most?'No XP: the party is as experienced as its next chapters allow.':
      gains.every(g=>g===award)?`Each party member gains ${award} XP.`:
      `The party gains up to ${most} XP, held to the level limit of the chapters ahead.`);
  }
  if(outcome.itemsGranted?.length){
    const originSession=Math.max(0,...campaign.completedSessions.map(record=>record.sessionNumber))+1;
    const used=new Set((next.vaultItems??[]).map(item=>item.id));
    const granted=outcome.itemsGranted.map((item):CampaignVaultItem=>{
      let serial=1;
      while(used.has(`ap-${subsystemId}-${serial}`))serial++;
      const id=`ap-${subsystemId}-${serial}`;
      used.add(id);
      return {...item,id,originSession};
    });
    next={...next,vaultItems:[...(next.vaultItems??[]),...granted]};
    notes.push(`Added to the party vault: ${granted.map(i=>(i.quantity??1)>1?`${i.name} ×${i.quantity}`:i.name).join(', ')}.`);
  }
  return {campaign:next,notes};
}
