/** How many scholarships each step of the map's colour scale stands for. */
export const STEPS = [
  { from: 1, label: '1' },
  { from: 2, label: '2–3' },
  { from: 4, label: '4+' },
] as const;

/** 0 for none, then 1 to 3. */
export const stepOf = (count: number) => STEPS.filter(({ from }) => count >= from).length;
