import type { SessionNode } from '../../../types/pf2e';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from '../../tokenAssets';
import grandLodgeHero from '../../../assets/images/grand_lodge_hero_1796053625333.jpg';

const cairnlandsWatchroadMap = FUTURE_SESSION_BATTLEMAPS.cairnlandsWatchroadMap;
const cairnlandsWolfGullyMap = FUTURE_SESSION_BATTLEMAPS.cairnlandsWolfGullyMap;

export const nodes: Record<string, SessionNode> = {
    'node-s4-stake-resolution': {
      id: 'node-s4-stake-resolution',
      type: 'conversation',
      title: 'The Humming Pedestal & Cabal Reckoning',
      location: 'Northern Cairnlands · Watch-Fort Survey Plaza',
      backdropUrl: cairnlandsWatchroadMap,
      npcId: 'npc-dalen',
      introNarration:
        'Scout Dalen Korr vaults the low parapet as silence settles across the Watch-Fort—save for the steady golden hum of the six-foot First Age brass stake driven into the flagstones. Beside the fallen surveyor’s pack lies a wax-sealed shipping bill addressed to the salvage brig "Gilded Barnacle" docked in Diobel.',
      startTurnId: 'turn-s4-res-open',
      returnNodeId: 'node-s4-field-restoration',
      nextNodeId: 'node-s4-field-restoration',
      turns: {
        'turn-s4-res-open': {
          id: 'turn-s4-res-open',
          speakerName: 'Scout Dalen Korr',
          speakerRole: 'Horizon Hunters Field Commander',
          text:
            '“By Desna’s stars, you brought down the Alpha Hound!” Dalen breathes, lowering his bow. “Now—what do we do with this singing brass monstrosity before another pack picks up its pitch?”',
          options: [
            {
              id: 'opt-s4-extract-stake',
              label: 'Dampen the collar carefully and haul the Brass Survey Stake intact to the Grand Archive.',
              tone: 'Scholarly',
              skill: 'arcana',
              dc: 20,
              setsFlag: 's4_stake_preserved',
              noticesSeedId: 'seed-s4-outer-ring',
              choice: {
                id: 's4_stake_fate',
                value: 'preserved',
                scope: 'party',
                summary: 'Extracted the First Age Brass Survey Stake intact for the Grand Archive.',
                traits: ['scholarly'],
              },
              nextTurnId: 'turn-s4-res-diobel',
              outcomes: {
                success:
                  'Using your harmonic notes, you unwind the First Age locking collar smoothly. The golden hum softens to a quiet chime as the stake slides free intact—giving Tessa Vane and Master Sorrina a priceless key to the entire Absalom ring!',
                failure:
                  'A shower of stinging sparks nips your gloves, yet with Dalen’s pry-bar you wrench the stake loose mostly intact for the Grand Archive.',
              },
            },
            {
              id: 'opt-s4-shatter-stake',
              label: 'Smash the stake’s crystal core right here so the Split-Astrolabe cabal can never retune it.',
              tone: 'Decisive',
              skill: 'athletics',
              dc: 19,
              setsFlag: 's4_stake_shattered',
              noticesSeedId: 'seed-s4-diobel-prism',
              choice: {
                id: 's4_stake_fate',
                value: 'shattered',
                scope: 'party',
                summary: 'Shattered the Watch-Fort Brass Survey Stake to break the cabal’s Cairnlands relay permanently.',
                traits: ['decisive'],
              },
              nextTurnId: 'turn-s4-res-diobel',
              outcomes: {
                success:
                  'With a ringing blow, the golden quartz heart splinters into harmless dust! A sighing shockwave rolls across the hills as the northern relay goes permanently dark—and the Watch-Road is safe for good.',
                failure:
                  'It takes three heavy strikes, yet the brass housing cracks wide open and its humming resonance dies forever.',
              },
            },
            {
              id: 'opt-s4-ward-stake',
              label: 'Bind the stake under Vigilant Seal lead-sheathing and leave Dalen’s scouts to guard the watch-fort.',
              tone: 'Cautious',
              skill: 'occultism',
              dc: 19,
              setsFlag: 's4_stake_sealed',
              noticesSeedId: 'seed-s4-dalen-oath',
              choice: {
                id: 's4_stake_fate',
                value: 'sealed',
                scope: 'party',
                summary: 'Sealed the Brass Survey Stake in place under Vigilant Seal containment and Horizon Hunters guard.',
                traits: ['cautious'],
              },
              nextTurnId: 'turn-s4-res-diobel',
              outcomes: {
                success:
                  'You wrap the survey stake in counter-resonant iron chains and Vigilant Seal chalk wards. Its beacon drops silent without losing its historic azimuth markings.',
                failure:
                  'The lead-sheathing dampens the loudest pulse, keeping the watch-fort quiet under Dalen’s perimeter guard.',
              },
            },
          ],
        },
        'turn-s4-res-diobel': {
          id: 'turn-s4-res-diobel',
          speakerName: 'Scout Dalen Korr',
          speakerRole: 'Horizon Hunters Field Commander',
          text:
            'Dalen holds up the captured Split-Astrolabe dispatch. “Every thread from Siege Tower Seven, House Vaelen, the Puddles, and now the Bonekeep Watch-Road ties to one vessel: the ‘Gilded Barnacle’ in Diobel, hauling an Azlanti tuning prism. Calisro Benarry’s already got a cutter waiting at Absalom’s West Gate—ride back to the Lodge, forge up that new Armor Potency rune, and take the fight beyond Absalom’s walls!”',
          options: [
            {
              id: 'opt-s4-to-downtime',
              label: 'Escort the rescued pilgrims back to Absalom and report to the Grand Lodge.',
              setsFlag: 's4_act1_complete',
              noticesSeedId: 'seed-s4-dalen-oath',
              concludesConversation: true,
              outcomes: {
                success:
                  '“Act I is yours, Pathfinders. You walked out of Skyreach as green initiates—and you’re riding back as veterans of the Cairnlands!”',
              },
            },
          ],
        },
      },
    },

    'node-s4-field-restoration': {
      id:'node-s4-field-restoration',type:'exploration',title:'Silence Across the Watch-Road',
      location:'Cairnlands · Damaged survey perimeter',backdropUrl:cairnlandsWolfGullyMap,
      narration:'With the alpha defeated and the stake dealt with, displaced wildlife and scattered pilgrims still face the aftermath. Attempt at least two tasks to secure the road and collect independent evidence of the survey network.',
      minHotspotsRequired:2,
      hotspots:[
        {id:'hs-s4-restoration-trail',label:'Mark safe routes around abandoned devices',description:'Identify unstable terrain and mark a passage for wagons.',skill:'survival',dc:19,setFlagOnSuccess:'s4_safe_road_marked',outcomes:{success:'The guide’s markers keep future caravans clear of the damaged perimeter.',failure:'Dalen sends a second survey party to finish the markings.'}},
        {id:'hs-s4-restoration-animals',label:'Find a route back to the animals’ grazing territory',description:'Track displaced wildlife away from the harmonic residue.',skill:'nature',dc:19,setFlagOnSuccess:'s4_wildlife_corridor',outcomes:{success:'The guides can reopen a safe wildlife corridor.',failure:'The remaining animals are too scattered to track.'}},
        {id:'hs-s4-restoration-ward',label:'Survey the inert relay housings',description:'Record the pattern of surviving First Age housings without restarting them.',skill:'religion',dc:20,alternateLore:{names:['Azlanti','Engineering'],dc:18},setFlagOnSuccess:'s4_diobel_manifest_confirmed',outcomes:{success:'The devices carry the same survey coordinates as the Diobel shipping bill.',failure:'The markings are too weathered for certainty.'}},
        {id:'hs-s4-restoration-aid',label:'Assess the wounded travelers',description:'Prepare a record of injuries and the supplies each wagon needs.',skill:'medicine',dc:18,setFlagOnSuccess:'s4_pilgrims_triaged',outcomes:{success:'The wounded receive priority transport and the guides have an accurate supply list.',failure:'The Lodge medics must complete the assessment.'}},
      ],
      nextNodeId:'node-s4-relief-council',nextLabel:'Meet the road relief council',
    },
    'node-s4-relief-council': {
      id:'node-s4-relief-council',type:'influence',title:'Reopening the Bonekeep Road',
      location:'Cairnlands · Relief camp',backdropUrl:cairnlandsWolfGullyMap,
      narration:'Dalen’s scouts and a relief coordinator must decide when to reopen the road. Across three rounds, earn support for an evacuation plan and long-term protection of the damaged Cairnlands. Failure leaves the road closed longer, but the captured survey evidence still returns to the Lodge.',
      totalRounds:3,
      npcs:[
        {id:'inf-s4-relief-coordinator',name:'Relief Coordinator Nera Voss',role:'Pilgrim supply organizer',appearance:'A sunburned organizer with a battered medical case and wagon inventory.',portraitUrl:NPC_GENERATED_PORTRAITS.reliefNera,perceptionDC:19,willDC:19,
          discoverySkills:[{skill:'medicine',dc:18,reveals:'Nera needs a medically safe evacuation schedule.'},{skill:'society',dc:19,reveals:'Her supply agreement depends on caravan guild approval.'}],
          influenceSkills:[{skill:'medicine',dc:18,note:'Prioritize the wounded.'},{skill:'society',dc:19,note:'Work out a fair supply agreement.'},{skill:'performance',dc:19,note:'Communicate the evacuation plan clearly to frightened families.'}],
          biases:['Values practical help over speeches.'],weaknesses:['Cannot afford another lost wagon.'],resistances:['Rejects coercion of the wounded.'],
          thresholds:[{points:2,rewardTitle:'Relief schedule',rewardDescription:'The relief team adopts your evacuation schedule.',setsFlag:'s4_relief_plan'},{points:4,rewardTitle:'Caravan guild backing',rewardDescription:'The organizers vouch for the Society with the caravan guild.',setsFlag:'s4_caravan_guild_ally'}]},
        {id:'inf-s4-road-warden',name:'Road Warden Torren',role:'Cairnlands trail keeper',appearance:'A weathered warden with a rolled route map and a collection of stone markers.',portraitUrl:NPC_GENERATED_PORTRAITS.wardenTorren,perceptionDC:19,willDC:19,
          discoverySkills:[{skill:'nature',dc:19,reveals:'Torren wants the wildlife routes restored.'},{skill:'diplomacy',dc:18,reveals:'The main road is unstable even without the raiders.'}],
          influenceSkills:[{skill:'nature',dc:19,note:'Plan an undisturbed wildlife corridor.'},{skill:'survival',dc:19,note:'Demonstrate a safe wagon route.'},{skill:'crafting',dc:20,note:'Assess which damaged structures can be safely repaired.'}],
          biases:['Respects people who know the terrain.'],weaknesses:['Wants a lasting fix rather than one cleared patrol.'],resistances:['Distrusts quick commercial reopening.'],
          thresholds:[{points:2,rewardTitle:'Safe road markers',rewardDescription:'The warden adopts the marked safe route.',setsFlag:'s4_safe_road_marked'},{points:4,rewardTitle:'Wildlife corridor',rewardDescription:'The warden sets aside a protected route for displaced animals.',setsFlag:'s4_wildlife_corridor'}]},
      ],
      nextNodeId:'node-s4-downtime',
    },
    'node-s4-downtime': {
      id: 'node-s4-downtime',
      type: 'downtime',
      title: 'Act I Closing Evening: Lodge Fires & Westward Sails',
      location: 'Grand Lodge of Absalom · Courtyard & Harbor Gate',
      backdropUrl: grandLodgeHero,
      narration:
        'Lanterns glow across the Grand Lodge courtyard as your squad closes out Act I of Chronicles of the Starstone Echoes. Share a closing word with the allies who stood beside you in Absalom before setting sail for Act II: Shadows Over Diobel.',
      nextNodeId: 'node-s4-debrief',
      nextLabel: 'Conclude Act I & Claim Level 5 Milestone',
      vignettes: [
        {
          id: 'vig-s4-dalen',
          title: 'A Toast to the Watch-Road',
          npcId: 'npc-dalen',
          npcName: 'Scout Dalen Korr',
          npcRole: 'Horizon Hunters Field Commander',
          location: 'Grand Lodge North Gate Tavern',
          setup:
            'Dalen Korr slides four battered tin mugs of spiced cider across a scarred oak table, a fresh bronze wolf-tooth clasp pinned to his cloak.',
          prompt:
            '“Caravans rolled clear past Bonekeep at noon without a single howl on the ridge. My scouts will hold the Cairnlands while you chase that tuning prism to Diobel—just promise me you’ll keep watching each other’s flanks out on the coast.”',
          responses: [
            {
              id: 'dt-s4-dalen-oath',
              label: '“You hold the road, Dalen—we’ll bring the Gilded Barnacle’s captain back in irons.”',
              tone: 'Resolute',
              reply:
                'Dalen raises his mug with a fierce grin. “Now that’s a Horizon Hunters oath! Safe trails, friends.”',
              setsFlag: 's4_dalen_loyal',
              choice: {
                id: 's4_dt_dalen',
                value: 'horizon_oath',
                scope: 'character',
                summary: '{pc} swore a Horizon Hunters trail-oath with Scout Dalen Korr before departing for Diobel.',
                traits: ['loyal'],
              },
            },
            {
              id: 'dt-s4-dalen-caution',
              label: '“Watch for more brass stakes along the eastern ruins—the ring had seven notches.”',
              tone: 'Vigilant',
              reply:
                'Dalen taps his map-case. “Already have three riding pairs sweeping the south ridges. Nothing slips past us twice.”',
              setsFlag: 's4_dalen_loyal',
              choice: {
                id: 's4_dt_dalen',
                value: 'warned_seven_stakes',
                scope: 'character',
                summary: '{pc} warned Dalen Korr to sweep the remaining Cairnlands ridges for the other five survey stakes.',
                traits: ['vigilant'],
              },
            },
          ],
        },
        {
          id: 'vig-s4-valsin',
          title: 'Seal of Seasoned Field Agents',
          npcId: 'npc-ambrus-valsin',
          npcName: 'Venture-Captain Ambrus Valsin',
          npcRole: 'Chamberlain of the Grand Lodge',
          location: 'Skyreach Steps',
          setup:
            'Venture-Captain Ambrus Valsin stands beneath the dusk banners of Skyreach, signing four waxed travel writs bearing the Open Road seal.',
          prompt:
            '“Four assignments in Absalom and the Cairnlands—four decisive victories. You are no longer newly confirmed initiates; the Decemvirate has approved your transfer to coastal operations under Venture-Captain Calisro Benarry.”',
          responses: [
            {
              id: 'dt-s4-valsin-honor',
              label: '“We won’t let the Society down, Venture-Captain. Diobel is next.”',
              tone: 'Dedicated',
              reply:
                'Valsin offers a crisp salute. “Explore, report, cooperate—and watch the oyster-barons’ knives in Diobel.”',
              choice: {
                id: 's4_dt_valsin',
                value: 'accepted_coastal_writ',
                scope: 'character',
                summary: '{pc} accepted Venture-Captain Valsin’s coastal travel writ for Act II in Diobel.',
                traits: ['disciplined'],
              },
            },
            {
              id: 'dt-s4-valsin-cabal',
              label: '“Keep Skyreach’s wards tight while we’re gone—the Split-Astrolabe cabal is aiming straight at the Starstone.”',
              tone: 'Urgent',
              reply:
                'Valsin’s jaw sets hard. “Master Sorrina and I are already doubling the vault watches. Bring us that tuning prism before they finish the circuit.”',
              choice: {
                id: 's4_dt_valsin',
                value: 'warned_starstone_plot',
                scope: 'character',
                summary: '{pc} urged Ambrus Valsin to reinforce Skyreach’s Starstone wards while the squad sails west.',
                traits: ['perceptive'],
              },
            },
          ],
        },
        {
          id: 'vig-s4-calisro',
          title: 'Berths Aboard the Wave-Chaser',
          npcId: 'npc-calisro',
          npcName: 'Venture-Captain Calisro Benarry',
          npcRole: 'Horizon Hunters Faction Leader',
          location: 'Absalom Harbor Pier Three',
          setup:
            'Salt spray mists over Calisro Benarry’s broad shoulders as she gestures toward a trim two-masted Pathfinder cutter bobbing on the ebb tide.',
          prompt:
            '“Our next sailing for Diobel is in twelve days! Hit the Rune Forge during leave if you’ve got a +1 Armor Potency or Striking rune to etch, then toss your sea-bags aboard—we’ve got an Aspis salvage brig to board!”',
          responses: [
            {
              id: 'dt-s4-calisro-sail',
              label: '“We’ll be on deck when leave ends, Captain—let’s take Act II to the sea!”',
              tone: 'Bold',
              reply:
                'Calisro laughs loud enough to startle the gulls. “That’s the spirit! Diobel won’t know what hit it!”',
              choice: {
                id: 's4_dt_calisro',
                value: 'ready_for_act2',
                scope: 'character',
                summary: '{pc} signed onto Calisro Benarry’s cutter bound for Diobel to launch Act II.',
                traits: ['bold'],
              },
            },
          ],
        },
      ],
    },

    'node-s4-debrief': {
      id: 'node-s4-debrief',
      type: 'debrief',
      title: 'Act I Complete: Wolves of the Cairnlands',
      location: 'Grand Lodge of Absalom · Horizon Hunters Hall',
      baseSummary:
        'The Bonekeep Watch-Road stands open once more, the corrupted Alpha Siege-Hound lies shattered, and the Split-Astrolabe cabal’s Cairnlands survey stake has been neutralized. With the captured Diobel shipping manifest confirming that the salvage brig "Gilded Barnacle" carries a stolen Azlanti tuning prism, Act I of Chronicles of the Starstone Echoes concludes in triumph.',
      xpAward: 1000,
      goldAwardPerPc: 24,
      reputationAward: 4,
      factionAffected: 'Horizon Hunters',
      nextArcTeaser:
        'With 1,000 XP earned, advance your squad to Level 5 and etch your new +1 Armor Potency & Striking runes at the Grand Lodge Rune Forge—then set sail with Venture-Captain Calisro Benarry into Act II, Session 5: Shadows Over Diobel!',
    },
};
