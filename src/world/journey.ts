// Lanterns are breaks you took. They only ever add up: nothing is lost, nothing is locked,
// and a missed day costs you nothing.
export const LEVELS = [
  { at: 0, name: "First Light" },
  { at: 5, name: "Lamp Bearer" },
  { at: 15, name: "Path Walker" },
  { at: 40, name: "Valley Friend" },
  { at: 100, name: "Ridge Keeper" },
  { at: 250, name: "Keeper of the Valley" },
];

export function levelOf(total: number) {
  let i = 0;
  while (i + 1 < LEVELS.length && total >= LEVELS[i + 1].at) i++;
  const next = LEVELS[i + 1];
  const here = LEVELS[i];
  return {
    number: i + 1,
    name: here.name,
    next,
    progress: next ? (total - here.at) / (next.at - here.at) : 1,
  };
}
