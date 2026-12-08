// Offline career-route preview; never authoritative gameplay settlement.
function assert(ok,msg){if(!ok)throw Error(msg);}

function opponent(match,player){
  assert(match&&typeof match.id==="string"&&match.a!==match.b,"Malformed pairing");
  return match.a===player?match.b:match.b===player?match.a:null;
}

function createAppearance(chapter,match,template,level,phase,player,groupOrdinal){
  const teamId=opponent(match,player);
  assert(typeof teamId==="string"&&teamId.length>0,"Non-player pairing");
  const final=chapter.matches.find(m=>m.phase==="final");
  assert(final&&final.format==="elimination","Missing elimination arena");
  const exact=!!template;
  const id=match.id;
  const slots=exact?template.slots.map(s=>({...s})):Array.from({length:4},(_,i)=>({slotId:`seat-${i+1}`,level:level-(phase==="final"?1:2),status:"profile-required"}));
  const arenaId=exact?template.arenaId:final.arenaId;
  const format=exact?template.format:"elimination";
  const xpBudget=exact?template.xpBudget:phase==="final"?120:80;
  assert(chapter.arenaLayouts.some(a=>a.id===arenaId),"Unknown arena");
  return {id,level,phase,teamId,format,arenaId,xpBudget,slots,templateId:template?.id??null,groupOrdinal:groupOrdinal??null,rankingEligible:true,status:"preview-only-profile-and-map-review",replayId:match.replay?match.replay.matchId??`${id}/replay`:null};
}

function finishLevels(chapter,fallback,appearances,usedTemplates){
  const ids=new Set();
  for(const a of appearances){assert(!ids.has(a.id),"Duplicate appearance identity");ids.add(a.id);if(a.replayId){assert(!ids.has(a.replayId),"Duplicate replay");ids.add(a.replayId);}}
  const levels=[chapter.entryLevel,chapter.climaxLevel].map(level=>{
    const bank=fallback.levels.find(x=>x.level===level&&x.regionId===chapter.regionId);
    assert(bank&&bank.coreMakeupEvents.length>=3,"Missing finite fallback bank");
    const scheduled=appearances.filter(a=>a.level===level);
    const extra=bank.coreMakeupEvents.slice(0,Math.max(0,3-scheduled.length)).map(e=>({...e,templateId:e.id,phase:"makeup",rankingEligible:false,status:"preview-only-profile-and-map-review"}));
    for(const a of extra){assert(!ids.has(a.id),"Duplicate makeup identity");ids.add(a.id);}
    return {level,appearances:[...scheduled,...extra].map((a,i)=>({...a,coreAppearanceSlot:i<3?i+1:null})),optionalContractIds:bank.contractEvents.map(x=>x.id),extraRankedAppearances:Math.max(0,scheduled.length-3)};
  });
  assert(appearances.every(a=>levels.some(l=>l.level===a.level)),"Appearance outside chapter");
  return {schemaVersion:1,regionId:chapter.regionId,status:"offline-preview-not-settlement",levels,unusedAuthoredTemplateIds:chapter.matches.filter(m=>!usedTemplates.has(m.id)).map(m=>m.id)};
}

export function planRegionalRoute(chapter,event,fallback,player="player"){
  assert(chapter.entryLevel>=3&&chapter.entryLevel<=17&&chapter.regionId===event.regionId,"Expected matching later regional event");
  const used=new Set(),appearances=[];
  for(const m of chapter.matches.filter(m=>m.phase==="entry"&&!m.optional)){
    used.add(m.id);appearances.push({...m,level:m.partyLevel,templateId:m.id,rankingEligible:false,status:"preview-only-profile-and-map-review"});
  }
  assert(appearances.length===3,"Expected three entry appearances");
  const groups=event.groups.filter(g=>g.state.matches.some(m=>m.a===player||m.b===player));
  assert(groups.length===1,"Expected one player group");
  const local=new Set(chapter.regionalTeams.map(t=>t.id));
  const safeFormats=new Set(["elimination","capture-flag","territory","relic-scramble"]);
  const matches=groups[0].state.matches.filter(m=>opponent(m,player)!==null).sort((a,b)=>a.round-b.round);
  assert(matches.length===3,"Expected complete three-round group");
  // Prefer exact team match, then a local or seeded bilateral template without fixed rival seats.
  for(const [i,m] of matches.entries()){
    const teamId=opponent(m,player);
    const candidates=chapter.matches.filter(x=>x.phase==="group"&&!x.optional&&!used.has(x.id)&&safeFormats.has(x.format)&&x.partyLevel===chapter.climaxLevel);
    const template=candidates.find(x=>x.opponent===teamId)??candidates.find(x=>(x.opponent==="local"&&local.has(teamId)||x.opponent==="seeded")&&x.slots.every(s=>!s.rivalId&&!s.sourceId));
    if(template)used.add(template.id);
    appearances.push(createAppearance(chapter,m,template,chapter.climaxLevel,"group",player,i+1));
  }
  for(const round of event.bracket.rounds){
    const relevant=round.matches.filter(m=>opponent(m,player)!==null);
    assert(relevant.length<=1,"Player double-booked in bracket");
    for(const m of relevant){
      const phase=round.entrantCount===2?"final":round.entrantCount===4?"semifinal":"quarterfinal";
      const template=phase==="final"?chapter.matches.find(x=>x.phase==="final"&&x.opponent==="seeded"&&x.format==="elimination"):null;
      if(template)used.add(template.id);
      appearances.push(createAppearance(chapter,m,template,chapter.climaxLevel,phase,player,null));
    }
  }
  return finishLevels(chapter,fallback,appearances,used);
}

