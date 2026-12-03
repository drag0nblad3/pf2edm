const SAVE_NAMES = { fortitude: 'Fortitude', reflex: 'Reflex', will: 'Will' };

/** Converts Foundry enriched HTML into plain rules text. */
export function cleanText(html) {
  if (!html) return '';
  let t = String(html);
  t = t.replace(/@UUID\[[^\]]*\]\{([^}]*)\}/g, '$1');
  t = t.replace(/@UUID\[[^\]]*?([^\].]+)\]/g, '$1');
  t = t.replace(/@(?:Damage|Template)\[[^\]]*\]\{([^}]*)\}/g, '$1');
  t = t.replace(/@Damage\[\(?([^\[\]]+?)\)?\[([^\]]+)\][^\]]*\]/g, (_m, f, ty) => `${f} ${ty.split(',').join(' ')}`);
  t = t.replace(/@Template\[([^\]]*)\]/g, (_m, inner) => {
    const type = /type:(\w+)/.exec(inner)?.[1] ?? '';
    const dist = /distance:(\d+)/.exec(inner)?.[1] ?? '';
    return `${dist}-foot ${type}`;
  });
  t = t.replace(/@Check\[([^\]]*)\]\{([^}]*)\}/g, '$2');
  t = t.replace(/@Check\[([^\]]*)\]/g, (_m, inner) => {
    const type = (/^(?:type:)?(\w+)/.exec(inner)?.[1] ?? 'check').toLowerCase();
    const dc = /dc:(\d+)/.exec(inner)?.[1];
    const basic = /basic/.test(inner) ? 'basic ' : '';
    const name = SAVE_NAMES[type] ?? type.charAt(0).toUpperCase() + type.slice(1);
    return `${dc ? `DC ${dc} ` : ''}${basic}${name}`;
  });
  t = t.replace(/@Localize\[[^\]]*\]/g, '');
  t = t.replace(/\[\[\/(?:r|br)\s+([^\]#]+?)(?:#[^\]]*)?\]\](?:\{([^}]*)\})?/g, (_m, f, label) => label || f);
  t = t.replace(/<\/(p|li|h\d|tr)>/gi, '\n').replace(/<br\s*\/?>/gi, '\n').replace(/<hr\s*\/?>/gi, '\n');
  t = t.replace(/<[^>]+>/g, '');
  t = t.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  t = t.replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
  return t;
}

export function actionCode(actionType, actionsValue) {
  if (actionType === 'reaction') return 'r';
  if (actionType === 'free') return 'f';
  if (actionType === 'action') return String(actionsValue ?? 1);
  return 'p';
}


// Shared lossful display projection. It deliberately does not preserve a source ID.
export function projectCompactFeat(d){
  const s=d.system;
  const level=s.level?.value ?? 0;
  const category=s.category ?? 'class';
  const traits = s.traits?.value ?? [];
  return {
    n: d.name,
    l: level,
    c: category,
    a: actionCode(s.actionType?.value, s.actions?.value),
    t: traits,
    ...(s.traits?.rarity && s.traits.rarity !== 'common' ? { ra: s.traits.rarity } : {}),
    ...(s.prerequisites?.value?.length ? { pre: s.prerequisites.value.map((p) => p.value).join('; ') } : {}),
    ...(s.frequency?.max ? { fr: `${s.frequency.max}/${s.frequency.per}` } : {}),
    ...(s.trigger ? { tr: cleanText(s.trigger) } : {}),
    ...(s.requirements ? { rq: cleanText(s.requirements) } : {}),
    d: cleanText(s.description?.value),
    src: s.publication?.title ?? '',
    rm: s.publication?.remaster ? 1 : 0,
  };
}
