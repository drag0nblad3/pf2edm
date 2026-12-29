import type { DegreeOfSuccess, SkillKey } from '../../../types/pf2e';

export type AcademyBranchId =
  | 'cascade-weavers'
  | 'verdant-canopy'
  | 'monsoon-scribes'
  | 'sunstorm-wardens'
  | 'chroniclers-hearth';

export type AcademyRank = 'initiate' | 'attendant' | 'conversant' | 'lore-speaker';

export type PeerAttitudeTier = 'Indifferent' | 'Friendly' | 'Helpful' | 'Close Ally';

export type ClassroomAdvantageEffect =
  | { readonly kind: 'crit-fail-to-fail'; readonly branch: AcademyBranchId; readonly mode: 'study' | 'cram' }
  | { readonly kind: 'no-cram-fatigue'; readonly branch: AcademyBranchId }
  | { readonly kind: 'success-to-crit'; readonly branch: AcademyBranchId; readonly appliesToCram: boolean }
  | { readonly kind: 'extra-cram-study'; readonly branch: AcademyBranchId; readonly studyCount: 3 }
  | { readonly kind: 'study-fortune-reroll'; readonly branch: AcademyBranchId };

export interface AcademyBranchSpec {
  readonly id: AcademyBranchId;
  readonly name: string;
  readonly virtue: string;
  readonly summary: string;
  readonly skills: readonly (SkillKey | 'lore')[];
  readonly loreSpecialty: string;
  readonly generalFeat: string;
  readonly paragonSummary: string;
}

export interface BranchBenefitTier {
  readonly level: number;
  readonly title: string;
  readonly summary: string;
  readonly bypassesDedicationLock?: boolean;
}

export interface PeerStudentSpec {
  readonly id: string;
  readonly name: string;
  readonly ancestryLabel: string;
  readonly roleLabel: string;
  readonly branch: AcademyBranchId;
  readonly notableSkills: readonly SkillKey[];
  readonly quirk: string;
  readonly summary: string;
  readonly advantageLabel: string;
  readonly advantage: ClassroomAdvantageEffect;
  readonly specialtyUnlock: {
    readonly id: string;
    readonly name: string;
    readonly kind: 'spell' | 'item' | 'formula' | 'lesson';
    readonly description: string;
  };
  readonly campusFavor: {
    readonly id: string;
    readonly title: string;
    readonly skill: SkillKey;
    readonly dc: number;
    readonly prompt: string;
    readonly successSummary: string;
  };
}

export interface CharacterAcademiaRecord {
  readonly characterId: string;
  readonly primaryBranch: AcademyBranchId;
  readonly secondaryBranch: AcademyBranchId;
  readonly primaryLevel: number;
  readonly secondaryLevel: number;
  readonly primaryStarred: boolean;
  readonly secondaryStarred: boolean;
  readonly remedialSkipNext: boolean;
  readonly cramFatiguePending: boolean;
  readonly cramFatiguedToday: boolean;
  readonly perquisiteCompleted: boolean;
  readonly rank: AcademyRank;
  readonly orientationCharm?: string;
  readonly grantedMilestones: readonly string[];
  readonly spiritMask?: {
    readonly motif: string;
    readonly craftedAtMonth: number;
    readonly dailyUsed: boolean;
    readonly tier: 1 | 2 | 3;
  };
}

export interface PeerBondRecord {
  readonly peerId: string;
  readonly attitude: PeerAttitudeTier;
  readonly completedFavorIds: readonly string[];
  readonly advantageUnlocked: boolean;
  readonly specialtyUnlocked: boolean;
}

export interface AcademyChronicleEntry {
  readonly id: string;
  readonly month: number;
  readonly category: 'academia' | 'peer' | 'campus' | 'mask' | 'expedition' | 'rebellion' | 'diplomacy' | 'siege' | 'horizon' | 'ancients';
  readonly summary: string;
  readonly degree?: DegreeOfSuccess;
}

export type Book3TeacherArcId =
  | 'evening-reminiscing'
  | 'runaway-experiment'
  | 'sparring-and-study'
  | 'heroic-tales'
  | 'lifelong-student';

export type IxamaRelicId =
  | 'glazed-vase'
  | 'dragon-rune-bracelet'
  | 'mosaic-name-tile'
  | 'petrified-eggs'
  | 'book1-campus-map';

export type JularaFactionId =
  | 'iron-tail-smiths'
  | 'third-current-guild'
  | 'captain-briar-rains'
  | 'imara-hearthstone';

