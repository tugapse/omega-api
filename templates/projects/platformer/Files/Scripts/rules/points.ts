/** What things are worth. */
export const POINTS = {
    coin: 200, stomp: 100, kick: 400, secondLeft: 10, bigCoin: 2000, item: 1000, brick: 50, spark: 200, bossHit: 1000, bossDown: 5000,
};

/** The flag pays more the higher it is touched: metres above its foot, and points. */
const FLAG: readonly [number, number][] = [[7.5, 5000], [6, 2000], [4, 800], [2, 400], [0, 100]];

export function flagPoints(height: number): number {
    return (FLAG.find(([from]) => height >= from) ?? FLAG[FLAG.length - 1])[1];
}

/** Enemies stomped without touching the ground pay double each time, up to 1000. */
export function chainPoints(before: number): number {
    return Math.min(1000, POINTS.stomp * 2 ** before);
}
