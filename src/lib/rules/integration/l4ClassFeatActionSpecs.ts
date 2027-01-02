export const L4_CLASS_FEAT_EFFECT = 'class.l4-feat-action';

export interface L4ActionSpec {
  /** Registered action id: the published feat id, or that id plus a variant suffix. */
  readonly id: string;
  /** Published feat that grants the action (defaults to id). */
  readonly feat?: string;
  readonly name: string;
  /** creature: an enemy unless `ally` is set. */
  readonly target: 'self' | 'creature';
  readonly ally?: true;
  /** With `ally`: any willing creature, the actor included. */
  readonly self?: true;
  readonly traits: readonly string[];
  /** 0 is a free action. */
  readonly cost?: 0 | 1 | 2 | 3;
  /** Dispatched by its own trigger (end of turn), not by the feat's button. */
  readonly triggered?: true;
  /** It lasts 10 minutes or more and costs only actions, so its user can keep it up between fights. */
  readonly keepUp?: {
    /** An impulse: only with the kinetic aura running. */
    readonly aura?: true;
    /** Choices to make beforehand. Without any, who receives it (`party`) or simply on. */
    readonly modes?: readonly { readonly key: string; readonly label: string }[];
    readonly party?: true;
    /** The user's eidolon does it, choosing a smaller size. */
    readonly eidolon?: true;
  };
}

/**
 * Leaf-only manifest of L1-L4 class and archetype feat actions registered through ActionResolver.
 * Keep exact published IDs and zero imports so context/registry modules never form ESM cycles.
 * The board offers every row that is not `triggered` from the feat's own button.
 */