export type VacantEyeInfiltrationRoute =
  | 'undecided'
  | 'eye-ledge-stairs'
  | 'tooth-moat-boulders'
  | 'secret-cliff-door'
  | 'underwater-cave';

export interface Book3ExpeditionState {
  readonly facultyInducted: boolean;
  readonly ubaInCohort: boolean;
  readonly completedTeacherArcs: readonly Book3TeacherArcId[];
  readonly appraisalPoints: number; // 0–4 Onyija sparring duel
  readonly ibokaDecision: 'undecided' | 'rejoined-expedition' | 'stayed-with-father';
  readonly ixamaRelicsFound: readonly IxamaRelicId[];
  readonly ixamaOutcome: 'unresolved' | 'pacified' | 'slain';
  readonly downtimeMonthsCompleted: number; // 0–3 between Ch 8 & Ch 9
  readonly kituvaRestorationPoints: number; // 0–6+ controlling Ch 9 survival & DCs
  readonly practicalResearchSitesCompleted: readonly ('red-silt-ruins' | 'vacant-eye-observatory')[];
  readonly dragonDiscipleInsightUnlocked: boolean;
  readonly bharlaArmorDestroyed: boolean;
  readonly scaleLordsAllied: boolean;
  readonly veskEndorsed: boolean;
  readonly giftForetoldStatus: 'unclaimed' | 'active' | 'spent';
  readonly vacantEyeRoute: VacantEyeInfiltrationRoute;
  readonly gullyRescued: boolean;
  readonly ibokaRescued: boolean;
  readonly ridingFrogsSecured: boolean;
  readonly halbrixOutcome: 'unresolved' | 'reformed-pact' | 'defeated';
  readonly jularaRecruitedFactions: readonly JularaFactionId[];
  readonly heverinRedeemed: boolean;
  readonly sacrificeClockHours: number; // 0–72 in 12h steps (6 captives, Kolnaka last at 72h)
  readonly sacrificeClockStopped: boolean;
  readonly korideLettersFound: boolean;
}

export type SunboughEthosKey = 'peacemaker' | 'archivist' | 'protector' | 'trickster';

export interface SunboughEthosScores {
  readonly peacemaker: number;
  readonly archivist: number;
  readonly protector: number;
  readonly trickster: number;
}

export interface SunboughYearbookEntry {
  readonly id: string;
  readonly year: number;
  readonly season: string;
  readonly headline: string;
  readonly highlights: readonly string[];
}

export interface SunboughTallTaleRecord {
  readonly id: string;
  readonly title: string;
  readonly enthusiasm: number;
  readonly storyLines: readonly string[];
}

export type SunboughMentorshipStyle = 'structured' | 'creative' | 'field';

export interface SunboughApState extends Record<string, unknown> {
  readonly schemaVersion: 1;
  readonly bookNumber: 1 | 2 | 3 | 4 | 5 | 6;
  readonly academicYear: number;
  readonly academicMonth: number;
  readonly quartermasterCreditGp: number;
  readonly monthlyStipendGp: number;
  readonly characters: Record<string, CharacterAcademiaRecord>;
  readonly peers: Record<string, PeerBondRecord>;
  readonly log: readonly AcademyChronicleEntry[];
  readonly book3?: Book3ExpeditionState;
  readonly book4?: Book4TempleCityState;
  readonly book5?: Book5RedHorizonState;
  readonly book6?: Book6AncientsState;
  /** Remaining seasonal Term Beats (3 per term; refreshed on ADVANCE_TERM_MONTH). */
  readonly termBeatsRemaining?: number;
  /** Friendly+ Spire peer currently accompanying the party as Field Partner. */
  readonly activeFieldPartnerId?: string;
  /** Party's chosen Five-House Approach framing for the next session/commission. */
  readonly activeHouseApproach?: AcademyBranchId;
  /** Soft Magaambyan scholarly standing shaped by how the party resolves problems. */
  readonly ethos?: SunboughEthosScores;
  /** Courtyard Notice Board vignette IDs already resolved. */
  readonly resolvedNoticeIds?: readonly string[];
  /** Living Yearbook cards compiled as seasons turn across the years. */
  readonly yearbookEntries?: readonly SunboughYearbookEntry[];
  /** Completed Tall Tails storytelling performances saved to the chronicle. */
  readonly tallTalesChronicle?: readonly SunboughTallTaleRecord[];
  /** Story inscriptions added to each PC's Spirit Mask at major milestones. */
  readonly maskInscriptions?: Readonly<Record<string, readonly string[]>>;
  /** Book 3 Faculty Desk mentorship style per Teacher Life arc. */
  readonly studentMentorshipStyle?: Readonly<Record<string, SunboughMentorshipStyle>>;
}

