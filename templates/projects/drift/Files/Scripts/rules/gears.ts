/** Where each gear tops out, as a share of the top speed. */
const GEARS = [0.2, 0.38, 0.56, 0.76, 1];
/** The revs a gear starts from. */
const IDLE = 0.18;

/** The revs, 0 to 1, at a share of the top speed: they climb and fall back with every gear. */
export function revs(share: number): number {
    let low = 0;
    for (const top of GEARS) {
        if (share <= top) return IDLE + (1 - IDLE) * ((share - low) / (top - low));
        low = top;
    }
    return 1;
}
