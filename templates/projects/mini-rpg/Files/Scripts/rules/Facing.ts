/** Where a character looks. The rows of a character sheet are in this order. */
export enum Facing { Down = 0, Up = 1, Left = 2, Right = 3 }

/** The way a step goes, one unit long. */
export const FACING_STEP: Record<Facing, [number, number]> = {
    [Facing.Down]: [0, -1], [Facing.Up]: [0, 1], [Facing.Left]: [-1, 0], [Facing.Right]: [1, 0],
};

/** The frames of a walk: the columns of a sheet row are stand, left foot, right foot. */
const WALK = [1, 0, 2, 0];

/** Facing and frames of a top-down character. Pure. */
export class Facings {
    /** Where an input (each of -1, 0 or 1) looks; with no input, it keeps looking where it did. */
    static of(x: number, y: number, before: Facing): Facing {
        if (x === 0 && y === 0) return before;
        // Diagonals keep the facing they started with, if it is one of their two ways.
        const horizontal = x !== 0 ? (x < 0 ? Facing.Left : Facing.Right) : null;
        const vertical = y !== 0 ? (y < 0 ? Facing.Down : Facing.Up) : null;
        if (before === horizontal || before === vertical) return before;
        return vertical ?? horizontal!;
    }

    /**
     * The frame of a 3-column sheet: a row per facing, standing still or
     * walking (`walked`: how far it has walked, in units).
     */
    static frame(facing: Facing, moving: boolean, walked: number, stride = 0.45): number {
        const column = moving ? WALK[Math.floor(walked / stride) % WALK.length] : 0;
        return facing * 3 + column;
    }

    /** The facing that looks from one point to another. */
    static towards(fromX: number, fromY: number, toX: number, toY: number): Facing {
        const dx = toX - fromX, dy = toY - fromY;
        if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? Facing.Left : Facing.Right;
        return dy < 0 ? Facing.Down : Facing.Up;
    }
}