export type AcademiaSubsystemAction =
  | {
      readonly type: 'ENROLL_BRANCHES';
      readonly characterId: string;
      readonly primaryBranch: AcademyBranchId;
      readonly secondaryBranch: AcademyBranchId;
    }
  | {
      readonly type: 'STUDY';
      readonly characterId: string;
      readonly track: 'primary' | 'secondary';
      readonly skill: string;
      readonly d20: number;
      readonly modifier: number;
      readonly characterLevel: number;
      readonly rerollD20?: number;
    }
  | {
      readonly type: 'CRAM';
      readonly characterId: string;
      readonly track: 'primary' | 'secondary';
      readonly skill: string;
      readonly rolls: readonly number[];
      readonly modifier: number;
      readonly characterLevel: number;
    }
  | {
      readonly type: 'PRACTICAL_RESEARCH';
      readonly characterId: string;
      readonly track: 'primary' | 'secondary';
      readonly topic: string;
      readonly d20: number;
      readonly modifier: number;
      readonly dc: number;
      readonly characterLevel: number;
    }
  | {
      readonly type: 'ROLL_DAILY_CRAM_FATIGUE';
      readonly characterId: string;
      readonly flatCheckD20: number;
    }
  | {
      readonly type: 'COMPLETE_PERQUISITE';
      readonly characterId: string;
    }
  | {
      readonly type: 'APPLY_LEVEL_UP_STAR_OVERFLOW';
      readonly characterId: string;
      readonly newCharacterLevel: number;
    };

export type PeerBondsSubsystemAction =
  | {
      readonly type: 'IMPROVE_PEER_ATTITUDE';
      readonly peerId: string;
      readonly reason?: string;
    }
  | {
      readonly type: 'COMPLETE_PEER_FAVOR';
      readonly peerId: string;
      readonly characterName: string;
      readonly d20: number;
      readonly modifier: number;
    };

export type CampusLifeSubsystemAction =
  | {
      readonly type: 'ADVANCE_TERM_MONTH';
      readonly partySize: number;
    }
  | {
      readonly type: 'SPEND_QUARTERMASTER_CREDIT';
      readonly offerId: string;
    }
  | {
      readonly type: 'CRAFT_SPIRIT_MASK';
      readonly characterId: string;
      readonly motif: string;
    }
  | {
      readonly type: 'TOGGLE_MASK_ACTIVATION';
      readonly characterId: string;
      readonly dailyUsed: boolean;
    }
  | {
      readonly type: 'SET_FIELD_PARTNER';
      readonly peerId?: string;
    }
  | {
      readonly type: 'SET_HOUSE_APPROACH';
      readonly branch?: AcademyBranchId;
    }
  | {
      readonly type: 'RESOLVE_COURTYARD_NOTICE';
      readonly noticeId: string;
      readonly choiceId: string;
    }
  | {
      readonly type: 'INSCRIBE_SPIRIT_MASK';
      readonly characterId: string;
      readonly inscription: string;
    }
  | {
      readonly type: 'RECORD_TALL_TALE';
      readonly title: string;
      readonly enthusiasm: number;
      readonly storyLines: readonly string[];
    }
  | {
      readonly type: 'SET_MENTORSHIP_STYLE';
      readonly arcId: Book3TeacherArcId;
      readonly style: SunboughMentorshipStyle;
    };