export const L4_CLASS_FEAT_ACTION_SPECS: readonly L4ActionSpec[] = [
  { id: 'feats:HP1DKj4FLwtStzYq', name: 'Sheltering Pulse', target: 'self', traits: ['archetype','manipulate'], cost: 2 },
  { id: 'feats:ho5qkbgW4XxvkXuC', name: 'Spirit of the Blade', target: 'self', traits: ['archetype','flourish'] },
  { id: 'feats:NBvhmNqneeok7ZOr', name: 'Overdrive Ally', target: 'creature', ally: true, traits: ['inventor','manipulate'] },
  { id: 'feats:pe8a7WDz0MIY45uO', name: 'Cutting Heaven, Crushing Earth', target: 'self', traits: [], cost: 0 },
  { id: 'feats:SheifYobjKqyK3Fv', name: 'Tamper', target: 'creature', traits: ['inventor','manipulate'], cost: 1 },
  { id: 'feats:dxUbA1dUEcVHnU5s', name: 'Clockwork Celerity', target: 'self', traits: ['inventor','manipulate','unstable'], cost: 0 },
  // Barbarian
  { id: 'class-features:WZUCvxqbigXos1L9', name: 'Rage', target: 'self', traits: ['barbarian', 'concentrate', 'emotion', 'mental'] },
  { id: 'feats:00OnDt8UEMwfoYWH', name: 'Ghost Wrangler', target: 'self', traits: ['barbarian', 'divine', 'rage'] },
  { id: 'feats:E6fkmjX6b8Nz5B0y', name: 'Creature Comforts', target: 'self', traits: ['barbarian', 'druid'], cost: 0, triggered: true },
  // Ancestry reactions and a free action, asked for by the board right after their trigger (conditionResponses.ts)
  { id: 'feats:jnXNqqRT5Qhw5Zau', name: 'Savor the Hunt', target: 'self', traits: ['bugbear'], cost: 0, triggered: true },
  { id: 'feats:Dc5hLCC2qxCDWjX5', name: 'Tip the Scales', target: 'self', traits: ['kobold'], cost: 0, triggered: true },
  { id: 'feats:PncXj46fgSwTWRl6', name: 'Ankle Bite', target: 'self', traits: ['goblin'], cost: 0, triggered: true },
  // Class and archetype feats asked for the same way (answeringActions.ts)
  { id: 'feats:H318YDsDaFomRrjn', name: 'Claw Snag', target: 'self', traits: ['archetype'], cost: 0, triggered: true },
  { id: 'feats:gVx6ZbeNBhxdGECB', name: 'Talon Sweep', target: 'self', traits: ['archetype'], cost: 0, triggered: true },
  { id: 'feats:SVcaYXIj8rmvg096', name: 'Fight or Flight', target: 'self', traits: ['gunslinger', 'swashbuckler'], cost: 0, triggered: true },
  { id: 'feats:dSSwRyuhKTq1VubX', name: 'Disarming Block', target: 'self', traits: ['archetype'], cost: 0, triggered: true },
  { id: 'feats:HoDs90589eYQwcre', name: 'Disarming Intercept', target: 'self', traits: ['guardian'], cost: 0, triggered: true },
  { id: 'feats:2IO2W09IvwGHvatH', name: 'Graceful Guidance', target: 'creature', ally: true, traits: ['catfolk'] },
  { id: 'feats:VK2vAl1SfI4Qrtkt', name: 'Loyal Empath', target: 'creature', ally: true, traits: ['shoony'] },
  // Sorcerer and investigator level 6
  { id: 'feats:PqZZSo06BH5N7x7C', name: 'Diverting Vortex', target: 'self', traits: ['sorcerer'] },
  { id: 'feats:lG4dYrnkE42IgnGG', name: 'Energy Ward', target: 'self', traits: ['sorcerer'], cost: 0 },
  { id: 'feats:gwIgB6bMh0sruyX7', name: 'Connect the Dots', target: 'creature', traits: ['auditory', 'concentrate', 'investigator', 'linguistic'], cost: 2 },
  // Follow-ups and areas of the same classes
  { id: 'feats:0SjxN3nCZ2tseH5j', name: 'Abscission Shards', target: 'creature', traits: ['archetype'] },
  { id: 'feats:eSq9I2OPDfzhybkr', name: 'Stomp Ground', target: 'self', traits: ['guardian'], cost: 2 },
  // Actions of ancestry feats and heritages (ancestryFeatActions.ts); a heritage's own are listed in ancestryActionIds.ts
  { id: 'actions:hFRHPBj6wjAayNtW', name: 'Jinx', target: 'creature', traits: ['curse', 'occult'], cost: 2 },
  { id: 'actions:ev8OHpBO3xq3Zt08', name: 'Tail Toxin', target: 'self', traits: ['kobold', 'poison'] },
  { id: 'heritages:XeXWsvcWU3Zaj5WC', name: 'Chameleon Colors', target: 'self', traits: [] },
  { id: 'feats:txgCXcNMDe9kO7N8', name: 'Vibrant Display', target: 'self', traits: ['gnome', 'mental', 'visual'] },
  { id: 'feats:6k2wqSQrwThpW7mq', name: 'Fisheye', target: 'self', traits: ['gnome', 'manipulate'] },
  { id: 'feats:1gAehVvstGY885kJ', name: 'Bristle', target: 'self', traits: ['shisk'] },
  { id: 'feats:iY08DGiUW8MVBR5k', name: 'Sheltering Wing', target: 'self', traits: ['dragonblood'] },
  { id: 'feats:NjPZbQjJJIygS1ru', name: 'Shadow Sight', target: 'self', traits: ['fetchling', 'occult'] },
  { id: 'feats:wiV1CBh1OBhQCfbp', name: "Dissolution's Sight", target: 'self', traits: ['occult', 'wayang'] },
  { id: 'feats:nKkbEKbE9vfKWKdd', name: 'Echoes in Stone', target: 'self', traits: ['concentrate', 'dwarf'] },
  { id: 'feats:tB6V6rWv8vAFsKsX', name: 'Nanite Shroud', target: 'self', traits: ['android', 'concentrate'], cost: 2 },
  { id: 'feats:Ewk7h9aQpKvy1RJo', name: 'Extraplanar Haze', target: 'self', traits: ['nephilim'], cost: 2 },
  { id: 'feats:FTmw3W91nHfnAe5S', name: 'Veil of the First World', target: 'self', traits: ['concentrate', 'fadrim', 'primal'], cost: 2 },
  { id: 'feats:wQ9aR5U9phCSM2WW', name: 'Plane Step', target: 'self', traits: ['concentrate', 'jotunborn', 'move', 'occult', 'teleportation'], cost: 2 },
  { id: 'feats:vtCrMziYxNyj8kP7', name: 'Divine Wings', target: 'self', traits: ['divine', 'morph', 'nephilim'], cost: 2 },
  { id: 'feats:FUOUyhHufNH4ri7H', name: 'Wings of Air', target: 'self', traits: ['morph', 'primal', 'sylph'], cost: 2 },
  { id: 'feats:YgytD4HGjWNFwiev', name: 'Arcane Propulsion', target: 'self', traits: ['arcane', 'automaton'], cost: 2 },
  { id: 'feats:ZGT7NLpcvREkJsMd', name: 'Repair Module', target: 'self', traits: ['android', 'concentrate'] },
  { id: 'feats:56HvICglqH7uR3AY', name: 'Cantorian Rejuvenation', target: 'self', traits: ['healing', 'hobgoblin', 'vitality'], cost: 2 },
  { id: 'feats:aBbpdmbMGN5ox0WT', name: 'Quick Recovery', target: 'self', traits: ['yaoguai'], cost: 0 },
  { id: 'feats:bebyS7XJ1Z3S4Ud1', name: "Life's Blood", target: 'creature', ally: true, traits: ['healing', 'samsaran', 'vitality'], cost: 2 },
  { id: 'feats:KU488rIt9bOdTNMA', name: 'Well of Potential', target: 'self', traits: ['kashrishi'] },
  { id: 'feats:foMds7Wn9iavRuHx', name: "Dissolution's Clarity", target: 'self', traits: ['wayang'], cost: 0 },
  { id: 'feats:RxA1PdgGbijkieJD', name: 'Defensive Instincts', target: 'self', traits: ['goloma'] },
  { id: 'feats:GU3EQVOMjD9S2YWj', name: 'Hone Claws', target: 'self', traits: ['lizardfolk'] },
  { id: 'feats:IY86Kvopp4ACuQsw', name: 'Envenom Fangs', target: 'self', traits: ['lizardfolk'] },
  { id: 'feats:7XA3Hm2md2tU9pEz', name: 'Left-Hand Blood', target: 'self', traits: ['kholo'] },
  { id: 'feats:zCNzvAzbugdpHDdq', name: 'Fey Snare', target: 'creature', traits: ['concentrate', 'fadrim', 'manipulate', 'primal'], cost: 2 },
  { id: 'feats:ACXWB7a38ETc32Qj', name: 'Catchy Tune', target: 'self', traits: ['auditory', 'concentrate', 'emotion', 'mental', 'sprite'] },
  { id: 'feats:VtFuhfIIw8OoLF6v', name: 'Alluring Performance', target: 'self', traits: ['incapacitation', 'mental', 'vishkanya', 'visual'], cost: 2 },
  { id: 'feats:80TAzC8XeFKRl7t5', name: 'Warp Likeness', target: 'creature', traits: ['morph', 'occult', 'reflection'] },
  { id: 'feats:IwETJ7fhszmlNo7X', name: 'Moisture Bath', target: 'self', traits: ['manipulate', 'tripkee'] },
  { id: 'feats:HEvk4ja8nJ3RVEqi', name: 'Skin Split', target: 'self', traits: ['nagaji'], cost: 2 },
  { id: 'feats:pF3vNVTgMk2cxFKa', name: 'Dance Against Fear', target: 'self', traits: ['concentrate', 'emotion', 'faun', 'mental'], cost: 2 },
  { id: 'feats:DidzozerKLZ2UYLx', name: 'Fortify Shield', target: 'self', traits: ['oread'] },
  { id: 'feats:LhpE0NsfNwYP6MOz', name: 'Freeze It!', target: 'creature', traits: ['goblin'] },
  { id: 'feats:tPi6FAnHYe6ijuyk', name: 'Wing Buffet', target: 'creature', traits: ['attack', 'dragonblood'], cost: 2 },
  { id: 'feats:WWSwcvIjGUQOKKuD', name: 'Taste Blood', target: 'creature', traits: ['dhampir', 'void'] },
  { id: 'feats:ein1K7P51cs3Qusw', name: "Jotun's Battle Stance", target: 'self', traits: ['jotunborn', 'stance'] },
  { id: 'feats:t3Eky3ijnAJTiCV5', name: 'Towering Presence', target: 'self', traits: ['concentrate', 'divine', 'illusion', 'nephilim', 'polymorph'] },
  { id: 'feats:SWNmYaj0OSPhhIqO', name: 'Mutate Weapon', target: 'self', traits: ['fleshwarp'] },
  { id: 'feats:OjUfwxMcM91CHLHP', name: 'Well-Armed', target: 'self', traits: ['manipulate', 'skeleton'] },
  { id: 'feats:TXGTkh7bcCpFVqFv', name: "Don't Stop Dancing", target: 'creature', ally: true, traits: ['faun', 'visual'] },
  { id: 'feats:VQmKNh0QPHzYMmee', name: 'Treacherous Earth', target: 'self', traits: ['oread'] },
  { id: 'feats:V6b42u8dNn7K6FwJ', name: 'Flowering Path', target: 'self', traits: ['ardande', 'plant', 'primal'], cost: 2 },
  { id: 'feats:mOWtfL7lhW9XpdBN', name: 'Stranglehold', target: 'creature', traits: ['attack', 'bugbear'] },
  { id: 'feats:rnEfO5eyRw7Fywzb', name: 'Tail Spin', target: 'creature', traits: ['attack', 'goblin'], cost: 2 },
  { id: 'feats:U5FcfRvveTKtgebq', name: 'Torch Goblin', target: 'self', traits: ['goblin'] },
  { id: 'feats:rLP6gkn74KxjqUz6', name: 'Glorious Gamtu', target: 'self', traits: ['goblin', 'occult'] },
  { id: 'feats:rLP6gkn74KxjqUz6:hat-trick', name: 'Hat Trick', target: 'self', traits: ['illusion', 'magical', 'manipulate'], cost: 2 },
  { id: 'feats:VcnOEAM3UR7oS0D5', name: 'Razzle-Dazzle', target: 'self', traits: ['gnome'], cost: 0, triggered: true },
  { id: 'feats:d8lWzMTYq91wOgMN', name: 'Polymorphic Escape', target: 'self', traits: ['yaoguai'], cost: 0, triggered: true },
  { id: 'feats:AFEZ3PYAYCdyD1i9', name: 'Keep the Party Going', target: 'self', traits: ['emotion', 'faun', 'mental'], cost: 0, triggered: true },
  { id: 'feats:gKDRnsBPBdhJB0FI', name: 'Avenge in Glory', target: 'self', traits: ['dwarf'], cost: 0, triggered: true },
  { id: 'feats:95PmHIS041KiYIks', name: 'Reassuring Presence', target: 'self', traits: ['anadi', 'auditory', 'visual'], cost: 0, triggered: true },
  { id: 'feats:hSzNtRNwrma81Eeq', name: 'Life-Giving Magic', target: 'self', traits: ['gnome'], cost: 0, triggered: true },
  { id: 'feats:Hmgy0GJKIawAiqHE', name: "Maiden's Mending", target: 'self', traits: ['changeling'], cost: 0, triggered: true },
  { id: 'feats:5lqVFVTA98M6E80o', name: "Caretaker's Restoration", target: 'self', traits: ['jotunborn'], cost: 0, triggered: true },
  { id: 'feats:pQQhrcj1u6hUUc8L', name: 'Keep up Appearances', target: 'self', traits: ['human'], cost: 0, triggered: true },
  { id: 'feats:MXkklchuimVSHZyd', name: 'Theoretical Acumen', target: 'self', traits: ['gnome'], cost: 0, triggered: true },
  { id: 'feats:l4ux6Mn2fklB2cXM', name: 'Evade Doom', target: 'self', traits: ['catfolk'], cost: 0, triggered: true },
  { id: 'feats:0R15gtdXoXbrD8As', name: 'Fortified Mind', target: 'self', traits: ['kashrishi'], cost: 0, triggered: true },
  { id: 'feats:D2tyUKQiDSq3JO1Z', name: 'Vigorous Health', target: 'self', traits: ['hobgoblin'], cost: 0, triggered: true },
  { id: 'feats:MFcsGkzPYaWxwW4d', name: 'Vomit Stomach', target: 'self', traits: ['tripkee'], cost: 0, triggered: true },
  { id: 'feats:ByqxxJkJiNFtjghh', name: 'Mask of Pain', target: 'self', traits: ['orc'], cost: 0, triggered: true },
  { id: 'feats:YeVDITJplindA27l', name: 'Victorious Vigor', target: 'self', traits: ['orc'], cost: 0, triggered: true },
  { id: 'feats:CCY6VsGjp5fdmM6K', name: 'Pride in Arms', target: 'self', traits: ['auditory', 'hobgoblin'], cost: 0, triggered: true },
  { id: 'feats:48crF8lpg78fRdhJ', name: 'Feed on Pain', target: 'self', traits: ['dhampir'], cost: 0, triggered: true },
  { id: 'feats:2NWPxJ23ncTmqP6A', name: 'Inscribed Blast', target: 'self', traits: ['automaton', 'concentrate'], cost: 0, triggered: true },
  { id: 'feats:wjhhlh82MABhfxCO', name: 'Strix Vengeance', target: 'self', traits: ['emotion', 'mental', 'strix'], cost: 0, triggered: true },
  { id: 'feats:TXWxuF8O44zNTUz8', name: 'Thousand-Year Grudge', target: 'self', traits: ['occult', 'samsaran'], cost: 0, triggered: true },
  { id: 'feats:ILJBC1tFusaHVYQI', name: 'Tikling Bird Twirl', target: 'self', traits: ['sarangay'], cost: 0, triggered: true },
  { id: 'feats:Rb3ndqSyDUa6KvOL', name: 'Hasty Celebration', target: 'self', traits: ['emotion', 'tanuki', 'visual'], cost: 0, triggered: true },
  // Reactions to your own skill check, pressed just before it (skillSurge.ts)
  { id: 'feats:JS24EjgLYcHB9E3T', name: 'Nanite Surge', target: 'self', traits: ['android', 'concentrate'], cost: 0 },
  { id: 'feats:lHcDb9oXUdFupRdi', name: 'Incredible Improvisation', target: 'self', traits: ['human'], cost: 0 },
  { id: 'feats:d8SK0BQmTZiJ0VT7', name: 'Community Knowledge', target: 'self', traits: ['concentrate', 'kashrishi', 'occult'], cost: 0 },
  { id: 'class-features:gR8ODlO6au0laXo4', name: 'Tome insight', target: 'creature', traits: ['concentrate'], cost: 0, triggered: true },
  { id: 'feats:WxL8NMW9JQ5igu0C', name: 'Diabolic Certitude', target: 'creature', traits: ['archetype'], cost: 0 },
  // Skill feats (skillFeatActions.ts)
  { id: 'feats:MMaUL7r99DY7nvds', name: 'Comforting Presence', target: 'self', traits: ['concentrate', 'emotion', 'general', 'mental', 'skill'], cost: 0, triggered: true },
  { id: 'feats:WQtt44keeBP8t25P', name: 'Voice Cold as Death', target: 'creature', traits: ['archetype', 'auditory', 'concentrate', 'emotion', 'fear', 'mental', 'skill'] },
  { id: 'feats:n3vpCWPjXAInRTyR', name: 'Snap Out of It! (Pathfinder Agent)', target: 'creature', ally: true, traits: ['archetype', 'skill'], cost: 2 },
  { id: 'feats:RlFZ648UR0Q0YECL', name: 'Chromotherapy', target: 'creature', ally: true, self: true, traits: ['general', 'healing', 'manipulate', 'skill'], cost: 2 },
  { id: 'feats:ZKNQfZkJAKTrrbnp', name: 'Spit-Take', target: 'creature', traits: ['general', 'manipulate', 'skill'] },
  { id: 'feats:ZKNQfZkJAKTrrbnp:drink', feat: 'feats:ZKNQfZkJAKTrrbnp', name: 'Spit-Take', target: 'self', traits: ['general', 'manipulate', 'skill'], cost: 0, triggered: true },
  { id: 'feats:uR62fVC9FyQAMCO1', name: 'Trick Magic Item', target: 'self', traits: ['general', 'manipulate', 'skill'] },
  { id: 'actions:TMBXArwICQRJdwT6', name: "Fey's Fortune", target: 'self', traits: ['concentrate', 'fortune'], cost: 0 },
  { id: 'feats:P9dVBWB8nYZt4AFA', name: 'Sanctify Water', target: 'self', traits: ['general', 'skill'] },
  { id: 'feats:S4emcZI9KsvCjSvF', name: 'Comical Recovery', target: 'self', traits: ['general', 'manipulate', 'skill'], cost: 0, triggered: true },
  { id: 'feats:bJ4tF95Byy7wCS65', name: 'Rolling Landing', target: 'self', traits: ['general', 'skill'], cost: 0, triggered: true },
  { id: 'actions:hB8AWOWSyHCupV8T', feat: 'feats:lYiRilGM8JUPo6ws', name: 'Absorb Magic', target: 'self', traits: ['concentrate', 'magical'], cost: 0, triggered: true },
  // A kineticist's reaction to an enemy in their aura (conditionResponses.ts)
  { id: 'feats:7zFdE4RHd9QJTWig', name: 'Volcanic Escape', target: 'self', cost: 0, triggered: true, traits: ['fire', 'impulse', 'kineticist', 'overflow', 'primal'] },
  // Pressed before a roll that misfortune would spoil; it takes the reaction.
  { id: 'feats:17jjQPpnBkHRkzPE', name: 'Turn Away Misfortune', target: 'self', traits: ['esoterica', 'fortune', 'manipulate', 'occult', 'thaumaturge'], cost: 0 },
  // An ally's reaction to a jump; its button sits with the jumps.
  { id: 'feats:rR4uViPbbKRzf9TE', name: 'Bounce Boost', target: 'creature', ally: true, traits: ['tripkee'], cost: 0, triggered: true },
  // Investigator
  { id: 'feats:3geVePXUZELDVQZG', name: 'Strategic Repose', target: 'self', traits: ['investigator'], cost: 0 },
  // Guardian
  { id: 'feats:sMKUJQ29CYYoB7b0', name: 'Covering Stance', target: 'self', traits: ['guardian', 'stance'] },
  { id: 'feats:sMKUJQ29CYYoB7b0:cover', feat: 'feats:sMKUJQ29CYYoB7b0', name: 'Covering Stance (cover an ally)', target: 'creature', ally: true, traits: ['guardian'], cost: 0, triggered: true },
  { id: 'feats:UKXaMhb9qlPYw1HD', name: 'Hampering Stance', target: 'self', traits: ['aura', 'guardian', 'stance'] },
  { id: 'feats:qD5At83TIxznCwPg', name: 'Shielding Taunt', target: 'creature', traits: ['flourish', 'guardian'] },
  { id: 'feats:eje2BkIpxCrf39E9', name: 'Armored Courage', target: 'self', traits: ['guardian'] },
  // Magus
  { id: 'feats:X9AkydrMdFwg7qIn', name: 'Spell Parry', target: 'self', traits: ['magus'] },
  { id: 'feats:0yPbPVEESwB6Bdfw', name: "Magus's Analysis", target: 'creature', traits: ['concentrate', 'magus'] },
  // Thaumaturge
  { id: 'feats:fUR72e3t7p2IcqqG', name: 'Divine Disharmony', target: 'creature', traits: ['esoterica', 'manipulate', 'thaumaturge'] },
  { id: 'feats:oQVp2UhXVBcELma5', name: 'Root to Life', target: 'creature', ally: true, traits: ['manipulate', 'thaumaturge'] },
  { id: 'feats:oQVp2UhXVBcELma5:blessing', feat: 'feats:oQVp2UhXVBcELma5', name: 'Root to Life (2 actions)', target: 'creature', ally: true, traits: ['auditory', 'manipulate', 'thaumaturge'], cost: 2 },
  { id: 'feats:bPMYOiiqhrb098s6', name: 'Call Implement', target: 'self', traits: ['concentrate', 'esoterica', 'manipulate', 'thaumaturge'] },
  // The Mirror implement's initiate benefit; its buttons sit with the other implements.
  { id: 'actions:Mh4Vdg6gu8g8RAjh', name: "Mirror's Reflection", target: 'self', traits: ['illusion', 'magical', 'manipulate', 'thaumaturge'] },
  { id: 'class-features:AEibGHmDzLiqGR0F', name: 'Shatter your mirror self', target: 'self', traits: [], cost: 0, triggered: true },
  { id: 'actions:Mh4Vdg6gu8g8RAjh:swap', feat: 'actions:Mh4Vdg6gu8g8RAjh', name: 'Act from the other image', target: 'self', traits: [], cost: 0, triggered: true },
  // Summoner and eidolon; their buttons sit with the eidolon.
  { id: 'actions:2KV87ponbWXgGIhZ', name: 'Act Together', target: 'self', traits: ['summoner', 'tandem'], cost: 0, triggered: true },
  { id: 'actions:n5vwBnLSlIXL9ptp', name: 'Manifest Eidolon', target: 'self', traits: ['concentrate', 'manipulate', 'summoner', 'teleportation'], cost: 3, triggered: true },
  { id: 'actions:n5vwBnLSlIXL9ptp:dismiss', feat: 'actions:n5vwBnLSlIXL9ptp', name: 'Manifest Eidolon (unmanifest)', target: 'self', traits: ['concentrate', 'manipulate', 'summoner', 'teleportation'], cost: 3, triggered: true },
  { id: 'feats:xlparPCGhkgjdhx2', name: 'Defend Summoner', target: 'self', traits: ['eidolon', 'evolution', 'summoner'], triggered: true },
  { id: 'feats:qmx8QwVepqI9FqiD', name: 'Tandem Movement', target: 'self', traits: ['summoner', 'tandem'], triggered: true },
  { id: 'feats:RonS3ZJs4poFTckH', name: 'Shrink Down', target: 'self', traits: ['concentrate', 'eidolon', 'evolution', 'summoner'], triggered: true, keepUp: { eidolon: true } },
  { id: 'feats:RonS3ZJs4poFTckH:dismiss', feat: 'feats:RonS3ZJs4poFTckH', name: 'Return to normal size', target: 'self', traits: ['concentrate'], triggered: true },
  { id: 'feats:Bj0GvPgyPiC2kDH1', name: 'Glider Form', target: 'self', traits: ['eidolon', 'evolution', 'move', 'summoner'], triggered: true },
  { id: 'feats:s97nKj9Uye1KXr7A', name: 'Meld into Eidolon', target: 'self', traits: ['summoner'], cost: 3, triggered: true },
  { id: 'class-features:RyHp6642poxvehjy:swarm-form', feat: 'class-features:RyHp6642poxvehjy', name: 'Swarm Form', target: 'self', traits: ['concentrate', 'eidolon'], triggered: true },
  { id: 'actions:4oHjLO6qMfxIchRB', name: 'Haunting Visage', target: 'creature', traits: ['concentrate', 'eidolon', 'manipulate', 'visual'], triggered: true },
  { id: 'actions:Wukpm200zHDuS85V', name: 'Swarming Assault', target: 'self', traits: ['eidolon'], cost: 2, triggered: true },
  // Core L1-L4
  { id: 'feats:3CPKbiweBRzXAJA9', name: 'Spell Protection Array', target: 'self', traits: ['arcane', 'manipulate', 'wizard'] },
  { id: 'feats:3CPKbiweBRzXAJA9:sustain', feat: 'feats:3CPKbiweBRzXAJA9', name: 'Sustain Spell Protection Array', target: 'self', traits: ['concentrate'] },
  { id: 'feats:9j90iE61ZToFR8cu', name: 'Call Wizardly Tools', target: 'self', traits: ['concentrate', 'teleportation', 'wizard'] },
  { id: 'feats:sM3nmDi3PHWI64SH', name: 'Astral Tether', target: 'creature', ally: true, traits: ['occult', 'psychic'] },
  { id: 'feats:N8mhYbr5xBI8jydb', name: 'Violent Unleash', target: 'self', traits: ['mindshift', 'occult', 'psychic'] },
  { id: 'feats:ZHPSASbvbbshq1zG', name: 'Leading Dance', target: 'creature', traits: ['bravado', 'move', 'swashbuckler'] },
  { id: 'feats:nCmsylaV144Pr4TZ', name: 'Bestial Snarling', target: 'self', traits: ['auditory', 'bard', 'emotion', 'fear', 'mental'] },
  { id: 'feats:uWGpR5hfYS9znnxr', name: 'Scatter Swarm', target: 'creature', traits: ['manipulate', 'witch'] },
  { id: 'feats:cErltcAC7OVnIyO1', name: 'Predictable!', target: 'creature', traits: ['rogue'] },
  { id: 'feats:kqW6d3Dfk4nApd7y', name: 'Combat Reading', target: 'creature', traits: ['bard', 'secret'] },
  // Used once the anthem has begun, so the ally who moves is one it already helps.
  { id: 'feats:WRiJn6eLO76Gnuc3', name: 'Zealous Rush', target: 'self', traits: ['cleric'], cost: 0 },
  { id: 'feats:sv3ywEHaab9oZ3Nj', name: 'Courageous Advance', target: 'creature', ally: true, traits: ['auditory', 'bard', 'concentrate', 'spellshape'] },
  { id: 'feats:KMVXUgFArcftg1jQ', name: 'Masquerade of Seasons Stance', target: 'self', traits: ['bard', 'rogue', 'stance', 'swashbuckler'] },
  { id: 'feats:kYccIlNIDYFlJdSf', name: 'Thousand Visions', target: 'self', traits: ['cursebound', 'oracle', 'prediction'], cost: 0 },
  // Marshal (#1132)
  { id: 'feats:bvOsJNeI0ewvQsFa', name: 'Inspiring Marshal Stance', target: 'self', traits: ['archetype', 'aura', 'concentrate', 'stance'] },
  { id: 'feats:R7c4PyTNkZb0yvoT', name: 'Dread Marshal Stance', target: 'self', traits: ['archetype', 'aura', 'concentrate', 'stance'] },
  { id: 'feats:pKNnFOuHBkJEvmS1', name: 'Haft Striker Stance', target: 'self', traits: ['fighter', 'ranger', 'rogue', 'stance'] },
  { id: 'feats:OqqytsF2RIjB0EPR', name: "Devrin's Cunning Stance", target: 'self', traits: ['archetype', 'stance'] },
  // Bellflower Tiller
  { id: 'feats:dPOH2iZ6ZT1jwpz9', name: 'Quick Harvest', target: 'creature', ally: true, traits: ['archetype'] },
  // Chronoskimmer
  { id: 'feats:Ek1CoyGKxsozDsaD', name: 'Guide the Timeline', target: 'creature', ally: true, traits: ['archetype', 'concentrate'] },
  { id: 'feats:Ek1CoyGKxsozDsaD:foe', feat: 'feats:Ek1CoyGKxsozDsaD', name: 'Guide the Timeline (foe)', target: 'creature', traits: ['archetype', 'concentrate'] },
  { id: 'feats:EoKgJXfNfHwsy2sk', name: 'Superimpose Time Duplicates', target: 'self', traits: ['archetype'] },
  // Beastmaster
  { id: 'feats:QBOhIDAIvpHUGSji', name: 'Pack Movement', target: 'self', traits: ['archetype', 'flourish'], cost: 2 },
  { id: 'feats:fJwsZM6WXwP8EStV', name: 'Strategist Stance', target: 'self', traits: ['archetype', 'stance'] },
  { id: 'feats:4Y7wKFogGB0LZ5ZA', name: 'Steel Yourself!', target: 'creature', ally: true, traits: ['archetype', 'auditory', 'concentrate', 'emotion', 'mental'] },
  { id: 'feats:zbnL5OP4zVaNFcq8', name: 'Snap Out of It! (Marshal)', target: 'creature', ally: true, traits: ['archetype', 'auditory', 'concentrate', 'emotion', 'mental'] },
  { id: 'feats:BtZJJClWCpc31Ven', name: 'Push Back the Dead!', target: 'creature', ally: true, traits: ['archetype', 'auditory', 'concentrate', 'emotion', 'mental'] },
  // Commander (#1138)
  { id: 'feats:xEeCaJsQeDtRAVk1', name: 'Plant Banner', target: 'self', traits: ['commander', 'manipulate'] },
  { id: 'feats:L2mQO4q8nPdUDVjO', name: "Banner's Inspiration", target: 'self', traits: ['brandish', 'commander', 'emotion', 'flourish', 'mental', 'visual'] },
  // Kineticist (#1140)
  { id: 'feats:XJCsa3UbQtsKcqve', name: 'Thermal Nimbus', target: 'self', traits: ['fire', 'impulse', 'kineticist', 'primal', 'stance'] },
  { id: 'feats:6dpBiQ9lhgrAQzCd', name: 'Born to the Trees', target: 'creature', ally: true, self: true, cost: 2, traits: ['impulse', 'kineticist', 'morph', 'primal', 'wood'], keepUp: { aura: true, party: true } },
  { id: 'feats:mHvkBdBN4gs6CH1g', name: 'Ravel of Thorns', target: 'self', traits: ['impulse', 'kineticist', 'plant', 'primal', 'stance', 'wood'] },
  { id: 'feats:cZa6br5C3Iyzqqi9', name: 'Hardwood Armor', target: 'self', traits: ['impulse', 'kineticist', 'primal', 'wood'], keepUp: { aura: true, modes: [{ key: 'armor', label: 'Armor only' }, { key: 'shield', label: 'Armor and a wooden shield' }] } },
  { id: 'feats:cZa6br5C3Iyzqqi9:dismiss', feat: 'feats:cZa6br5C3Iyzqqi9', name: 'Dismiss Hardwood Armor', target: 'self', traits: ['concentrate'] },
  { id: 'feats:plEZoAyPwjAOdY4e', name: 'Armor in Earth', target: 'self', traits: ['earth', 'impulse', 'kineticist', 'primal'], keepUp: { aura: true } },
  { id: 'feats:plEZoAyPwjAOdY4e:dismiss', feat: 'feats:plEZoAyPwjAOdY4e', name: 'Dismiss Armor in Earth', target: 'self', traits: ['concentrate'] },
  { id: 'feats:HbdOZ8YTtu8ykASc', name: 'Metal Carapace', target: 'self', traits: ['impulse', 'kineticist', 'metal', 'primal'], keepUp: { aura: true, modes: [{ key: 'armor', label: 'Armor only' }, { key: 'shield', label: 'Armor and a steel shield' }] } },
  { id: 'feats:HbdOZ8YTtu8ykASc:dismiss', feat: 'feats:HbdOZ8YTtu8ykASc', name: 'Dismiss Metal Carapace', target: 'self', traits: ['concentrate'] },
  { id: 'feats:iySa8O4NaTdLPKQl', name: 'Four Winds', target: 'self', cost: 2, traits: ['air', 'impulse', 'kineticist', 'primal'] },
  { id: 'feats:vS3GSv6ndGmh8FXz', name: 'Burning Jet', target: 'self', cost: 2, traits: ['fire', 'impulse', 'kineticist', 'primal'] },
  { id: 'feats:IAo6UeLgWqG7KK1x', name: 'Magnetic Pinions', target: 'self', cost: 3, traits: ['attack', 'impulse', 'kineticist', 'metal', 'overflow', 'primal'] },
  { id: 'feats:YRanyv890fLiyaOY', name: 'Geologic Attunement', target: 'self', traits: ['earth', 'impulse', 'kineticist', 'primal', 'stance'] },
  // The boomerang comes back; its button sits with the impulses.
  { id: 'feats:jSSN8WF65RqNcZhF:return', feat: 'feats:jSSN8WF65RqNcZhF', name: 'Return the boomerang', target: 'self', traits: ['concentrate'], triggered: true },
  { id: 'feats:8GG4h6DbpAEGGETG', name: 'Lightning Dash', target: 'self', cost: 2, traits: ['air', 'electricity', 'impulse', 'kineticist', 'move', 'overflow', 'polymorph', 'primal'] },
  { id: 'feats:OFCeTaAX99YbXOu0', name: 'Lava Leap', target: 'self', cost: 2, traits: ['earth', 'fire', 'impulse', 'kineticist', 'overflow', 'primal'] },
  { id: 'feats:xn6EaAbQlAB5ZGe6', name: 'Winter Sleet', target: 'self', traits: ['cold', 'impulse', 'kineticist', 'primal', 'stance', 'water'] },
  { id: 'feats:YJCAiNpFbX2MIc0G', name: 'Magnetic Field', target: 'self', traits: ['impulse', 'kineticist', 'metal', 'primal', 'stance'] },
  { id: 'feats:YJCAiNpFbX2MIc0G:switch', feat: 'feats:YJCAiNpFbX2MIc0G', name: 'Switch the polarity', target: 'self', traits: [], cost: 0 },
  { id: 'feats:ijsMs8iv9AsHQWrv', name: 'Torrent in the Blood', target: 'self', cost: 2, traits: ['healing', 'impulse', 'kineticist', 'manipulate', 'overflow', 'primal', 'vitality', 'water'] },
  { id: 'feats:YUHSK1ivdT1nLJk3', name: 'Call the Hurricane', target: 'self', cost: 2, traits: ['impulse', 'kineticist', 'overflow', 'primal', 'water'] },
  { id: 'feats:u9ZuPuXj0xA4dHxr', name: 'Cyclonic Ascent', target: 'self', cost: 2, traits: ['air', 'impulse', 'kineticist', 'primal'] },
  { id: 'feats:MRT8BGiIiVYfVcXh', name: 'Eternal Torch', target: 'creature', ally: true, self: true, traits: ['fire', 'impulse', 'kineticist', 'light', 'manipulate', 'primal'], keepUp: { aura: true, party: true } },
  { id: 'feats:MRT8BGiIiVYfVcXh:dismiss', feat: 'feats:MRT8BGiIiVYfVcXh', name: 'Dismiss Eternal Torch', target: 'creature', ally: true, self: true, traits: ['concentrate'] },
  { id: 'feats:apKvJtD1Qpvt3O9f', name: 'Whisper on the Wind', target: 'creature', ally: true, traits: ['air', 'auditory', 'illusion', 'impulse', 'kineticist', 'linguistic', 'primal'] },
  { id: 'feats:S3NFO9meH9b08oiN', name: 'Flashforge', target: 'self', cost: 2, traits: ['impulse', 'kineticist', 'metal', 'primal'] },
  { id: 'class-features:IDBB44egwiQ4qZNh:impulse-junction:air-first', name: 'Air junction', target: 'self', traits: ['air', 'kineticist'], cost: 0, triggered: true },
  // The movement of an air or water gate, offered right after the impulse that opened it.
  { id: 'class-features:IDBB44egwiQ4qZNh:impulse-junction:air', name: 'Air junction', target: 'self', traits: ['air', 'kineticist'], cost: 0, triggered: true },
  { id: 'class-features:IDBB44egwiQ4qZNh:impulse-junction:water', name: 'Water junction', target: 'creature', traits: ['kineticist', 'water'], cost: 0, triggered: true },
  // Other books: alchemist, animist, commander, exemplar, gunslinger, inventor, rogue
  { id: 'feats:vEpM7qYZmBiwBiNT', name: 'Fermenting Liquors', target: 'creature', ally: true, traits: ['alchemist', 'healing', 'manipulate'] },
  { id: 'feats:Gw8tjM91F6i3fOnR', name: 'Relinquish Control', target: 'self', traits: ['animist', 'apparition'], cost: 0 },
  { id: 'feats:oLE64eHT9sB82lTP', name: "Channeler's Stance", target: 'self', traits: ['animist', 'stance'] },
  { id: 'feats:vgR68JyGFRCcTSew', name: 'Channeled Protection', target: 'self', traits: ['animist', 'apparition', 'aura'] },
  { id: 'feats:9L0iFYeSCMvrzme4', name: 'Banner Twirl', target: 'self', traits: ['brandish', 'commander', 'manipulate'] },
  { id: 'feats:KFM6XeDnQoYQsIM5', name: 'Vow of Mortal Defiance', target: 'creature', traits: ['auditory', 'concentrate', 'exemplar', 'linguistic', 'mental'] },
  { id: 'feats:KU6nyh8DyQ7NoRQj', name: 'Ostentatious Reload', target: 'self', traits: ['gunslinger'] },
  { id: 'feats:cexPKeX0kBKGd2TR', name: 'Oil Fire', target: 'creature', traits: ['fire', 'inventor', 'manipulate', 'unstable'] },
  { id: 'feats:B6jXVgfPuPWWLx2K', name: 'Battle Assessment', target: 'creature', traits: ['rogue', 'secret'] },
  // Archetype feats and skill feats of other books. The feat's published id is its ownership.
  { id: 'feats:24LBBYT1op52Pm4J', name: "Hellbreaker's Resolve", target: 'self', traits: ['archetype'] },
  { id: 'feats:SVdYJW5JsOMhAYd0', name: 'Fleet Tempo', target: 'self', traits: ['archetype', 'auditory'], cost: 2 },
  { id: 'feats:tFoInIrUkGlWeNFF', name: 'Face Your Fears', target: 'self', traits: ['archetype', 'emotion', 'mental'] },
  { id: 'feats:1RQLf09kpOO6ljmb', name: 'In Lightning, Life', target: 'creature', ally: true, traits: ['archetype', 'concentrate', 'electricity', 'healing', 'manipulate'] },
  { id: 'feats:TMwqXqqggiblvEGZ', name: 'Commitment to Equality', target: 'creature', ally: true, traits: ['archetype', 'auditory', 'mental', 'skill'], cost: 2 },
  { id: 'feats:5op3m0gwZjL4udit', name: "Duelist's Challenge", target: 'creature', traits: ['archetype'] },
  { id: 'feats:p2McwseYbPZrL5G3', name: 'Fabricate Truth', target: 'creature', traits: ['archetype', 'auditory', 'concentrate', 'emotion', 'linguistic', 'mental'] },
  { id: 'feats:FbzbZc4LGUTcz9tA', name: 'Gunpowder Gauntlet', target: 'creature', traits: ['archetype'] },
  { id: 'feats:81QUajz7ztbVayKK', name: 'Distracting Pratfall', target: 'creature', traits: ['general', 'mental', 'skill', 'visual'] },
  { id: 'feats:xUaEpnfd1FMGNG1z', name: 'Frightful Moan', target: 'self', traits: ['archetype', 'auditory', 'divine', 'emotion', 'fear', 'mental'], cost: 2 },
  { id: 'feats:JoFHG7NjJ6iUNnAY', name: 'Gossamer Blade', target: 'creature', traits: ['archetype'] },
  { id: 'feats:pKoW1X95LjmWn5Jq', name: "Poisoner's Twist", target: 'creature', traits: ['archetype'] },
  { id: 'feats:9gEVyUjYrDLUWieq', name: 'Rend Mimicry', target: 'creature', traits: ['archetype', 'flourish'] },
  { id: 'feats:37uOb0iaWCfTCvBZ', name: 'Harsh Judgement', target: 'creature', traits: ['archetype', 'vigilante'] },
  { id: 'feats:c2UuV5n5leFx9vlU', name: 'Inspiring Recitation', target: 'self', traits: ['archetype', 'concentrate', 'emotion', 'mental'] },
  { id: 'feats:c2UuV5n5leFx9vlU:sustain', feat: 'feats:c2UuV5n5leFx9vlU', name: 'Sustain Inspiring Recitation', target: 'self', traits: ['concentrate'] },
  { id: 'feats:obGGzuPcgO5Xiz6P', name: 'Searing Restoration', target: 'self', traits: ['fire', 'healing', 'inventor', 'manipulate', 'unstable'] },
  // L5-L6 party choices (ancestry & archetype)
  { id: 'feats:1yXmi6vKae6J1A0L', name: 'Stretching Reach', target: 'self', traits: ['minotaur', 'stance'] },
  { id: 'feats:NBDwiz1NDioc2eMP', name: 'Energized Font', target: 'self', traits: ['gnome'] },
  { id: 'actions:xpsD4DsYHKXCB4ac', feat: 'feats:1miLVRtvsnZU6TTk', name: 'Anchor', target: 'self', traits: ['leshy'] },
  { id: 'feats:ShH7Wl7xfJL07DZC', name: 'Leshy Glide', target: 'self', traits: ['leshy', 'move'] },
  { id: 'feats:leVsltEM29FfKSr0', name: 'Briny Beverage', target: 'self', traits: ['gnome', 'manipulate'] },
  { id: 'feats:qz2gKNsHDMITpGPH', name: 'Swamp Stealth', target: 'self', traits: ['elf'] },
  { id: 'feats:zgriBCYR4TmBoDqO', name: 'Forest Stealth', target: 'self', traits: ['elf'] },
  { id: 'feats:0ihK3qYItmi8eVZs', name: 'Eclectic Obsession', target: 'self', traits: ['gnome'] },
  { id: 'feats:MwjnRpVn3br88Caj', name: 'Intuitive Illusions', target: 'self', traits: ['gnome'], cost: 0 },
  { id: 'feats:a9zzu4kb7vstq0HQ', name: 'Cadence Call', target: 'self', traits: ['archetype', 'auditory', 'flourish'] },
  { id: 'feats:azyp4nQgAPDI6nKv', name: 'Dash of Herbs', target: 'creature', ally: true, traits: ['healing', 'impulse', 'kineticist', 'plant', 'primal', 'vitality', 'wood'], cost: 2 },
  { id: 'feats:w0nSRBNwexM5Dh0D', name: 'Whirling Throw', target: 'creature', traits: ['attack', 'monk'] },
  // L7-L8 party choices
  { id: 'feats:ZXaDS4OJvsQYvhBZ', name: 'Submission Hold', target: 'creature', traits: ['archetype'] },
  { id: 'feats:7W5oubPLcxHJdcHX', name: 'Drifting Pollen', target: 'self', traits: ['impulse', 'kineticist', 'plant', 'primal', 'stance', 'wood'] },
  { id: 'feats:pHBHQaqI77pYtaCU', name: 'Sanguivolent Roots', target: 'self', traits: ['impulse', 'kineticist', 'overflow', 'plant', 'primal', 'wood'], cost: 3 },
  // L6-8 Kineticist impulses & stances
  { id: 'feats:zIDG7JvwJNxybwyh', name: 'Ash Strider', target: 'self', cost: 2, traits: ['air', 'composite', 'fire', 'impulse', 'kineticist', 'overflow', 'polymorph', 'primal'] },
  { id: 'feats:4DbkL74DuVbMcYuG', name: 'Clear as Air', target: 'self', cost: 2, traits: ['air', 'illusion', 'impulse', 'kineticist', 'overflow', 'primal'] },
  { id: 'feats:rpBHUvBKodPCHaET', name: 'Crawling Fire', target: 'self', cost: 2, traits: ['fire', 'impulse', 'kineticist', 'manipulate', 'primal'] },
  { id: 'feats:ti6rPcSBsCuyEHqy', name: 'Desert Wind', target: 'self', traits: ['air', 'composite', 'earth', 'impulse', 'kineticist', 'primal', 'stance'] },
  { id: 'feats:E7j1e8R9FXaFUq0V', name: 'Elemental Artillery', target: 'self', cost: 3, traits: ['attack', 'composite', 'impulse', 'kineticist', 'metal', 'primal', 'wood'] },
  { id: 'feats:PkQo8tb0Yby1pFU0', name: 'Fearsome Familiar', target: 'self', cost: 3, traits: ['impulse', 'kineticist', 'primal'] },
  { id: 'feats:RKh9lvo0PdE2Yto4', name: 'Flinging Updraft', target: 'creature', traits: ['air', 'impulse', 'kineticist', 'primal'], cost: 2 },
  { id: 'feats:9L6c9sxweM4IdOse', name: 'Jagged Berms', target: 'self', cost: 3, traits: ['composite', 'earth', 'impulse', 'kineticist', 'overflow', 'primal', 'wood'] },
  { id: 'feats:GabSQXUprub2eyUm', name: 'Lightning Rod', target: 'creature', cost: 3, traits: ['air', 'composite', 'impulse', 'kineticist', 'metal', 'primal'] },
  { id: 'feats:pyaPfKPAN4H7hkLM', name: 'Molten Wire', target: 'creature', cost: 2, traits: ['attack', 'composite', 'fire', 'impulse', 'kineticist', 'metal', 'primal'] },
  { id: 'feats:40mZVDnIP5qBNhTH', name: 'Sand Snatcher', target: 'self', cost: 2, traits: ['earth', 'impulse', 'kineticist', 'primal'] },
  { id: 'feats:f01ieQOcJFY7Ta7m', name: 'Scrap Barricade', target: 'self', cost: 3, traits: ['impulse', 'kineticist', 'manipulate', 'metal', 'overflow', 'primal'] },
  { id: 'feats:f01ieQOcJFY7Ta7m:sustain', feat: 'feats:f01ieQOcJFY7Ta7m', name: 'Sustain Scrap Barricade', target: 'self', traits: ['concentrate'] },
  { id: 'feats:7PjBANpMMoBxTYq3', name: 'Steam Knight', target: 'self', traits: ['composite', 'fire', 'impulse', 'kineticist', 'primal', 'stance', 'water'] },
  { id: 'feats:KqpXb13Scv7uzole', name: 'Tree of Duality', target: 'self', cost: 3, traits: ['air', 'composite', 'impulse', 'kineticist', 'primal', 'wood'] },
  { id: 'feats:zwxRIi0qqmyWlaTd', name: 'Wooden Palisade', target: 'self', cost: 3, traits: ['impulse', 'kineticist', 'manipulate', 'overflow', 'primal', 'wood'] },
  { id: 'feats:zwxRIi0qqmyWlaTd:sustain', feat: 'feats:zwxRIi0qqmyWlaTd', name: 'Sustain Wooden Palisade', target: 'self', traits: ['concentrate'] },
  { id: 'feats:BmngPSf3ZrzcmXcW', name: 'Conductive Sphere', target: 'self', cost: 2, traits: ['electricity', 'impulse', 'kineticist', 'manipulate', 'metal', 'primal'] },
  { id: 'feats:KdKkLGcUYOpI0deP', name: 'Impenetrable Fog', target: 'self', cost: 3, traits: ['impulse', 'kineticist', 'manipulate', 'overflow', 'primal', 'water'] },
  { id: 'feats:ySeT8hrMEPF9AsQu', name: 'Kindle Inner Flames', target: 'self', traits: ['fire', 'impulse', 'kineticist', 'primal', 'stance'] },
  { id: 'feats:9p28s0zg4Vv4r5i2', name: 'Spike Skin', target: 'creature', ally: true, self: true, cost: 2, traits: ['earth', 'impulse', 'kineticist', 'primal'] },
  { id: 'feats:ZvCG3exhs9ZhhKPV', name: 'Swim Through Earth', target: 'self', cost: 2, traits: ['earth', 'impulse', 'kineticist', 'primal'] },
  { id: 'feats:xtXWw3cUnVB25XSV', name: 'Sanctify Armament', target: 'creature', ally: true, self: true, traits: ['cleric', 'divine'] },
  { id: 'feats:gxzTEt37M0z1WY1M', name: 'Spinebreaker', target: 'creature', traits: ['archetype'] },
  { id: 'feats:oHra9QanDFpAZ4hh', name: "Warden's Boon", target: 'creature', ally: true, traits: ['ranger'] },
  { id: 'feats:kPjBGlHMvBqFXNq2', name: 'Cursed Effigy', target: 'creature', traits: ['curse', 'esoterica', 'thaumaturge'] },
  { id: 'feats:a2VAaXMzlQqALJeH', name: 'Share Weakness', target: 'creature', ally: true, traits: ['esoterica', 'manipulate', 'thaumaturge'] },
  // What an animist's vessel spell does when cast or Sustained: free, and only while that moment is open (sustainedGifts.ts).
  { id: 'spells:w4M6Vqvq8k6MOFvj:pulse', feat: 'spells:w4M6Vqvq8k6MOFvj', name: 'Garden of Healing', target: 'self', traits: ['animist', 'aura', 'emotion', 'healing', 'mental'], cost: 0, triggered: true },
  { id: 'spells:h2DLv8TQV0Z83tQp:toxic-prophecy', feat: 'spells:h2DLv8TQV0Z83tQp', name: 'Toxic Prophecy', target: 'creature', traits: ['animist', 'poison'], cost: 0 },
  { id: 'spells:PrlR2sLWeiuTcPF2:burst', feat: 'spells:PrlR2sLWeiuTcPF2', name: 'Earth\u2019s Bile', target: 'self', traits: ['animist', 'earth', 'fire'], cost: 0 },
  { id: 'spells:BhJtCTLbngvZm8EA:change-shape', feat: 'spells:BhJtCTLbngvZm8EA', name: 'Darkened Forest Form', target: 'self', traits: ['animist'], cost: 0 },
];
export const l4ActionFeatId = (spec: L4ActionSpec) => spec.feat ?? spec.id;
