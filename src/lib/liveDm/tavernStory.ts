import {compileEncounterSpec} from '../campaigns/apFramework/compiler';
import {FUTURE_SESSION_BATTLEMAPS} from '../../data/battlemapAssets';
import {FULLBODY_TOKEN_ASSETS,NPC_GENERATED_PORTRAITS} from '../../data/tokenAssetCatalog';
import {lookupCreature} from '../bestiary';
import type {Speech} from './speech';
import type {CombatEncounterData,GridTile,TerrainType} from '../../types/pf2e';

/** The story skeleton. The DM improvises around it; what is locked here stays out of the DM's hands until it is earned. */
export type Attitude='hostile'|'unfriendly'|'indifferent'|'friendly'|'helpful';
export const ATTITUDES:readonly Attitude[]=['hostile','unfriendly','indifferent','friendly','helpful'];

export interface StoryNpc {id:string;name:string;role:string;portraitUrl?:string;start:Attitude;voice:string;speech?:Speech;hiddenUntil?:string;willDc?:number;perceptionDc?:number;tags?:string[]}
export const NPCS:readonly StoryNpc[]=[
  {id:'maren',name:'Maren Tull',role:'Keeper of the Tilted Keg',portraitUrl:NPC_GENERATED_PORTRAITS.reliefNera,start:'indifferent',
    voice:'Fifties, freckled, quick with a joke and quicker to change the subject. Gossip, weather, prices, old shipmates. Kind underneath. Her chatter gets shorter and brighter when she is frightened.',
    speech:{length:'talkative',style:'plain',openness:'evasive',mood:'cheerful',quirk:'calls people "love"',sample:['Stew is two coppers, bread is one, and the bread is better.']}},
  {id:'hasp',name:'Corl Hasp',role:'Salvage boss of Gaff Street',portraitUrl:NPC_GENERATED_PORTRAITS.bargePilotOren,start:'unfriendly',
    voice:'Sits by the fire with his crew, boat hook across his knees. Soft voice, never swears, never hurries.',
    speech:{length:'clipped',style:'formal',openness:'guarded',mood:'cold',quirk:'waits before answering',sample:['No.','You are in my light.']}},
  {id:'pell',name:'Pell Arrin',role:'Missing lamp apprentice',portraitUrl:NPC_GENERATED_PORTRAITS.freightClerkMarek,start:'indifferent',hiddenUntil:'pell',
    voice:'Nineteen, bandaged hands, has not slept. Brave in short bursts.',
    speech:{length:'brief',style:'blunt',openness:'evasive',mood:'nervous',quirk:'answers a question with a question',sample:['Who sent you? Did he send you?']}},
];

export interface Clue {
  id:string;topic:string;truth:string;known:string;ease:'easy'|'standard'|'hard';needs?:string;
  /** An NPC who will simply tell the party once Friendly. */teller?:string;
  /** What appears true or what an NPC claims while this clue is locked (without spoiling truth). */cover?:string;
  /** Optional fixed RAW DC (overrides level-based DC when set). */dc?:number;
  /** Optional list of allowed skills for uncovering this clue. */skills?:string[];
  /** Require trained proficiency for this clue's check. */trained?:boolean;
  /** Optional keywords to help recall this clue in later scenes. */tags?:string[];
  /** Optional standing exploration activity (e.g. 'Search', 'Detect Magic', 'Scout') that can passively trigger a secret check on entry. */passiveActivity?:'Search'|'Detect Magic'|'Scout';
}
/** `topic` is all the DM sees while a clue is locked. */
export const CLUES:readonly Clue[]=[
  {id:'fear',topic:'What Maren is really nervous about tonight.',ease:'easy',teller:'maren',
    truth:'Maren keeps glancing between Hasp\'s table and the cellar trapdoor behind her bar. She is afraid of Hasp, and she is hiding something down there.',
    known:'Maren is afraid of Hasp, and keeps looking at the trapdoor behind the bar.'},
  {id:'salvage',topic:'How Hasp\'s crew always does so well out of the wrecks.',ease:'standard',teller:'maren',
    truth:'Hasp\'s boats were already on the water, loaded with empty crates, before each ship struck the rocks. He knew the wrecks were coming.',
    known:'Hasp\'s boats were out waiting before each ship struck. He knew the wrecks were coming.'},
  {id:'pell',topic:'What is under the trapdoor behind the bar.',ease:'standard',needs:'fear',teller:'maren',
    truth:'Pell Arrin, the lamp apprentice everyone believes drowned, is alive in the cellar. Maren has hidden him for three nights. He will now talk, nervously, and can join the scene.',
    known:'Pell Arrin, the missing lamp apprentice, is alive and hiding in the cellar.'},
  {id:'tonight',topic:'What Pell saw at the lighthouse, and why it cannot wait.',ease:'easy',needs:'pell',teller:'pell',
    truth:'Hasp pays someone to shutter the Gull Rock light for one minute at midnight. Pell caught them and fled with the shutter key, burning his hands on the lamp. They have made a new key. Tonight the Merry Constance comes in with forty passengers, and midnight is two hours off.',
    known:'Hasp has the Gull Rock light shuttered at midnight. Tonight the Merry Constance arrives with forty passengers aboard.'},
];