export type Book3ExpeditionSubsystemAction =
  | {
      readonly type: 'INDUCT_BOOK3_FACULTY';
      readonly ubaSparedInBook2?: boolean;
    }
  | {
      readonly type: 'RECORD_TEACHER_ARC';
      readonly arcId: Book3TeacherArcId;
      readonly appraisalPointsDelta?: number;
    }
  | {
      readonly type: 'SET_IBOKA_DECISION';
      readonly decision: 'rejoined-expedition' | 'stayed-with-father';
    }
  | {
      readonly type: 'COLLECT_IXAMA_RELIC';
      readonly relicId: IxamaRelicId;
    }
  | {
      readonly type: 'RESOLVE_IXAMA_PARLEY';
      readonly outcome: 'pacified' | 'slain';
    }
  | {
      readonly type: 'ALLOCATE_BOOK3_DOWNTIME_MONTH';
      readonly characterId: string;
      readonly characterName: string;
      readonly characterLevel: number;
      readonly activity: 'practical-research' | 'rebuild-kituva';
      readonly site?: 'red-silt-ruins' | 'vacant-eye-observatory';
      readonly d20: number;
      readonly modifier: number;
    }
  | {
      readonly type: 'UPDATE_SCALE_LORDS';
      readonly bharlaArmorDestroyed?: boolean;
      readonly scaleLordsAllied?: boolean;
      readonly veskEndorsed?: boolean;
      readonly giftForetoldStatus?: 'unclaimed' | 'active' | 'spent';
    }
  | {
      readonly type: 'UPDATE_VACANT_EYE';
      readonly route?: VacantEyeInfiltrationRoute;
      readonly gullyRescued?: boolean;
      readonly ibokaRescued?: boolean;
      readonly ridingFrogsSecured?: boolean;
      readonly halbrixOutcome?: 'unresolved' | 'reformed-pact' | 'defeated';
    }
  | {
      readonly type: 'RECRUIT_JULARA_FACTION';
      readonly factionId: JularaFactionId;
    }
  | {
      readonly type: 'REDEEM_FATHER_HEVERIN';
    }
  | {
      readonly type: 'ADVANCE_SACRIFICE_CLOCK';
      readonly hoursDelta: number;
      readonly reason?: string;
    }
  | {
      readonly type: 'STOP_SACRIFICE_CLOCK';
      readonly korideLettersFound?: boolean;
    };

export type Book4DelegateId =
  | 'asunna'
  | 'izenna'
  | 'koride'
  | 'mafika'
  | 'nhyra'
  | 'tunde';

export type Book4DignitaryId =
  | 'kiruka'
  | 'four-pillars'
  | 'mbele'
  | 'sihara'
  | 'temba-safu'
  | 'wekes'
  | 'workana'
  | 'zubar';

export interface Book4TempleCityState {
  readonly embassyCommissioned: boolean;
  readonly korideLettersConfronted: boolean;
  readonly activeDelegateId: Book4DelegateId;
  readonly dignitaryInfluence: Readonly<Record<Book4DignitaryId, number>>;
  readonly wonOverDignitaries: readonly Book4DignitaryId[];
  readonly cityLawStrikes: number; // 0–3 (1 warning, 2 fine 100 gp, 3 arrest/expulsion threat)
  readonly combatRusePoints: number; // 0–16+ (Workana Clumsy/Enfeebled 1–4 + wager 100–5,000 gp)
  readonly assassinationFavorStatus: 'locked' | 'ready' | 'spent';
  readonly necropolisResearchCount: number;
  readonly necropolisBarred: boolean;
  readonly wakenaAudienceHeld: boolean;
  readonly twilightLanternFound: boolean;
  readonly middayLanternFound: boolean;
  readonly sewelAllied: boolean;
  readonly gambulaOutcome: 'unresolved' | 'allied' | 'defeated';
  readonly umandaOutcome: 'unresolved' | 'honored' | 'freed' | 'defeated';
  readonly dajermaApotheosis: 'unresolved' | 'ascended' | 'slain';
  readonly tabletsRecovered: number; // 0–4
  readonly goldenPlateMapFound: boolean;
  readonly canopyWrestlingWon: boolean;
  readonly stampedeRescued: boolean;
  readonly nemesisWellVisionSeen: boolean;
  readonly osiburaResearchCount: number;
  readonly treasurePoints: number; // 0–4 redeemable in Osibura
  readonly redeemedOsiburaRewards: readonly string[];
  readonly siegeWavesCleared: number; // 0–5
  readonly workanaSiegeOutcome: 'pending' | 'ruse-weakened' | 'assassinated' | 'defeated';
  readonly eclipseAidTriggered: boolean;
  readonly dimariBroughtToSunbough: boolean;
}

