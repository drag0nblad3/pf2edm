/** A level-up choice such as "Muse: Enigma · Skills: arcana, deception" is stored
 * as one answer. This asks for it one part at a time, offering only parts that
 * lead to a legal answer. */
interface Part { field: string; value: string }
export interface OptionStep {
  /** What is asked, such as "Muse" or "Skill 2". */
  label: string;
  options: string[];
  answer?: string;
  /** Only one legal value, so there is nothing to choose. */
  fixed?: boolean;
  /** The answer is already legal without it. */
  optional?: boolean;
}

const SEVERAL = /^(Skills|Trained)$/;
const partsOf = (option: string): Part[] => option.split(/ \| | · /).flatMap((segment) => {
  const [, field, value] = /^([^:]+): (.+)$/.exec(segment) ?? [];
  if (!field) return [{ field: '', value: segment }];
  return SEVERAL.test(field) ? value.split(', ').map((v) => ({ field, value: v })) : [{ field, value }];
});

/** The values that open an answer and belong to the same question, such as both skills. */
const run = (left: readonly Part[]) => {
  const end = left.findIndex((p) => p.field !== left[0].field);
  return (end < 0 ? left : left.slice(0, end)).map((p) => p.value);
};
/** Pairs listed in one order only ("arcana, deception", never the reverse) can be answered in either order. */
function anyOrder(runs: readonly string[][]) {
  const pairs = new Set(runs.flatMap((r) => r.flatMap((a, i) => r.slice(i + 1).map((b) => `${a}|${b}`))));
  const later = new Set(runs.flatMap((r) => r.slice(1)));
  return runs.some((r) => later.has(r[0])) && ![...pairs].some((p) => pairs.has(p.split('|').reverse().join('|')));
}

/** The questions answered so far plus the next one, and the `option` they make once they are enough. */
export function optionSteps(options: readonly string[], answers: readonly string[]): { steps: OptionStep[]; option?: string } {
  let rows = options.map((option) => ({ option, left: partsOf(option) }));
  const steps: OptionStep[] = [], asked = new Map<string, number>(), given = [...answers];
  while (rows.length) {
    const done = rows.find((r) => !r.left.length);
    rows = rows.filter((r) => r.left.length);
    if (!rows.length) return { steps, option: done?.option };
    const runs = rows.map((r) => run(r.left)), free = anyOrder(runs), { field } = rows[0].left[0];
    const values = [...new Set(runs.flatMap((r) => free ? r : r.slice(0, 1)))];
    const count = (asked.get(field) ?? 0) + 1;
    asked.set(field, count);
    const name = field === 'Skills' ? 'Skill' : field || 'Option';
    const step: OptionStep = { label: count > 1 ? `${name} ${count}` : name, options: values, ...(done ? { optional: true } : {}) };
    steps.push(step);
    if (values.length === 1 && !done) { step.answer = values[0]; step.fixed = true; }
    else {
      const next = given.shift();
      if (!next || !values.includes(next)) return { steps, option: done?.option };
      step.answer = next;
    }
    rows = rows.flatMap((r, i) => {
      const at = free ? runs[i].indexOf(step.answer!) : runs[i][0] === step.answer ? 0 : -1;
      return at < 0 ? [] : [{ option: r.option, left: r.left.filter((_, x) => x !== at) }];
    });
  }
  return { steps };
}
