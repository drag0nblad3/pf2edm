import type {AdventurePathModule,AdventurePathSubsystem} from '../campaigns/apFramework/types';
import {compileEncounterSpec} from '../campaigns/apFramework/compiler';
import type {CampaignState,CombatEncounterData} from '../../types/pf2e';
import {
  ACADEMY_BRANCHES,
  BRANCH_BENEFITS_BY_LEVEL,
  PEER_STUDENTS,
  academiaSubsystem,
  campusLifeSubsystem,
  createInitialSunboughState,
  isValidSunboughState,
  peerBondsSubsystem,
} from '../../data/campaigns/sunbough/academia';
import {
  HOUSE_APPROACH_SPECS,
  deriveSunboughCampaignPhase,
  ensureEthos,
  getSunboughSeason,
} from '../../data/campaigns/sunbough/campusRuntime';
import {SUNBOUGH_BOOK1_ENCOUNTERS} from '../../data/campaigns/sunbough/encounters';
import {adjustSunboughEncounter} from '../../data/campaigns/sunbough/encounterConsequences';
import {SILVER_CHIMING_BELL} from '../../data/campaigns/sunbough/quartermaster';
import type {AcademyBranchId,SunboughApState} from '../../data/campaigns/sunbough/types';
import type {CampaignRun} from './campaign';
import {registerLiveCampaignExtension,type LiveCampaignExtension} from './extensions';
import {isLiveModuleState,type LiveModuleState} from './rewards';
import type {SlashCustomCommand} from './slashCommands';

export const SUNBOUGH_BOOK1_LIVE_ID='sunbough-book1';

type SunboughLiveState=SunboughApState&LiveModuleState;

const BOOK1_BY_ID=new Map(SUNBOUGH_BOOK1_ENCOUNTERS.map(e=>[e.id,e]));

const branchName=(id?:AcademyBranchId)=>ACADEMY_BRANCHES.find(b=>b.id===id)?.name??id??'Unenrolled';

function readSunboughState(campaign:CampaignState|undefined):SunboughApState {
  return isValidSunboughState(campaign?.apModuleState)?campaign.apModuleState:createInitialSunboughState();
}

function syntheticCampaign(campaign:CampaignState|undefined,run:CampaignRun,state:SunboughApState):CampaignState {
  if(campaign)return campaign;
  return {
    id:run.run,
    campaignDefinitionId:SUNBOUGH_BOOK1_LIVE_ID,
    campaignTitle:'Strength of Thousands — Book 1: Kindled Magic',
    roster:[...run.party],
    activePartyIds:run.party.map(p=>p.id),
    treasuryGp:24,
    vaultItems:[],
    worldFlags:[...run.clues],
    apModuleState:state,
  } as unknown as CampaignState;
}

function flagsFor(campaign:CampaignState|undefined,run:CampaignRun):ReadonlySet<string> {
  return new Set([...(campaign?.worldFlags??[]),...run.clues,...run.milestones]);
}

function formatCampusSummary(campaign:CampaignState|undefined,run:CampaignRun):string {
  const s=readSunboughState(campaign);
  const season=getSunboughSeason(s.academicMonth);
  const phase=deriveSunboughCampaignPhase([...flagsFor(campaign,run)],0,s);
  const approach=HOUSE_APPROACH_SPECS.find(h=>h.branch===s.activeHouseApproach);
  const partner=PEER_STUDENTS.find(p=>p.id===s.activeFieldPartnerId);
  const ethos=ensureEthos(s);
  const ethosLine=`Peacemaker ${ethos.peacemaker}, Archivist ${ethos.archivist}, Protector ${ethos.protector}, Trickster ${ethos.trickster}`;
  const ownsBell=(campaign?.vaultItems??[]).some(i=>i.name===SILVER_CHIMING_BELL&&!i.sold);
  const lines=[
    `${phase.rankTitle} · Year ${s.academicYear}, Month ${s.academicMonth} (${season.name})`,
    `House Approach: ${approach?`${approach.name} (${approach.tacticalSummary})`:'None selected (set in Campus Hub)'}`,
    `Field Partner: ${partner?`${partner.name} (${branchName(partner.branch)})`:'None selected'}`,
    `Ethos: ${ethosLine}`,
  ];
  if(ownsBell)lines.push(`Quartermaster Gear: ${SILVER_CHIMING_BELL} (helps rattle Storage Barn gremlins)`);
  lines.push('Use Home → Campus Hub for Branch enrollment, Study/Cram checks, Spirit Mask crafting, and Peer Favors.');
  return lines.join('\n');
}