export type Book4TempleCitySubsystemAction =
  | {
      readonly type: 'COMMISSION_MZALA_EMBASSY';
      readonly korideLettersConfronted?: boolean;
    }
  | {
      readonly type: 'SELECT_DELEGATE';
      readonly delegateId: Book4DelegateId;
    }
  | {
      readonly type: 'INFLUENCE_DIGNITARY';
      readonly dignitaryId: Book4DignitaryId;
      readonly characterName: string;
      readonly skill: string;
      readonly d20: number;
      readonly modifier: number;
      readonly rerollD20?: number;
      readonly mentionedRebels?: boolean;
    }
  | {
      readonly type: 'RECORD_CITY_LAW_STRIKE';
      readonly reason: string;
    }
  | {
      readonly type: 'RECORD_COMBAT_RUSE';
      readonly pointsDelta: number;
      readonly note?: string;
    }
  | {
      readonly type: 'PERFORM_NECROPOLIS_RESEARCH';
      readonly characterId: string;
      readonly characterName: string;
      readonly characterLevel: number;
      readonly d20: number;
      readonly modifier: number;
    }
  | {
      readonly type: 'HOLD_WAKENA_AUDIENCE';
    }
  | {
      readonly type: 'UPDATE_ECLIPSE_SHRINE';
      readonly twilightLanternFound?: boolean;
      readonly middayLanternFound?: boolean;
      readonly sewelAllied?: boolean;
      readonly gambulaOutcome?: 'unresolved' | 'allied' | 'defeated';
      readonly umandaOutcome?: 'unresolved' | 'honored' | 'freed' | 'defeated';
      readonly dajermaApotheosis?: 'unresolved' | 'ascended' | 'slain';
      readonly tabletsRecovered?: number;
      readonly goldenPlateMapFound?: boolean;
    }
  | {
      readonly type: 'PERFORM_OSIBURA_RESEARCH';
      readonly characterId: string;
      readonly characterName: string;
      readonly characterLevel: number;
      readonly d20: number;
      readonly modifier: number;
      readonly takeSecretGamble?: boolean;
    }
  | {
      readonly type: 'REDEEM_TREASURE_POINTS';
      readonly cost: 1 | 3;
      readonly rewardName: string;
    }
  | {
      readonly type: 'UPDATE_OSIBURA_AND_SIEGE';
      readonly canopyWrestlingWon?: boolean;
      readonly stampedeRescued?: boolean;
      readonly nemesisWellVisionSeen?: boolean;
      readonly siegeWavesCleared?: number;
      readonly workanaSiegeOutcome?: 'pending' | 'ruse-weakened' | 'assassinated' | 'defeated';
      readonly spendAssassinationFavor?: boolean;
      readonly eclipseAidTriggered?: boolean;
      readonly dimariBroughtToSunbough?: boolean;
    };

export type Book5PrepTopicId =
  | 'crimson-gate'
  | 'iobani-wardens'
  | 'biting-swarms';

export type Book5SemesterEventId =
  | 'diplomatic-dilemma'
  | 'disruptive-admirers'
  | 'riverbank-field-trip'
  | 'assistant-summoner'
  | 'kafira-noodles'
  | 'pollen-for-paintings'
  | 'first-flight'
  | 'pranksters-in-peril'
  | 'prism-divination';

export type Book5IobaniGiftId =
  | 'primal-roar-gorget'
  | 'essays-of-the-ten'
  | 'sun-temple-chronicle'
  | 'warrior-mask-rubbing';

export type Book5IobaniAttitude = 'Hostile' | 'Unfriendly' | 'Indifferent' | 'Friendly' | 'Helpful';

export type Book5SeldaDistrictId = 'industrial' | 'residential' | 'trade';

export type Book5SeldaResolution = 'unresolved' | 'skartik' | 'tan-takna' | 'truce';

export type Book5RaceLegId =
  | 'red-waste'
  | 'scarlet-chasm'
  | 'ikesha-badlands'
  | 'chitin-hivelands';

export type Book5BoardingTier =
  | 'pending'
  | 'unnoticed-choice'
  | 'unnoticed-main-deck'
  | 'high-alert-main-deck'
  | 'cliffside-intercept';

export interface Book5RaceLegRecord {
  readonly completed: boolean;
  readonly racingPoints: number; // -2 to 8
  readonly daysSpent: number;
  readonly speedBoostUsed: boolean;
  readonly combatBypassed: boolean;
}

