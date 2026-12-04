import type { SessionNode } from '../../../types/pf2e';


export const nodes: Record<string, SessionNode> = {
    'node-debrief': {
      id: 'node-debrief',
      type: 'debrief',
      title: 'The Confirmation Toast at Skyreach',
      location: 'Grand Lodge of Absalom',
      baseSummary:
        'Under the warm lamps of Skyreach Hall, Venture-Captain Ambrus Valsin and the Three Deans formally confirm your four initiates as full Pathfinder Society Field Agents! From your decisive investigations across Absalom and the Cairnlands Causeway ambush to the dual victory beneath Siege Tower Seven and the showdown with Factor Korvyn, your field notes are inked proudly into the Pathfinder Chronicles.',
      xpAward: 500,
      goldAwardPerPc: 10,
      reputationAward: 4,
      factionAffected: 'Grand Archive',
      nextArcTeaser:
        'Your newly confirmed Pathfinders have earned their Wayfinders—and the mysteries unearthed beneath Siege Tower Seven point far beyond Absalom’s walls.',
    },
};
