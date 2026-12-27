/** A value from 0 up to, but not including, 1. */
export function randomUnit(): number {
  return (crypto.getRandomValues(new Uint32Array(1))[0] as number) / 2 ** 32
}