export interface Book5RedHorizonState {
  // Act I: Faculty Semester & Crimson Plaza
  readonly prepResearch: Readonly<Record<Book5PrepTopicId, number>>; // 0–2 RP each
  readonly drivingLoreRetrained: boolean;
  readonly semesterEventsCompleted: readonly Book5SemesterEventId[];
  readonly flightPhasesCompleted: number; // 0–3
  readonly flightPoints: number; // 0–15+
  readonly airshipName: string;
  readonly seminarLessonPoints: number; // 0–6 (need >=3)
  readonly prismRitualPoints: number; // 0–6 (need >=3)
  readonly queenSorshaContacted: boolean;
  readonly noodleCartsDisarmed: number; // 0–3
  readonly iobaniAttitude: Book5IobaniAttitude;
  readonly iobaniRelicGifts: readonly Book5IobaniGiftId[]; // max 4 (+2 each, up to +8)
  readonly korideTheftRevealed: boolean;
  // Act I Finale: Cathedral of the Hollow & Crimson Gate
  readonly demilichTestPassed: boolean;
  readonly tollvenFreed: boolean;
  readonly taonorOutcome: 'unresolved' | 'bargained' | 'slain';
  readonly dwandorDefeated: boolean;
  readonly dwandorSoulPageDestroyed: boolean;
  readonly cathedralCleared: boolean;
  readonly gateOpened: boolean;
  // Act II: Akitra, Hall of Clarity & Selda
  readonly akitraAcclimated: boolean;
  readonly clarityWardsCleared: number; // 0–4 (B2, B3, B5, B6)
  readonly echoesFreed: boolean;
  readonly seldaResearch: Readonly<Record<Book5SeldaDistrictId, number>>; // 0–5 RP each (15 total)
  readonly prisonerIdentityRevealed: boolean;
  readonly seldaResolution: Book5SeldaResolution;
  readonly sandSkimmersOwned: number; // 0–4
  // Act III: Sand-Skimmer Pursuit & The Mandibles of Ruin
  readonly fuelDaysRemaining: number; // starts at 14
  readonly raceLegs: Readonly<Record<Book5RaceLegId, Book5RaceLegRecord>>;
  readonly airshipBoardingTier: Book5BoardingTier;
  readonly highAlertActive: boolean;
  readonly alertReinforcementMinutes: number; // spawns 3 Mageslayers every 30 min until Queen freed
  readonly labSabotageDiscovered: boolean;
  readonly rejuvenationPodsUsed: boolean;
  readonly firstSunMagePact: boolean;
  readonly chitinQueenFreed: boolean;
  readonly sovereignDefeated: boolean;
  readonly returnedToSunbough: boolean;
}

export type Book5RedHorizonSubsystemAction =
  | {
      readonly type: 'LOG_PREP_RESEARCH';
      readonly topicId: Book5PrepTopicId;
      readonly characterName: string;
      readonly skill: string;
      readonly d20: number;
      readonly modifier: number;
      readonly useLoreDc?: boolean;
    }
  | {
      readonly type: 'RETRAIN_DRIVING_LORE';
      readonly characterName: string;
    }
  | {
      readonly type: 'COMPLETE_SEMESTER_EVENT';
      readonly eventId: Book5SemesterEventId;
      readonly note?: string;
    }
  | {
      readonly type: 'RUN_FLIGHT_PHASE';
      readonly phase: 1 | 2 | 3;
      readonly characterName: string;
      readonly d20: number;
      readonly modifier: number;
    }
  | {
      readonly type: 'NAME_AIRSHIP';
      readonly name: string;
    }
  | {
      readonly type: 'RUN_SEMINAR_CHECK';
      readonly characterName: string;
      readonly tone: 'responsible' | 'standard' | 'reckless';
      readonly d20: number;
      readonly modifier: number;
    }
  | {
      readonly type: 'RUN_PRISM_RITUAL';
      readonly characterName: string;
      readonly useLoreDc?: boolean;
      readonly d20: number;
      readonly modifier: number;
      /** Party members who help; each rolls their own check against the ritual's DC. */
      readonly secondaryCasters?: readonly {
        readonly casterId: string;
        readonly casterName: string;
        readonly skill: string;
        readonly d20: number;
        readonly modifier: number;
      }[];
    }
  | {
      readonly type: 'PRESENT_IOBANI_GIFT';
      readonly giftId: Book5IobaniGiftId;
    }
  | {
      readonly type: 'NEGOTIATE_IOBANI';
      readonly characterName: string;
      readonly d20: number;
      readonly modifier: number;
    }
  | {
      readonly type: 'UPDATE_CATHEDRAL_PROGRESS';
      readonly demilichTestPassed?: boolean;
      readonly tollvenFreed?: boolean;
      readonly taonorOutcome?: 'unresolved' | 'bargained' | 'slain';
      readonly dwandorDefeated?: boolean;
      readonly dwandorSoulPageDestroyed?: boolean;
    }
  | {
      readonly type: 'OPEN_CRIMSON_GATE';
      readonly characterName: string;
      readonly d20: number;
      readonly modifier: number;
    }
  | {
      readonly type: 'CLEAR_CLARITY_WARD';
      readonly sector: 'b2-bythos' | 'b3-hatred' | 'b5-maruts' | 'b6-ravager';
      readonly echoesFreed?: boolean;
    }
  | {
      readonly type: 'RESEARCH_SELDA_DISTRICT';
      readonly districtId: Book5SeldaDistrictId;
      readonly characterName: string;
      readonly skill: string;
      readonly d20: number;
      readonly modifier: number;
    }
  | {
      readonly type: 'RESOLVE_SELDA_FEUD';
      readonly resolution: Exclude<Book5SeldaResolution, 'unresolved'>;
      readonly sandSkimmers?: number;
    }
  | {
      readonly type: 'RUN_RACE_LEG';
      readonly legId: Book5RaceLegId;
      readonly characterName: string;
      readonly skill: string;
      readonly d20: number;
      readonly modifier: number;
      readonly useSpeedBoost?: boolean;
      readonly useDrivingLoreDc?: boolean;
    }
  | {
      readonly type: 'UPDATE_AIRSHIP_STATE';
      readonly highAlertActive?: boolean;
      readonly advanceAlertMinutes?: number;
      readonly labSabotageDiscovered?: boolean;
      readonly rejuvenationPodsUsed?: boolean;
      readonly firstSunMagePact?: boolean;
      readonly chitinQueenFreed?: boolean;
      readonly sovereignDefeated?: boolean;
      readonly returnedToSunbough?: boolean;
    };

