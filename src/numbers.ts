export const sum = (values: number[]) => values.reduce((total, v) => total + v, 0);

/** Both expect at least one value. */
export const average = (values: number[]) => sum(values) / values.length;

export function median(values: number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : average(sorted.slice(middle - 1, middle + 1));
}