export function planWorldRoute(chapter,season,fallback,player="player"){
  assert(chapter.entryLevel===19&&chapter.climaxLevel===20,"Expected world chapter");
  const appearances=[],used=new Set();
  const add=(m,phase,level)=>{
    const template=chapter.matches.find(x=>x.phase===phase&&x.opponent==="seeded"&&x.format==="elimination");
    assert(template&&template.partyLevel===level,"Missing world phase template");
    used.add(template.id);appearances.push(createAppearance(chapter,m,template,level,phase,player,null));
  };
  for(const m of season.wildcardMatches.filter(m=>opponent(m,player)!==null))add(m,"wildcard",19);
  const qualifying=season.qualifiers.some(q=>q.teamId===player);
  for(const round of season.world.rounds){
    const ms=round.matches.filter(m=>opponent(m,player)!==null);
    assert(ms.length<=1&&(!ms.length||qualifying),"Invalid world entrant");
    const phase=({16:"round-of-16",8:"quarterfinal",4:"semifinal",2:"final"})[round.entrantCount];
    for(const m of ms)add(m,phase,round.entrantCount===16?19:20);
  }
  assert(!qualifying||appearances.some(a=>a.phase==="round-of-16"),"Qualified player missing opening round");
  return {...finishLevels(chapter,fallback,appearances,used),qualified:qualifying};
}

export function planOpeningRoute(opening,event,fallback,player="player"){
  assert(opening.regionId===event.regionId&&opening.regionId==="rust-belt-rumble"&&player==="player","Expected opening regional event");
  const chapter={...opening,entryLevel:1,climaxLevel:2};
  const used=new Set(),appearances=[];
  const byId=id=>{const m=opening.matches.find(x=>x.id===id);assert(m,"Unknown opening match concept");return m;};
  for(const id of opening.schedule.qualifiers){const template=byId(id);used.add(id);appearances.push({...template,templateId:id,phase:"entry",rankingEligible:false,status:"preview-only-profile-and-map-review"});}
  assert(event.groups.length===1,"Expected opening group");
  for(const m of event.groups[0].state.matches.filter(m=>opponent(m,player)!==null)){
    const concept=opening.schedule.groupSchedule.find(x=>m.id.endsWith("/"+x.id)&&x.a===m.a&&x.b===m.b);
    assert(concept&&concept.matchConceptId,"Opening pairing does not match authored schedule");
    const template=byId(concept.matchConceptId);used.add(template.id);
    appearances.push({...template,id:m.id,templateId:template.id,phase:"group",teamId:opponent(m,player),rankingEligible:true,status:"preview-only-profile-and-map-review"});
  }
  assert(appearances.length===5,"Expected two opening group appearances");
  const championship=event.bracket.rounds.flatMap(r=>r.matches).filter(m=>opponent(m,player)!==null);
  const placement=event.placement&&opponent(event.placement,player)!==null?[event.placement]:[];
  assert(championship.length+placement.length===1,"Expected exactly one opening final or placement");
  const phase=championship.length?"championship":"placement",m=(championship.length?championship:placement)[0],teamId=opponent(m,player);
  const variant=opening.finalVariants.find(v=>v.teamId===teamId&&v.route===phase);
  assert(variant,"No authored opponent-specific opening variant");
  appearances.push({...variant,id:m.id,templateId:variant.id,phase,format:"elimination",rankingEligible:true,status:"preview-only-profile-and-map-review",replayId:m.replay?m.replay.matchId??`${m.id}/replay`:null});
  return {...finishLevels(chapter,fallback,appearances,used),openingFinalVariantId:variant.id};
}
