/** Averages of a long recording are close to each other; this draws the differences larger than they are. */
const CONTRAST = 1.8;

/** Heights from 0 to 1 of `count` bars that show the whole recording. */
export function waveBars(points: number[], count: number): number[] {
  if (count <= 0) return [];
  if (points.length === 0) return Array<number>(count).fill(0);
  const perBar = points.length / count;
  const levels = Array.from({ length: count }, (_, i) => {
    const from = Math.floor(i * perBar);
    const to = Math.max(from + 1, Math.floor((i + 1) * perBar));
    let sum = 0;
    for (let p = from; p < to; p++) sum += points[p];
    return sum / (to - from);
  });
  const loudest = Math.max(...levels);
  return levels.map((level) => (loudest > 0 ? (level / loudest) ** CONTRAST : 0));
}
