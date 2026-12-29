/** Authored scenes that take place in a settlement or community, for rules that
 * ask for one. A scene that is not listed says nothing: never guess from its
 * location text. */
const SCENES:Record<string,readonly string[]>={
 absalom:['node-valsin-oath','node-apothecary','node-arrival-absalom','node-s0-arrival','node-s2-archive-briefing','node-s2-lantern-influence','node-s3-briefing','node-s3-transfer-approach','node-s3-dock-influence','node-s3-witness-hearing','node-s21-skyreach-rally','node-teahouse-influence'],
 'cairnlands-relief-camp':['node-s4-relief-council'],
 diobel:['node-s5-baron-salon'],
 escadar:['node-s8-harbor-briefing','node-s8-fortress-deduction'],
 alkenstar:['node-s9-stella-safehouse','node-s12-brass-auction-influence'],
 sothis:['node-s13-sothis-council-influence'],
 'sunbough-collegium':['s1-barn-parley','s1-interview','s1-spire-dorm','s2-starday-prebout','s3-surface-alarm','s4-sefu-interview','s4-storeroom-courtyard','s6-escalation-briefing','s7-koride-confrontation','s8-arc-constellations','s8-arc-runaway-aftermath','s8-arc-sparring-wrap','s12-sunbough-departure','s16-campus-midterm-events','s16-raido-kaan-parley','s20-ceremony-and-luncheon','s23-grand-epilogue'],
 kafira:['s1-rain-market','s4-mada-parley','s5-alchemy-lead','s5-ghost-parley','s5-kaelen-confrontation','s5-potter-workshop'],
 kituva:['s8-kituva-crossroads'],
 'star-hill-encampment':['s9-scale-lords-hub'],
 julara:['s11-dawn-rebellion-council','s11-faction-captain','s11-faction-imara','s11-faction-third-current','s11-gates-shakedown','s11-jorogumo-parley'],
 mzala:['s12-kiruka-and-pillars','s12-mbele-and-wekes','s12-radiant-pride-meet','s12-temba-and-zubar','s12-wakena-audience'],
 osibura:['s14-nemesis-well-scene','s14-osibura-reception','s15-siege-council','s15-wave4-workana-parley'],
 selda:['s18-selda-feud-choice'],
 'lantern-watch':['ashes-s0-orientation','ashes-s0-courtyard','ashes-s0-relic-rite','ashes-s0-evening-watch','ashes-s1-briefing','ashes-s3-silver-briefing','ashes-s4-act1-downtime','ashes-s6-tomas-briefing','ashes-s6-forge-evening','ashes-s8-act2-downtime'],
 sallowfield:['ashes-s2-parish-influence'],
 lepidstadt:['ashes-s5-palatine-influence','ashes-s5-lepidstadt-hub','ashes-s5-lead-university','ashes-s5-lead-undertaker','ashes-s5-lead-bidder-pass','ashes-s5-lead-seal-audit'],
 caliphas:['ashes-s7-evelina-parley','ashes-s7-vesper-tribunal'],
 'carrion-hill':['ashes-s8-catacomb-seal'],
};
const byScene=new Map(Object.entries(SCENES).flatMap(([settlement,ids])=>ids.map(id=>[id,settlement] as const)));
export const settledSceneIds=[...byScene.keys()];
export const sceneSettlement=(sceneId:string|undefined):string|undefined=>sceneId===undefined?undefined:byScene.get(sceneId);
