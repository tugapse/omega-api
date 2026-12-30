import { ClassMetadata, ClassType, Keyboard, Mouse, range, ScriptBehaviour, TerrainBehaviour } from "omega-game-engine";

type Point = [number, number, number];

/** Where the tour goes, and what it looks at from there. */
const TOUR: { at: Point; look: Point }[] = [
    { at: [-14, 15, 150], look: [-52, 5, 116] },
    { at: [-32, 11, 134], look: [-58, 6, 108] },
    { at: [-48, 9, 124], look: [-36, 6, 104] },
    { at: [-24, 11, 117], look: [10, 5, 106] },
    { at: [5, 9, 112], look: [26, 5, 96] },
    { at: [22, 7, 96], look: [37, 6, 60] },
    { at: [37, 6, 64], look: [41, 9, 10] },
    { at: [40, 6, 22], look: [26, 14, -40] },
    { at: [24, 9, -28], look: [3, 15, -90] },
    { at: [4, 12, -80], look: [1, 12, -150] },
    { at: [2, 34, -120], look: [12, 24, -40] },
    { at: [22, 48, -40], look: [-10, 14, 70] },
    { at: [20, 44, 50], look: [-50, 6, 120] },
    { at: [14, 28, 125], look: [-56, 5, 116] },
];

/** A smooth way through four points, from the second to the third. */
function between(a: number, b: number, c: number, d: number, t: number): number {
    return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
}

/** On a camera: flies over the valley by itself, until a movement key is pressed; then you walk. T: the tour again. */
export class VillageWalk extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "VillageWalk", type: ClassType.EntityBehaviour, path: "Showcase",
        description: "A tour of the valley. W A S D or the arrows: walk; mouse button: look around; Shift: run; T: the tour again.",
    };

    /** Seconds from one place of the tour to the next. */
    @range(2, 20, 0.5)
    secondsPerPlace = 7;
    /** Metres a second on foot. */
    @range(1, 10, 0.5)
    walkSpeed = 3;
    /** How high the eyes are, in metres. */
    @range(0.5, 3, 0.05)
    eyes = 1.7;

    private _walking = false;
    private _time = 0;
    private _yaw = 0;
    private _pitch = 0;

    protected override onStart(): void {
        this._time = 0;
        this._walking = false;
        this.fly(0);
    }

    override update(dt: number): void {
        if (Keyboard.isKeyPressed("t")) this._walking = false;
        const ahead = this.held("w", "arrowup") - this.held("s", "arrowdown");
        const side = this.held("d", "arrowright") - this.held("a", "arrowleft");
        if (!this._walking && (ahead || side)) this.land();
        if (this._walking) this.walk(ahead, side, dt);
        else this.fly(dt);
    }

    private held(...keys: string[]): number {
        return keys.some((key) => Keyboard.isKeyDown(key)) ? 1 : 0;
    }

    private fly(dt: number): void {
        this._time += dt / this.secondsPerPlace;
        const i = Math.floor(this._time), t = this._time - i;
        const [a, b, c, d] = [-1, 0, 1, 2].map((k) => TOUR[(i + k + TOUR.length) % TOUR.length]);
        const along = (key: "at" | "look") => [0, 1, 2].map((n) => between(a[key][n], b[key][n], c[key][n], d[key][n], t)) as Point;
        const at = along("at");
        this.transform.setLocalPosition(at[0], Math.max(at[1], this.groundAt(at[0], at[2]) + 2.5), at[2]);
        this.transform.lookAt(along("look"));
    }

    /** From the tour to the ground under it, looking the same way. */
    private land(): void {
        const [x, y, z] = this.transform.forward;
        this._yaw = Math.atan2(x, z);
        this._pitch = Math.asin(Math.max(-1, Math.min(1, y))) * 0.3;
        this._walking = true;
    }

    private walk(ahead: number, side: number, dt: number): void {
        if (Mouse.mouseButtonDown[0]) {
            this._yaw -= Mouse.mouseMovement.x * 0.003;
            this._pitch = Math.max(-1.3, Math.min(1.3, this._pitch - Mouse.mouseMovement.y * 0.003));
        }
        const [x, y, z] = this.transform.localPosition, sin = Math.sin(this._yaw), cos = Math.cos(this._yaw);
        const speed = (this.walkSpeed * (Keyboard.isKeyDown("shift") ? 3 : 1) * dt) / (Math.hypot(ahead, side) || 1);
        const toX = x + (sin * ahead - cos * side) * speed, toZ = z + (cos * ahead + sin * side) * speed;
        const height = this.groundAt(toX, toZ) + this.eyes;
        // Not up a cliff, nor over the edge of the land.
        const blocked = height - y > 0.4 && height - y > Math.hypot(toX - x, toZ - z) * 1.6 && y - this.groundAt(x, z) < this.eyes + 0.5;
        const [px, pz] = blocked ? [x, z] : [toX, toZ], wanted = blocked ? this.groundAt(x, z) + this.eyes : height;
        this.transform.setLocalPosition(px, y + (wanted - y) * (1 - Math.exp(-dt * 8)), pz);
        const flat = Math.cos(this._pitch), [ex, ey, ez] = this.transform.localPosition;
        this.transform.lookAt([ex + sin * flat, ey + Math.sin(this._pitch), ez + cos * flat]);
    }

    private groundAt(x: number, z: number): number {
        return Math.max(0, this.find(TerrainBehaviour)?.heightAt(x, z) ?? 0);
    }
}
