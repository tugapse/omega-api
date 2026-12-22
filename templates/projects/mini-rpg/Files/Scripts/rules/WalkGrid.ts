/** A box by its centre and half sizes, in world units. */
export interface Box {
    x: number;
    y: number;
    halfWidth: number;
    halfHeight: number;
}

/** Whether the cell at (x, y) blocks: x and y are whole cell numbers. */
export type SolidAt = (cellX: number, cellY: number) => boolean;

/** How far from a wall a box stops, so that it never sits exactly on a cell's edge. */
const GAP = 0.001;

/**
 * Walking on a grid of one-unit cells, cell (0, 0) from (0, 0) to (1, 1):
 * a box moves along x, then along y, and stops at the first solid cell on the
 * way. Moving each axis on its own lets it slide along walls. Pure.
 */
export class WalkGrid {
    constructor(private readonly _solidAt: SolidAt) { }

    /** Whether any cell under the box is solid. */
    blocked(box: Box): boolean {
        const x0 = Math.floor(box.x - box.halfWidth), x1 = Math.floor(box.x + box.halfWidth - GAP);
        const y0 = Math.floor(box.y - box.halfHeight), y1 = Math.floor(box.y + box.halfHeight - GAP);
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (this._solidAt(x, y)) return true;
        return false;
    }

    /** Where the box ends after trying to move by (dx, dy). Steps of at most half a cell, so nothing is skipped. */
    move(box: Box, dx: number, dy: number): { x: number; y: number } {
        let { x, y } = box;
        const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 0.5));
        for (let i = 0; i < steps; i++) {
            x = this.slide(x, y, dx / steps, box, "x");
            y = this.slide(x, y, dy / steps, box, "y");
        }
        return { x, y };
    }

    private slide(x: number, y: number, d: number, box: Box, axis: "x" | "y"): number {
        const from = axis === "x" ? x : y;
        if (d === 0) return from;
        const next = { ...box, x: axis === "x" ? x + d : x, y: axis === "y" ? y + d : y };
        if (!this.blocked(next)) return from + d;
        // Up against the edge of the cell in the way (never past where it started).
        const half = axis === "x" ? box.halfWidth : box.halfHeight;
        const against = d > 0 ? Math.floor(from + half + d - GAP) - half - GAP : Math.floor(from - half + d) + 1 + half + GAP;
        const stop = d > 0 ? Math.max(from, against) : Math.min(from, against);
        const at = { ...box, x: axis === "x" ? stop : x, y: axis === "y" ? stop : y };
        return this.blocked(at) ? from : stop;
    }
}
