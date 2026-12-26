import {StoryText} from './StoryText';
import {hazardSearchPlans} from '../lib/campaigns/hazardSearch';
import {formatDuration} from '../lib/restTracking';
import {ChevronDown,ChevronRight,Moon} from 'lucide-react';
import type {ExplorationScene} from '../types/pf2e';
import type {SessionRunnerViewContext} from './SessionRunner';

type IntroContext=Pick<SessionRunnerViewContext,'dmMode'|'showSceneProse'|'setShowSceneProse'|'currentRestRules'|'setShowRecoveryBar'|'setShowOutfitter'|'hazardSearch'|'handleHazardSearch'|'squeezeProgress'|'hazardChoices'|'hazardMessage'|'handleSideOfficeHazard'|'pitEntries'|'handlePit'|'pit'|'frozenActions'|'handleFrozen'|'complexActions'|'handleComplex'|'areaChoices'|'handleAreaApproach'|'nooseActions'|'handleNoose'>;
export function ExplorationSceneIntro({node:currentNode,context}:{node:ExplorationScene;context:IntroContext}){
 const {dmMode,showSceneProse,setShowSceneProse,currentRestRules,setShowRecoveryBar,setShowOutfitter}=context;
 return (<>
          {/* Scene Narrative Card (Collapsible when Explorable Map is present) */}
          <div className="rounded-xl overflow-hidden bg-[#1A1F2B] border border-white/10">
            {currentNode.backdropUrl && !currentNode.mapConfig && (
              <div className="h-28 md:h-36 relative">
                <img src={currentNode.backdropUrl} alt={currentNode.title} referrerPolicy="no-referrer" className="w-full h-full object-cover opacity-80" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1A1F2B] via-[#1A1F2B]/35 to-transparent" />
                <div className="absolute bottom-2.5 left-3.5 right-3.5">
                  <div className="text-[11px] uppercase tracking-wider text-[#E5B85C]">{currentNode.location}</div>
                  <h2 className="font-display text-lg md:text-xl font-bold text-[#F3F4F6]">{currentNode.title}</h2>
                </div>
              </div>
            )}
            {currentNode.mapConfig ? (
              <div className="px-3.5 py-2.5 space-y-1.5">
                <button
                  type="button"
                  onClick={() => setShowSceneProse((v) => !v)}
                  className="w-full flex items-center justify-between gap-2 text-left"
                >
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#E5B85C] flex items-center gap-1.5">
                    {showSceneProse ? <ChevronDown className="w-3.5 h-3.5 shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 shrink-0" />}
                    <span>Scene Narration · {currentNode.location}</span>
                  </span>
                  <span className="text-[11px] text-[#9CA3AF]">{showSceneProse ? 'Collapse' : 'Expand'}</span>
                </button>
                {showSceneProse && (
                  <p className="text-xs md:text-sm text-[#D1D5DB] leading-relaxed whitespace-pre-line"><StoryText text={currentNode.narration}/></p>
                )}
              </div>
            ) : (
              <p className="p-3.5 text-xs md:text-sm text-[#D1D5DB] leading-relaxed whitespace-pre-line"><StoryText text={currentNode.narration}/></p>
            )}
          </div>

          {context.hazardSearch && (
            <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3 space-y-2 text-xs">
              <div className="font-semibold text-[#F3F4F6]">{context.hazardSearch.label}</div>
              {'discoveredName' in context.hazardSearch && context.hazardSearch.discoveredName ? (
                <p className="text-[#E5B85C]">Discovered: {context.hazardSearch.discoveredName}. {context.hazardSearch.phase==='disabled'?'Disabled.':context.hazardSearch.phase==='spent'?'Spent.':(context.hazardChoices.length||context.frozenActions.length||context.pitEntries.length||context.complexActions.length||context.areaChoices.length||context.nooseActions.length)?'Choose an agent to approach the mechanism or enter the optional area.':'Avoid this threshold; full hazard interaction is not yet available.'}</p>
              ) : context.hazardSearch.actors.length ? (
                <div className="flex flex-wrap gap-2">{context.hazardSearch.actors.flatMap(pc=>hazardSearchPlans(pc).map(plan=><button key={pc.id+':'+plan.thorough} type="button" disabled={currentNode.hotspots.some(h=>context.squeezeProgress[h.id]?.stuck)} onClick={()=>context.handleHazardSearch(pc.id,plan.thorough)} className="px-3 py-2 rounded border border-[#D4A24C]/45 text-[#E5B85C]">{pc.name} · {plan.thorough?'Thorough Search':plan.minutes?'Search':'Notice'} ({formatDuration(plan.minutes)})</button>))}</div>
              ) : <p className="text-[#9CA3AF]">No further eligible search available. The main route remains open.</p>}
              {context.hazardChoices.length>0&&<div className="space-y-2">
                <p>{currentNode.id==='node-s8-corin-cliff-run'?'Optional supply tunnel — one agent approaches alone; the rest wait outside the burst area.':currentNode.id==='node-s3-heist-staging'?'Optional wharf lockup — one agent grasps or examines the latch while the rest wait clear.':'Optional side office — one agent approaches while the rest remain in the foyer.'} Independent companions wait outside the hazard area. The main route stays open.</p>
                {context.hazardChoices.map(pc=><div key={pc.id} className="flex flex-wrap gap-2">
                  <button type="button" className="px-3 py-2 rounded border" onClick={()=>void context.handleSideOfficeHazard('entry',pc.id)}>{pc.name} · {currentNode.id==='node-s8-corin-cliff-run'?'Enter supply tunnel':currentNode.id==='node-s3-heist-staging'?'Grasp latch':'Enter side office'}</button>
                  {pc.disable&&<button type="button" className="px-3 py-2 rounded border" onClick={()=>void context.handleSideOfficeHazard('disable',pc.id)}>{pc.name} · Disable a Device</button>}
                  {pc.counteracts.map(c=><button key={c.key+':'+c.rank} type="button" className="px-3 py-2 rounded border" onClick={()=>void context.handleSideOfficeHazard('counteract',pc.id,c.key,c.rank)}>{pc.name} · Dispel Magic (rank {c.rank})</button>)}
                </div>)}
              </div>}
              {context.nooseActions.length>0&&<div className="space-y-2"><p>Optional culvert alcove. One scout approaches while the other agents wait on the adjacent safe ledge and independent companions stay outside. The main route remains open.</p>{context.nooseActions.map(({action,label})=><button key={JSON.stringify(action)} className="rounded border p-2" onClick={()=>{if(window.confirm(action.kind==='disable'?'Attempt to disable the noose? Critical failure can trigger the hazard. Other agents can help if caught; companions wait outside. Special defensive reactions remain unsupported.':'Send this scout into the alcove? Escape and ally Strikes on the webbing are available if caught. Companions wait outside. Special defensive reactions remain unsupported.'))void context.handleNoose(action);}}>{label}</button>)}</div>}
              {context.areaChoices.length>0&&<div className="space-y-2"><p>Optional passage. Send one scout ahead while the others wait on the outer ledge, or approach in close formation. The main route remains open.</p><div className="flex flex-wrap gap-2">{context.areaChoices.map(({action,label})=><button key={JSON.stringify(action)} className="rounded border p-2" onClick={()=>{if(window.confirm(action.disable?'Attempt to disable from the adjacent mechanism? Critical failure can trigger the hazard.':'Proceed with this formation? Optional defensive reactions are not yet offered.'))void context.handleAreaApproach(action);}}>{label}</button>)}</div></div>}
              {context.complexActions.length>0&&<div className="space-y-2"><p>Optional hazard chamber. Enter together or use an available discovered mechanism interaction. Ordinary initiative, movement and hazard effects are resolved before the main route resumes.</p>{context.complexActions.map(({action,label})=><button key={JSON.stringify(action)} className="rounded border p-2" onClick={()=>{if(window.confirm('Proceed? Special defensive reactions are not yet offered in this hazard encounter.'))void context.handleComplex(action);}}>{label}</button>)}</div>}
              {context.frozenActions.length>0&&<div className="space-y-2"><p>Optional archive alcove. One scout approaches the object; the others stay on the clear ledge outside its effect.</p>{context.frozenActions.map(({action,label})=><button key={JSON.stringify(action)} className="rounded border p-2" onClick={()=>{if(window.confirm('Proceed with the selected action?'))void context.handleFrozen(action);}}>{label}</button>)}</div>}
              {context.pitEntries.length>0&&<div className="space-y-2"><p>Optional salvage sluice. One scout approaches the shaft while the other agents remain on the dry rim. Independent companions wait safely outside the sluice.</p>{context.pitEntries.map(pc=><button key={pc.id} className="rounded border p-2" onClick={()=>{if(window.confirm('Send '+pc.name+' into the optional sluice? Independent companions wait outside.'))void context.handlePit({kind:'enter',actorId:pc.id,transactionId:crypto.randomUUID(),grabEdge:pc.grabEdge});}}>{pc.name} · Enter sluice</button>)}</div>}
              {currentNode.id==='node-s6-reef-cave-entry'&&context.pit?.resolved&&<p>The sluice has been overcome.</p>}
              {context.hazardMessage&&<p role="status">{context.hazardMessage}</p>}
            </div>
          )}


          {dmMode && currentNode.hazardPlacements?.map(h => (
            <details key={h.id} className="rounded-xl bg-[#1A1F2B] border border-[#D4A24C]/35 p-3 text-xs space-y-2">
              <summary className="cursor-pointer font-semibold text-[#E5B85C]">DM · {h.name} (Level {h.level}, {h.complex ? 'complex' : 'simple'}) · {['hazard-s2-vaelen-spear','hazard-s2-culvert-noose','hazard-s3-wharf-latch','hazard-s4-hollow-deadfall','hazard-s5-customs-steam','hazard-s6-salvage-drowning-pit','hazard-s8-citadel-fireball-rune','hazard-s18-frozen-moment','hazard-s14-royal-flensing-blades','hazard-s22-memorial-symphony'].includes(h.id)?'Ordinary interaction':'Manual'}</summary>
              <p className="text-[#D1D5DB]">{h.location}</p>
              <p className="text-[#D1D5DB]">{h.gmGuidance}</p>
              <p className="text-[#9CA3AF] break-all">Published source: {h.sourceId}. {['hazard-s2-vaelen-spear','hazard-s2-culvert-noose','hazard-s3-wharf-latch','hazard-s4-hollow-deadfall','hazard-s5-customs-steam','hazard-s6-salvage-drowning-pit','hazard-s8-citadel-fireball-rune','hazard-s18-frozen-moment','hazard-s14-royal-flensing-blades','hazard-s22-memorial-symphony'].includes(h.id)?'Use the available ordinary interaction; unsupported special responses remain manual.':'Resolve manually; the app does not yet execute or award XP for this hazard.'}</p>
            </details>
          ))}

          {currentRestRules.recommendLongRest && (
            <div className="rounded-xl bg-[#1D2436] border border-[#7C8CF0]/50 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-xs font-bold uppercase tracking-wider text-[#9DB4FF] flex items-center gap-1.5">
                  <Moon className="w-3.5 h-3.5" /> Safe Camp · Overnight Rest &amp; Daily Preparations Available
                </div>
                <p className="text-xs text-[#D1D5DB]">
                  {currentRestRules.reason}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowRecoveryBar(true);
                  setShowOutfitter(false);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-md bg-[#7C8CF0] hover:bg-[#93A3F8] text-[#11141B] text-xs font-bold cursor-pointer shrink-0"
              >
                <Moon className="w-3.5 h-3.5" /> Open Camp Rest (8 h)
              </button>
            </div>
          )}


 </>);
}