export type Book6LuckBeadId =
  | 'sun-bead'
  | 'red-bead'
  | 'crystal-bead'
  | 'leaf-bead'
  | 'golden-fate-bead';

export type Book6DignitaryId =
  | 'mayor-asani'
  | 'father-heverin'
  | 'warder-mponda'
  | 'oracle-umanja';

export type Book6UnshadowedId =
  | 'kweku'
  | 'sadia'
  | 'kess'
  | 'torin'
  | 'koride';

export type Book6KorideShadowId =
  | 'recognition'
  | 'ambition'
  | 'erratic-nature'
  | 'self-importance';

export type Book6ClassmateShadowId =
  | 'kweku'
  | 'sadia'
  | 'kess'
  | 'torin';

export type Book6MaskFeatId =
  | 'mask-of-black-heron'
  | 'mask-of-ibis'
  | 'mask-of-gold-elephant'
  | 'mask-of-sun-leopard'
  | 'mask-of-crimson-crane'
  | 'mask-of-river-croc'
  | 'mask-of-monsoon-serpent'
  | 'mask-of-iron-hippo'
  | 'mask-of-dawn-hawk'
  | 'mask-of-weaver-spider';

export type Book6RescueSiteId =
  | 'interrupted-lesson'
  | 'the-diplomats'
  | 'mistrustful-quartermaster';

export type Book6DefenseZoneId =
  | 'greenhouse-rescue'
  | 'roof-and-sky'
  | 'holding-the-line'
  | 'toppling-tower';

export type Book6AspectId =
  | 'hunger'
  | 'insects'
  | 'immortality';

export type Book6KorideJudgment =
  | 'undecided'
  | 'enforced-sabbatical'
  | 'civic-restitution'
  | 'compassionate-leniency';

export interface Book6DignitaryProgress {
  readonly influence: number;
  readonly discovered: boolean;
  readonly rewardClaimed: boolean;
}

export interface Book6AspectProgress {
  readonly evaluated: boolean;
  readonly critDebuffed: boolean;
  readonly defeated: boolean;
  readonly rivalHealsTriggered: number;
}

