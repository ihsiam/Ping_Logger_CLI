export function isUp(result: number | null): boolean {
  return result !== null && result >= 200 && result < 400;
}