function formatBranchesSummary(campaign:CampaignState|undefined,run:CampaignRun):string {
  const s=readSunboughState(campaign);
  const lines=['Magaambya Branches & Study Progress:'];
  for(const pc of run.party){
    const rec=s.characters[pc.id];
    if(!rec?.primaryBranch){
      lines.push(`• ${pc.name}: Unenrolled (choose Primary Branch in Campus Hub)`);
      continue;
    }
    const sec=rec.secondaryBranch?` / ${branchName(rec.secondaryBranch)} L${rec.secondaryLevel??0}`:'';
    const mask=rec.spiritMask?.motif?` · Mask: ${rec.spiritMask.motif}`:'';
    const perks=BRANCH_BENEFITS_BY_LEVEL.filter(b=>b.level<=rec.primaryLevel).slice(-2).map(b=>b.title).join(', ');
    lines.push(`• ${pc.name}: ${branchName(rec.primaryBranch)} L${rec.primaryLevel}${sec}${mask}${perks?` · Perks: ${perks}`:''}`);
  }
  return lines.join('\n');
}

function formatPeersSummary(campaign:CampaignState|undefined):string {
  const s=readSunboughState(campaign);
  const lines=['Spire Dormitory Peers:'];
  for(const peer of PEER_STUDENTS){
    const bond=s.peers[peer.id];
    const tier=bond?.attitude??'Indifferent';
    const favor=bond?.completedFavorIds.includes(peer.campusFavor.id)?'favor done':`favor: ${peer.campusFavor.title}`;
    lines.push(`• ${peer.name} (${branchName(peer.branch)}) — ${tier} · ${favor}`);
  }
  return lines.join('\n');
}

export function buildSunboughPromptContext(campaign:CampaignState|undefined,run:CampaignRun):string {
  const s=readSunboughState(campaign);
  const season=getSunboughSeason(s.academicMonth);
  const approach=HOUSE_APPROACH_SPECS.find(h=>h.branch===s.activeHouseApproach);
  const partner=PEER_STUDENTS.find(p=>p.id===s.activeFieldPartnerId);
  const ownsBell=(campaign?.vaultItems??[]).some(i=>i.name===SILVER_CHIMING_BELL&&!i.sold);
  const heroLines=run.party.map(pc=>{
    const rec=s.characters[pc.id];
    if(!rec?.primaryBranch)return `${pc.name}: unenrolled`;
    const sec=rec.secondaryBranch?`, secondary ${branchName(rec.secondaryBranch)} L${rec.secondaryLevel??0}`:'';
    const mask=rec.spiritMask?.motif?`, mask "${rec.spiritMask.motif}"`:'';
    return `${pc.name}: ${branchName(rec.primaryBranch)} L${rec.primaryLevel}${sec}${mask}`;
  });
  const bonded=PEER_STUDENTS
    .filter(p=>s.peers[p.id]&&(s.peers[p.id].attitude!=='Indifferent'||s.peers[p.id].completedFavorIds.length>0))
    .map(p=>`${p.name} (${s.peers[p.id].attitude}${s.peers[p.id].completedFavorIds.includes(p.campusFavor.id)?', favor done':''})`);
  const lines=[
    'MAGAAMBYA CAMPUS STATE (code-owned: acknowledge branches, mask, and peer bonds in prose; never adjudicate Study/Cram, Branch Levels, Peer Favors, or Mask crafting in chat—point the player to Home → Campus Hub or /campus):',
    `Calendar: Year ${s.academicYear}, Month ${s.academicMonth} (${season.name}).${approach?` Active House Approach: ${approach.name}.`:''}${partner?` Field Partner: ${partner.name}.`:''}${ownsBell?` Carrying ${SILVER_CHIMING_BELL}.`:''}`,
    `Cohort branches: ${heroLines.join('; ')}.`,
  ];
  if(bonded.length)lines.push(`Notable peer bonds: ${bonded.join('; ')}.`);
  return lines.join('\n');
}