export interface Book6AncientsState {
  readonly ceremonyCompleted: boolean;
  readonly warriorNames: Readonly<Record<string, string>>;
  readonly earnedBeads: readonly Book6LuckBeadId[];
  readonly spentBeads: readonly Book6LuckBeadId[];
  readonly luncheonRound: number;
  readonly dignitaries: Readonly<Record<Book6DignitaryId, Book6DignitaryProgress>>;
  readonly barbPeersRescued: readonly ('dario' | 'ndali' | 'zahir')[];
  readonly driedProteasCollected: number;
  readonly unshadowedStatus: Readonly<Record<Book6UnshadowedId, 'pending' | 'spared' | 'slain'>>;
  readonly korideLucidWarningHeard: boolean;
  readonly enteredEndlessTable: boolean;
  readonly endlessTableResearchCount: number;
  readonly drumAssemblyVp: number;
  readonly drumDanceVp: number;
  readonly sandsailerBuilt: boolean;
  readonly sandsailerHullIntegrity: number;
  readonly nyanjaCalmed: boolean;
  readonly ishaWhiskersRestored: boolean;
  readonly korideShadowsRecovered: readonly Book6KorideShadowId[];
  readonly classmateShadowsRecovered: readonly Book6ClassmateShadowId[];
  readonly ravelthreadEscaped: boolean;
  readonly shadowsStitched: boolean;
  readonly eggCrackedLevel20: boolean;
  readonly chosenMaskFeats: Readonly<Record<string, Book6MaskFeatId>>;
  readonly rescueVisitOrder: readonly Book6RescueSiteId[];
  readonly defenseZonesCleared: readonly Book6DefenseZoneId[];
  readonly whistleTowerDamageRounds: number;
  readonly alumniReinforcementsSummoned: boolean;
  readonly aspects: Readonly<Record<Book6AspectId, Book6AspectProgress>>;
  readonly sovereignMindPurged: boolean;
  readonly korideJudgment: Book6KorideJudgment;
  readonly causticGuardianBorn: boolean;
  readonly namedCampusHall: string;
  readonly epilogueSealed: boolean;
}

export type Book6AncientsSubsystemAction =
  | {
      readonly type: 'RUN_CEREMONY_DEMO';
      readonly characterName: string;
      readonly d20: number;
      readonly modifier: number;
    }
  | {
      readonly type: 'SET_WARRIOR_NAME';
      readonly characterId: string;
      readonly warriorName: string;
    }
  | {
      readonly type: 'TOGGLE_LUCK_BEAD';
      readonly beadId: Book6LuckBeadId;
      readonly spent: boolean;
    }
  | {
      readonly type: 'INFLUENCE_LUNCHEON_DIGNITARY';
      readonly dignitaryId: Book6DignitaryId;
      readonly characterName: string;
      readonly mode: 'discover' | 'influence';
      readonly skill: string;
      readonly d20: number;
      readonly modifier: number;
      readonly advanceRound?: boolean;
    }
  | {
      readonly type: 'RESCUE_BARB_CLASSMATE';
      readonly peerId: 'dario' | 'ndali' | 'zahir';
    }
  | {
      readonly type: 'RESOLVE_UNSHADOWED_ENCOUNTER';
      readonly targetId: Book6UnshadowedId;
      readonly outcome: 'spared' | 'slain';
    }
  | {
      readonly type: 'APPROACH_CAUSTIC_EGG';
      readonly withHumility: boolean;
    }
  | {
      readonly type: 'PERFORM_ENDLESS_TABLE_RESEARCH';
      readonly characterId: string;
      readonly characterName: string;
      readonly characterLevel: number;
      readonly d20: number;
      readonly modifier: number;
    }
  | {
      readonly type: 'UPDATE_ENDLESS_TABLE_PROGRESS';
      readonly drumAssemblyVpDelta?: number;
      readonly drumDanceVpDelta?: number;
      readonly sandsailerBuilt?: boolean;
      readonly sandsailerHullDelta?: number;
      readonly nyanjaCalmed?: boolean;
      readonly ishaWhiskersRestored?: boolean;
      readonly recoverKorideShadow?: Book6KorideShadowId;
      readonly recoverAllClassmateShadows?: boolean;
      readonly ravelthreadEscaped?: boolean;
    }
  | {
      readonly type: 'STITCH_SHADOWS_AND_CRACK_EGG';
      readonly beatRavelthreadAmbush?: boolean;
    }
  | {
      readonly type: 'SELECT_MASK_FEAT';
      readonly characterId: string;
      readonly characterName: string;
      readonly maskFeatId: Book6MaskFeatId;
    }
  | {
      readonly type: 'RESOLVE_TIMED_RESCUE';
      readonly siteId: Book6RescueSiteId;
    }
  | {
      readonly type: 'UPDATE_UNFURLING_DEFENSE';
      readonly clearZoneId?: Book6DefenseZoneId;
      readonly whistleTowerRoundsDelta?: number;
      readonly summonAlumni?: boolean;
    }
  | {
      readonly type: 'EVALUATE_OR_DEFEAT_ASPECT';
      readonly aspectId: Book6AspectId;
      readonly mode: 'evaluate' | 'defeat';
      readonly characterName?: string;
      readonly d20?: number;
      readonly modifier?: number;
    }
  | {
      readonly type: 'SEAL_CAMPAIGN_EPILOGUE';
      readonly korideJudgment: Exclude<Book6KorideJudgment, 'undecided'>;
      readonly namedCampusHall: string;
    };




