import type {CampaignActPlan} from '../../types/pf2e';
import type {AdventurePathModule,AdventurePathTheme} from '../campaigns/apFramework/types';
import {getAdventurePathModule,registerAdventurePathModule} from '../campaigns/apFramework/registry';
import {loadLiveCampaigns,type LiveCampaign} from './campaign';
import {getLiveCampaignExtension} from './extensions';
import './sunboughExtension';
import {freshModuleState,isLiveModuleState,type LiveModuleState} from './rewards';

export const LIVE_DM_MODE='live-dm';
const THEME:Omit<AdventurePathTheme,'id'>={mood:'Told live by an AI Dungeon Master',colorScheme:'dark',
  palette:{canvas:'#11141B',surface:'#1A1F2B',surfaceElevated:'#1F2636',border:'#2E3546',textPrimary:'#F3F4F6',textMuted:'#9CA3AF',accent:'#D4A24C',accentContrast:'#11141B',danger:'#E26A66',success:'#62C38E',warning:'#E5B85C'},
  typography:{displayFont:'Cinzel, serif',bodyFont:'Plus Jakarta Sans, sans-serif',monoFont:'JetBrains Mono, monospace'}};
/** A live campaign takes its place beside the Adventure Paths: its own saves, roster, treasury, vault, shop and downtime. */
export function liveModule(c:LiveCampaign):AdventurePathModule<LiveModuleState> {
  const base:AdventurePathModule<LiveModuleState>={id:c.id,title:c.title,subtitle:'A campaign run by a live AI Dungeon Master',levelRange:c.levelRange,startingLevel:c.levelRange.min,startingTreasuryGp:c.startingGold??24,
    hubName:'Live DM campaign',patronName:'Your Dungeon Master',overarchingPlot:c.premise,theme:{id:c.id,...THEME},
    terminology:{hubLabel:'Camp',patronLabel:'Dungeon Master',partyLabel:'Party',chapterLabel:'Arc',chronicleLabel:'Journal'},
    // Titles only: an arc's goal would tell the player where the story is going.
    roadmap:c.arcs.map((a,i):CampaignActPlan=>({actNumber:i+1,title:a.title,levelBand:a.levels.min===a.levels.max?`Level ${a.levels.min}`:`Levels ${a.levels.min}–${a.levels.max}`,region:'',summary:'',chapters:[]})),
    worldFlags:{},knownNpcs:[],stateLifecycle:{schemaVersion:1,createInitialState:freshModuleState,validateState:isLiveModuleState},
    customModes:[{id:LIVE_DM_MODE,label:'Live DM',description:'Play with the AI Dungeon Master'}]};
  return getLiveCampaignExtension(c.id)?.enhanceModule?.(base)??base;
}
let loaded:Map<string,LiveCampaign>|undefined;
export const liveCampaigns=()=>loaded??=new Map(loadLiveCampaigns().map(c=>[c.id,c]));
export function registerLiveCampaigns():void {for(const c of liveCampaigns().values())if(!getAdventurePathModule(c.id))registerAdventurePathModule(liveModule(c));}
export const isLiveCampaign=(definitionId?:string)=>!!getAdventurePathModule(definitionId)?.customModes?.some(m=>m.id===LIVE_DM_MODE);
