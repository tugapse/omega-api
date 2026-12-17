// Boxes that move through the tiles, one axis at a time, pushed out of what is
// solid. The step is fixed, so the same input always gives the same run.
import { TileGrid } from "./TileGrid";

/** The length of a step, in seconds. */
export const STEP = 1 / 120;

/** A box: `x` is its middle, `y` its feet. */
export interface Body {
    x: number;
    y: number;
    w: number;
    h: number;
    vx: number;
    vy: number;
    onGround: boolean;
}

export interface Contacts {
    wallLeft: boolean;
    wallRight: boolean;
    /** Came down on the ground in this step. */
    landed: boolean;
    /** The tile the head hit in this step. */
    bumped: { x: number; y: number } | null;
}

const EPS = 1e-6;
/** How far a head may overlap a corner and still slip past it. */
const CORNER_SLIP = 0.22;

export function makeBody(x: number, y: number, w: number, h: number, onGround = false): Body {
    return { x, y, w, h, vx: 0, vy: 0, onGround };
}

export function noContacts(): Contacts {
    return { wallLeft: false, wallRight: false, landed: false, bumped: null };
}

export function overlap(a: Body, b: Body): boolean {
    return Math.abs(a.x - b.x) < (a.w + b.w) / 2 && a.y < b.y + b.h && b.y < a.y + a.h;
}

/** Calls `each` for the tiles a box touches, until it returns true. */
export function someTile(b: Body, each: (x: number, y: number) => boolean): boolean {
    return someTileIn(b.x - b.w / 2, b.y, b.x + b.w / 2, b.y + b.h, each);
}

function someTileIn(x0: number, y0: number, x1: number, y1: number, each: (x: number, y: number) => boolean): boolean {
    for (let x = Math.floor(x0); x <= Math.floor(x1 - EPS); x++) {
        for (let y = Math.floor(y0); y <= Math.floor(y1 - EPS); y++) if (each(x, y)) return true;
    }
    return false;
}

/** Whether a box at (x, y) would be inside something solid. */
export function boxBlocked(grid: TileGrid, x: number, y: number, w: number, h: number): boolean {
    return someTileIn(x - w / 2, y, x + w / 2, y + h, (tx, ty) => grid.solid(tx, ty));
}

/** Moves a body by its speed for one step and stops it at what is solid. */
export function moveBody(grid: TileGrid, b: Body, dt = STEP): Contacts {
    const contacts = noContacts();
    moveAcross(grid, b, dt, contacts);
    moveUpright(grid, b, dt, contacts);
    return contacts;
}

function moveAcross(grid: TileGrid, b: Body, dt: number, contacts: Contacts): void {
    const half = b.w / 2;
    const blocked = (x: number) => boxBlocked(grid, x, b.y, b.w, b.h);
    let x = b.x + b.vx * dt;
    if (b.vx > 0 && blocked(x)) {
        x = Math.floor(x + half - EPS) - half;
        while (blocked(x)) x -= 1;
        b.vx = 0;
        contacts.wallRight = true;
    } else if (b.vx < 0 && blocked(x)) {
        x = Math.floor(x - half) + 1 + half;
        while (blocked(x)) x += 1;
        b.vx = 0;
        contacts.wallLeft = true;
    }
    b.x = x;
}

function moveUpright(grid: TileGrid, b: Body, dt: number, contacts: Contacts): void {
    const wasOnGround = b.onGround;
    const y = b.y + b.vy * dt;
    b.onGround = false;
    if (b.vy > 0) {
        if (boxBlocked(grid, b.x, y, b.w, b.h)) hitCeiling(grid, b, y, contacts);
        else b.y = y;
        return;
    }
    if (boxBlocked(grid, b.x, y, b.w, b.h)) {
        b.y = Math.floor(y) + 1;
        b.vy = 0;
        b.onGround = true;
        contacts.landed = !wasOnGround;
        return;
    }
    if (b.vy === 0 && boxBlocked(grid, b.x, y - 0.02, b.w, 0.02)) b.onGround = true;
    b.y = y;
}

/** A head against a block: it slips past a corner it only clips, or stops and reports the block. */
function hitCeiling(grid: TileGrid, b: Body, y: number, contacts: Contacts): void {
    const half = b.w / 2, row = Math.floor(y + b.h - EPS);
    const left = Math.floor(b.x - half), right = Math.floor(b.x + half - EPS);
    const leftSolid = grid.solid(left, row), rightSolid = grid.solid(right, row);
    if (leftSolid !== rightSolid) {
        const shift = leftSolid ? left + 1 - (b.x - half) : right - (b.x + half);
        if (Math.abs(shift) <= CORNER_SLIP && !boxBlocked(grid, b.x + shift, y, b.w, b.h)) {
            b.x += shift;
            b.y = y;
            return;
        }
    }
    b.y = row - b.h;
    b.vy = 0;
    const middle = Math.floor(b.x);
    contacts.bumped = { x: grid.solid(middle, row) ? middle : leftSolid ? left : right, y: row };
}