export const PUBLIC_FACTS=`The Tilted Keg is a harbour tavern on a wet autumn night, about ten o'clock. It is crowded but subdued.
Three ships have broken up on Gull Rock in a month. Each time the lighthouse went dark for one minute at midnight. The harbourmaster blames faulty oil.
Pell Arrin, the keeper's young apprentice, vanished three nights ago and is presumed drowned.
Corl Hasp's crew from Gaff Street sells salvage from the wrecks. They hold the table by the fireplace.
The room: a long L-shaped bar with barrels and a cellar trapdoor behind it, a stone fireplace on the left, four big tables, stairs up to rented rooms, double doors to the quay.
The party came in out of the rain. Someone has asked them to look into the lighthouse; that much is common knowledge by now.`;

export const OPENING=`Rain drives you through the doors of the Tilted Keg, and forty voices drop to twenty. The fire is high. The beer smells better than the harbour does. By the hearth, a man in a tarred coat rests a boat hook across his knees and watches you choose where to stand.
[Maren Tull] "Shut that behind you, love, you're letting the sea in! There. You'll be the ones asking about the light, then. Whole quay knows it. Sit, drip, drink something. And talk about the weather for a minute, would you? Everyone's listening."`;

/** Foes the DM may put in the room. Each has its own art. */
export const FOES={
  dockhand:{id:'pathfinder-npc-core:Wv4jaiD6X8negvH2',name:'Dockhand'},
  guard:{id:'pathfinder-npc-core:Aktz95gNNzfAiTzk',name:'Wharf Guard'},
  pirate:{id:'pathfinder-npc-core:55Hb1FTqRGtoGuJt',name:'Cutthroat'},
  bandit:{id:'pathfinder-npc-core:FBq4bqtKUBpJUCMU',name:'Raider'},
  bruiser:{id:'pathfinder-npc-core:MNb1Hjd2gKimnfvV',name:'Bruiser',portraitUrl:FULLBODY_TOKEN_ASSETS.dockBruiser},
  bosun:{id:'pathfinder-npc-core:XrXTfNGxEWLE9Qqb',name:'Bosun'},
} as const satisfies Record<string,{id:string;name:string;portraitUrl?:string}>;
export type FoeKind=keyof typeof FOES;
export interface FoePick {
  kind:string;name?:string;npcId?:string;
  /** Set for a creature taken straight from the bestiary rather than from the scene's own list. */
  compendiumId?:string;creatureName?:string;
}
export interface AuthoredEncounter {
  id:string;title:string;when:string;
  /** Optional printed AP encounter id compiled via a LiveCampaignExtension (preserves maps, terrain, objectives, and allies). */
  authoredEncounterId?:string;
  foes:{kind:string;name?:string;count?:number;npcId?:string}[];
  dangerous?:boolean;climax?:boolean;toTheDeath?:boolean;
  goal?:'hold'|'reach';prize?:string;skills?:string[];
  if?:string[];
}
/** What the referee needs to know about any scene, authored here or loaded from a campaign file. */
export interface World {
  sceneId?:string;npcs:readonly StoryNpc[];clues:readonly Clue[];foes:Readonly<Record<string,{id:string;name:string;portraitUrl?:string;npcId?:string}>>;
  encounters?:readonly AuthoredEncounter[];
  /** The foe that stands in when a fight is over budget. */
  weakest:string;maxFoes:number;maxFights:number;finishClue?:string;defeatText:string;defeatClues:readonly string[];
  /** The battle map for a fight here: the one asked for, or the scene's usual one. Missing where the map is fixed. */
  resolveMap?:(requested?:string)=>{id:string;maxFoes:number}|undefined;
  /** The DM may also pick creatures of a fitting level that the scene does not list. */
  allowBestiaryFoes?:boolean;
}
export const foeCreatureId=(world:World,f:FoePick):string=>f.compendiumId??world.foes[f.kind]?.id??'';
export const foeName=(world:World,f:FoePick):string=>f.name||f.creatureName||world.foes[f.kind]?.name||'Foe';
/** One line naming the opposition, as the player sees it. */
export const foeSummary=(world:World,foes:readonly FoePick[]):string=>{
  const count=new Map<string,number>();
  for(const f of foes){const n=foeName(world,f);count.set(n,(count.get(n)??0)+1);}
  return [...count].map(([n,c])=>c>1?`${n} ×${c}`:n).join(', ');
};
export const foeLevel=(kind:FoeKind)=>lookupCreature(FOES[kind].id)!.level;