function sunboughSlashCommands(campaign:CampaignState|undefined):readonly SlashCustomCommand<CampaignRun>[] {
  return [
    {
      name:'campus',
      usage:'/campus',
      summary:'Show Magaambya calendar, rank, House Approach, Field Partner, and Ethos.',
      run:(_args,{state})=>({state,reply:formatCampusSummary(campaign,state)}),
    },
    {
      name:'branches',
      aliases:['study'],
      usage:'/branches',
      summary:'Show each hero’s Magaambya Primary/Secondary Branch, level, mask, and perks.',
      run:(_args,{state})=>({state,reply:formatBranchesSummary(campaign,state)}),
    },
    {
      name:'peers',
      usage:'/peers',
      summary:'Show all nine Spire Dormitory peers, bond tiers, and Campus Favor status.',
      run:(_args,{state})=>({state,reply:formatPeersSummary(campaign)}),
    },
  ];
}

export const SUNBOUGH_BOOK1_EXTENSION:LiveCampaignExtension={
  campaignId:SUNBOUGH_BOOK1_LIVE_ID,
  enhanceModule(base:AdventurePathModule<LiveModuleState>):AdventurePathModule<LiveModuleState> {
    const subsystems=[
      academiaSubsystem,
      peerBondsSubsystem,
      campusLifeSubsystem,
    ] as unknown as readonly AdventurePathSubsystem<LiveModuleState>[];
    return {
      ...base,
      hubName:'The Magaambya · Campus Hub',
      patronName:'Lore-Keeper Tunde Osei',
      terminology:{
        hubLabel:'Campus Hub',
        patronLabel:'Faculty Mentor',
        partyLabel:'Cohort',
        chapterLabel:'Chapter',
        chronicleLabel:'Academic Chronicle',
      },
      subsystems,
      stateLifecycle:{
        schemaVersion:1,
        createInitialState:():SunboughLiveState=>({...createInitialSunboughState(),receipts:[]}),
        validateState:(v):v is SunboughLiveState=>isValidSunboughState(v)&&isLiveModuleState(v),
      },
      customModes:[
        ...(base.customModes??[]),
        {
          id:'campus-hub',
          label:'Campus Hub',
          description:'Manage Magaambya branches, Study/Cram checks, Peer Bonds, Spirit Masks, and House Approach.',
          replacesDefaultHub:true,
        },
      ],
      adjustEncounter:(campaign,state,encounter,flags)=>
        adjustSunboughEncounter(campaign,isValidSunboughState(state)?state:null,encounter,flags),
    };
  },
  promptContext:(campaign,run)=>buildSunboughPromptContext(campaign,run),
  buildAuthoredEncounter(authoredEncounterId,campaign,run,fightId):CombatEncounterData|null {
    const spec=BOOK1_BY_ID.get(authoredEncounterId);
    if(!spec)return null;
    const state=readSunboughState(campaign);
    const compiled=compileEncounterSpec(spec);
    const adjusted=adjustSunboughEncounter(syntheticCampaign(campaign,run,state),state,compiled,flagsFor(campaign,run));
    return {...adjusted,id:fightId};
  },
  adjustEncounter(campaign,run,encounter):CombatEncounterData {
    const state=readSunboughState(campaign);
    return adjustSunboughEncounter(syntheticCampaign(campaign,run,state),state,encounter,flagsFor(campaign,run));
  },
  slashCommands:(campaign)=>sunboughSlashCommands(campaign),
};

registerLiveCampaignExtension(SUNBOUGH_BOOK1_EXTENSION);
