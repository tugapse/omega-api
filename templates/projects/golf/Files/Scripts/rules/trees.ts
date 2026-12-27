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
    private readonly _squares = new Map<string, Tree[]>();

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
        let trees = this._squares.get(key);
        if (!trees) this._squares.set(key, trees = []);
        return trees;
    }

    /** The trees that may touch a ball at a spot. */
    near(x: number, z: number): readonly Tree[] {
        return this._squares.get(`${Math.floor(x / SQUARE)},${Math.floor(z / SQUARE)}`) ?? [];
    }
}

/** Trunks turn the ball back; leaves slow it right down. */
export function hitTrees(ball: BallState, forest: Forest, dt: number): void {
    for (const tree of forest.near(ball.pos[0], ball.pos[2])) {
        const [x, y, z] = ball.pos;
        const fromTrunk = Math.hypot(x - tree.x, z - tree.z);
        const hitsTrunk = fromTrunk < tree.trunkRadius && y < tree.y + tree.trunkHeight;
        if (hitsTrunk) bounceOffTrunk(ball, tree);
        else if (ball.phase === "flying" && isInCrown(tree, fromTrunk, y)) slowInLeaves(ball, dt);
    }
}

/** The crown is a ball of leaves, taller or wider: an ellipsoid. */
function isInCrown(tree: Tree, fromTrunk: number, y: number): boolean {
    const across = fromTrunk / tree.crownRadius, up = (y - tree.crownY) / tree.crownHeight;
    return across * across + up * up <= 1;
}

function slowInLeaves(ball: BallState, dt: number): void {
    const keep = Math.exp(-5 * dt);
    ball.vel = ball.vel.map((v) => v * keep);
    ball.spin = ball.spin.map((s) => s * keep);
    ball.inLeaves++;
}

function bounceOffTrunk(ball: BallState, tree: Tree): void {
    const { pos, vel } = ball;
    // Out of the trunk, level: from its middle to the ball.
    const dx = pos[0] - tree.x, dz = pos[2] - tree.z, away = Math.hypot(dx, dz);
    const [outX, outZ] = away > 1e-6 ? [dx / away, dz / away] : [1, 0];
    pos[0] = tree.x + outX * tree.trunkRadius;
    pos[2] = tree.z + outZ * tree.trunkRadius;

    const outSpeed = vel[0] * outX + vel[2] * outZ;
    // It is already on its way out.
    if (outSpeed >= 0) return;
    vel[0] = (vel[0] - 1.45 * outSpeed * outX) * 0.7;
    vel[1] *= 0.7;
    vel[2] = (vel[2] - 1.45 * outSpeed * outZ) * 0.7;
    ball.trunkHits++;
}