const W=18,H=24;
/** Terrain read off the painted tavern map, square by square. */
export const TAVERN_TILES:GridTile[]=(()=>{
  const tiles=new Map<string,GridTile>();
  const fill=(x0:number,y0:number,x1:number,y1:number,terrain:TerrainType,label:string,blocksLight=false)=>{
    for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)tiles.set(x+','+y,{x,y,terrain,label,floorMaterial:'wood',...(blocksLight?{blocksLight:true}:{})});
  };
  const wall='Tavern Wall';
  fill(0,0,W-1,1,'wall',wall,true);fill(0,0,0,H-1,'wall',wall,true);fill(W-1,0,W-1,H-1,'wall',wall,true);fill(0,19,W-1,H-1,'wall',wall,true);
  fill(1,2,1,18,'wall',wall,true);fill(16,8,16,18,'wall',wall,true);
  fill(2,2,6,6,'difficult','Stairs');fill(4,5,5,6,'cover','Barrel and Sacks');
  fill(1,10,3,14,'wall','Stone Fireplace',true);fill(2,8,3,9,'difficult','Firewood Basket');fill(2,15,3,15,'difficult','Firewood Basket');
  fill(10,2,11,7,'cover','Bar');fill(12,6,16,7,'cover','Bar');fill(12,2,14,2,'cover','Barrels');fill(15,2,16,5,'cover','Barrel Rack');
  fill(7,9,8,11,'cover','Table');fill(7,14,8,16,'cover','Table');fill(13,11,15,12,'cover','Table');fill(13,17,15,18,'cover','Table');
  fill(2,17,4,18,'cover','Barrels and Sacks');fill(15,8,15,9,'cover','Barrels');
  return [...tiles.values()];
})();
const PC_SPAWNS=[{x:11,y:10},{x:11,y:12},{x:10,y:9},{x:10,y:13}];
const FOE_SPAWNS=[{x:5,y:10},{x:5,y:13},{x:6,y:8},{x:5,y:16},{x:6,y:12},{x:7,y:17}];
export const TAVERN_WORLD:World={sceneId:'tavern',npcs:NPCS,clues:CLUES,foes:FOES,weakest:'dockhand',maxFoes:FOE_SPAWNS.length,maxFights:2,finishClue:'tonight',
  defeatText:'They come round in the cellar at 1 HP, where Maren had them dragged to safety.',defeatClues:['fear','pell']};

export function buildTavernFight(id:string,foes:readonly FoePick[],partyLevel:number,reason:string):CombatEncounterData {
  const counts:Record<string,number>={},total=(k:string)=>foes.filter(f=>f.kind===k).length;
  return compileEncounterSpec({
    id,title:'Brawl at the Tilted Keg',subtitle:reason,description:reason,intendedPartyLevel:partyLevel,
    gridWidth:W,gridHeight:H,ambientLight:'bright',terrainTiles:TAVERN_TILES,pcSpawns:PC_SPAWNS,
    lightSources:[{id:'hearth',x:3,y:12,brightRadiusFt:20,dimRadiusFt:40,label:'Hearth'}],
    backgroundMapUrl:FUTURE_SESSION_BATTLEMAPS.tavernCommonroomMap,hasSpectators:true,
    creatures:foes.map((f,i)=>{
      const foe:{id:string;name:string;portraitUrl?:string}=FOES[f.kind as FoeKind],n=counts[f.kind]=(counts[f.kind]??0)+1;
      return {compendiumId:foe.id,id:`${id}-foe-${i+1}`,name:f.name||(total(f.kind)>1?`${foe.name} ${n}`:foe.name),
        spawnX:FOE_SPAWNS[i].x,spawnY:FOE_SPAWNS[i].y,...(foe.portraitUrl?{portraitUrl:foe.portraitUrl}:{})};
    }),
  });
}
