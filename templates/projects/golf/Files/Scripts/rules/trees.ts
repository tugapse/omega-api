import type { BallState } from "./ballFlight";

/** A tree as the ball meets it: a trunk and a round crown of leaves. */
export interface Tree {
    x: number;
    z: number;
    /** The ground's height at the trunk. */
    y: number;
    trunkRadius: number;
    trunkHeight: number;
    /** The height of the crown's centre, its radius across and half its height. */
    crownY: number;
    crownRadius: number;
    crownHeight: number;
}

/** The side of a square of the forest's map. Metres. */
const SQUARE = 8;

/** Trees kept by the square of ground they stand over, so a ball only meets the few around it. */
export class Forest {
    private readonly squares = new Map<string, Tree[]>();

    constructor(readonly trees: readonly Tree[]) {
        for (const tree of trees) {
            const reach = Math.max(tree.crownRadius, tree.trunkRadius), to = (v: number) => Math.floor(v / SQUARE);
            for (let i = to(tree.x - reach); i <= to(tree.x + reach); i++) {
                for (let j = to(tree.z - reach); j <= to(tree.z + reach); j++) this.square(i, j).push(tree);
            }
        }
    }

    private square(i: number, j: number): Tree[] {
        const key = `${i},${j}`;
        let trees = this.squares.get(key);
        if (!trees) this.squares.set(key, trees = []);
        return trees;
    }

    /** The trees that may touch a ball at a spot. */
    near(x: number, z: number): readonly Tree[] {
        return this.squares.get(`${Math.floor(x / SQUARE)},${Math.floor(z / SQUARE)}`) ?? [];
    }
}

/** Trunks turn the ball back; leaves slow it right down. */
export function hitTrees(ball: BallState, forest: Forest, dt: number): void {
    const { pos: p, vel: v } = ball;
    for (const tree of forest.near(p[0], p[2])) {
        const dx = p[0] - tree.x, dz = p[2] - tree.z, away = Math.hypot(dx, dz);
        if (away < tree.trunkRadius && p[1] < tree.y + tree.trunkHeight) {
            bounceOff(ball, tree, away > 1e-6 ? [dx / away, dz / away] : [1, 0]);
            continue;
        }
        const up = (p[1] - tree.crownY) / tree.crownHeight, across = away / tree.crownRadius;
        if (ball.phase !== "flying" || across * across + up * up > 1) continue;
        const keep = Math.exp(-5 * dt);
        for (let k = 0; k < 3; k++) {
            v[k] *= keep;
            ball.spin[k] *= keep;
        }
        ball.inLeaves++;
    }
}

function bounceOff(ball: BallState, tree: Tree, [nx, nz]: [number, number]): void {
    const { pos: p, vel: v } = ball;
    p[0] = tree.x + nx * tree.trunkRadius;
    p[2] = tree.z + nz * tree.trunkRadius;
    const into = v[0] * nx + v[2] * nz;
    if (into >= 0) return;
    v[0] = (v[0] - 1.45 * into * nx) * 0.7;
    v[1] *= 0.7;
    v[2] = (v[2] - 1.45 * into * nz) * 0.7;
    ball.trunkHits++;
}
