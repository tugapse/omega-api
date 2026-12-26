import {
    Camera, ClassMetadata, ClassType, Mouse, PhysicsWorld, ScriptBehaviour,
    header, range, tooltip, unit,
} from "omega-game-engine";

/** An angle, in degrees, as the shortest way round: from -180 to 180. */
const shortest = (angle: number): number => ((((angle + 180) % 360) + 360) % 360) - 180;

/** A number that goes after another like something with weight: it starts gently and stops gently. */
class Follower {
    value = 0;
    private speed = 0;

    reset(value: number): void {
        this.value = value;
        this.speed = 0;
    }

    /** One frame closer to `target`; `time` is about how many seconds it stays behind. The same at any frame rate. */
    follow(target: number, time: number, dt: number): void {
        const pull = 2 / Math.max(time, 0.001);
        const left = Math.exp(-pull * dt);
        const away = this.value - target;
        const push = (this.speed + pull * away) * dt;
        this.speed = (this.speed - pull * push) * left;
        this.value = target + (away + push) * left;
    }
}

/**
 * The camera behind the character: put it on the same entity, after what moves
 * it. It follows softly, and the mouse turns it around the character. A click on
 * the game takes the mouse, Esc gives it back. It moves the scene's main camera.
 */
export class PlayerCamera extends ScriptBehaviour {

    static metadata: ClassMetadata = {
        name: "PlayerCamera",
        type: ClassType.EntityBehaviour,
        path: "Scripts",
        description: "Follows the character with the main camera, which the mouse turns around it.",
    };

    @header("Place")
    @range(1.5, 15, 0.1) @unit("m")
    distance = 6.3;

    @range(0, 3, 0.1) @unit("m") @tooltip("The height, over the feet, of the point it looks at")
    lookHeight = 1.2;

    @range(-20, 70, 1) @unit("°") @tooltip("How much it looks down when the game starts")
    startAngle = 17;

    @header("Softness")
    @range(0, 1, 0.01) @unit("s") @tooltip("How long it stays behind the character. 0: stuck to it")
    followTime = 0.25;

    @range(0, 1, 0.01) @unit("s") @tooltip("The same for going up and down: longer, so that jumps do not shake it")
    heightTime = 0.35;

    @range(0, 0.5, 0.01) @unit("s") @tooltip("How long it stays behind the mouse")
    turnTime = 0.08;

    @header("Mouse")
    @range(0.02, 1, 0.01) @unit("°") @tooltip("Degrees for each pixel the mouse moves")
    sensitivity = 0.15;

    @tooltip("Moving the mouse up looks down")
    invertY = false;

    @range(-60, 0, 1) @unit("°") @tooltip("The furthest it looks up")
    lowest = -20;

    @range(10, 85, 1) @unit("°") @tooltip("The furthest it looks down")
    highest = 65;

    @header("Back behind the character")
    @range(0, 180, 5) @unit("°") @tooltip("Degrees per second at which it goes back behind a character that moves. 0: never")
    returnSpeed = 50;

    @range(0, 10, 0.5) @unit("s") @tooltip("How long after the last mouse movement")
    returnDelay = 1.5;

    /** Where the mouse wants it; the followers go after these. */
    private _yaw = 0;
    private _pitch = 0;
    private _turn = new Follower();
    private _tilt = new Follower();
    private _x = new Follower();
    private _y = new Follower();
    private _z = new Follower();
    private _ready = false;
    private _sinceMouse = 0;
    /** How much of the way to its place it has: less with a wall between. */
    private _reach = 1;
    /** Where the character was in the last frame. */
    private _last = [0, 0, 0];

    protected override onStart(): void {
        const canvas = this.scene["gl"].canvas as HTMLCanvasElement;
        const take = (): void => {
            // Refused right after Esc: the next click asks again.
            if (document.pointerLockElement !== canvas) Promise.resolve(canvas.requestPointerLock()).catch(() => {});
        };
        canvas.addEventListener("click", take);
        this.own(() => {
            canvas.removeEventListener("click", take);
            if (document.pointerLockElement === canvas) document.exitPointerLock();
        });
        this._ready = false;
    }

    override update(elapsed: number): void {
        super.update(elapsed);
        const camera = this.scene.getEntities(Camera).find((c) => c.isMain);
        if (!camera || elapsed <= 0) return;
        const [x, feet, z] = this.transform.worldPosition;
        const y = feet + this.lookHeight;
        if (!this._ready) this.placeBehind(x, y, z);
        // Put somewhere else, not walked there: the camera goes along at once.
        const [lx, ly, lz] = this._last;
        if (Math.hypot(x - lx, y - ly, z - lz) > 3) this.placeAt(x, y, z);

        this.look(elapsed);
        this.goBehind(x - this._last[0], z - this._last[2], elapsed);
        this._last = [x, y, z];
        this._turn.follow(this._yaw, this.turnTime, elapsed);
        this._tilt.follow(this._pitch, this.turnTime, elapsed);
        this._x.follow(x, this.followTime, elapsed);
        this._y.follow(y, this.heightTime, elapsed);
        this._z.follow(z, this.followTime, elapsed);

        const turn = (this._turn.value * Math.PI) / 180;
        const tilt = (this._tilt.value * Math.PI) / 180;
        const ahead = [Math.sin(turn) * Math.cos(tilt), -Math.sin(tilt), Math.cos(turn) * Math.cos(tilt)];
        const place = [this._x.value, this._y.value, this._z.value].map((v, i) => v - ahead[i] * this.distance);
        const [px, py, pz] = this.inSight([x, y, z], place, elapsed);
        camera.transform.setWorldPosition(px, py, pz);
        // It looks where it is turned to, not at the character: that is what makes the following soft.
        camera.transform.lookAt(Float32Array.from([px + ahead[0], py + ahead[1], pz + ahead[2]]));
    }

    /** Behind the character at once: the first frame. */
    private placeBehind(x: number, y: number, z: number): void {
        const [fx, , fz] = this.transform.forward;
        this._yaw = (Math.atan2(fx, fz) * 180) / Math.PI;
        this._pitch = this.startAngle;
        this._turn.reset(this._yaw);
        this._tilt.reset(this._pitch);
        this.placeAt(x, y, z);
        this._sinceMouse = this.returnDelay;
        this._ready = true;
    }

    /** With the character at once, turned as it is. */
    private placeAt(x: number, y: number, z: number): void {
        this._x.reset(x);
        this._y.reset(y);
        this._z.reset(z);
        this._last = [x, y, z];
        this._reach = 1;
    }

    /** The mouse turns it, while the game has the mouse. */
    private look(dt: number): void {
        const { x, y } = document.pointerLockElement ? Mouse.mouseMovement : { x: 0, y: 0 };
        this._sinceMouse = x || y ? 0 : this._sinceMouse + dt;
        this._yaw -= x * this.sensitivity;
        const pitch = this._pitch + y * this.sensitivity * (this.invertY ? -1 : 1);
        this._pitch = Math.max(this.lowest, Math.min(this.highest, pitch));
    }

    /** With the mouse still, it goes slowly back behind a character that moves. */
    private goBehind(dx: number, dz: number, dt: number): void {
        const speed = Math.hypot(dx, dz) / dt;
        if (this._sinceMouse < this.returnDelay || speed < 0.5) return;
        const away = shortest((Math.atan2(dx, dz) * 180) / Math.PI - this._yaw);
        // Slower the straighter it runs away from the camera, or towards it: coming closer does not swing it round.
        const step = this.returnSpeed * Math.sin((away * Math.PI) / 180) * Math.min(1, speed / 3) * dt;
        this._yaw += Math.abs(step) > Math.abs(away) ? away : step;
    }

    /** Its place, or nearer to the character if there is something between them. */
    private inSight(from: number[], to: number[], dt: number): number[] {
        const way = to.map((v, i) => v - from[i]);
        const far = Math.hypot(...way) || 1;
        const margin = 0.3;
        const hit = PhysicsWorld.main?.raycast(
            Float32Array.from(from), Float32Array.from(way.map((v) => v / far)), far + margin, true, this.parent,
        );
        const free = hit ? Math.max(0.1, (hit.distance - margin) / far) : 1;
        // In at once, so that it never shows the inside of a wall; out softly.
        this._reach = Math.min(free, this._reach + (free - this._reach) * (1 - Math.exp(-4 * dt)));
        return from.map((v, i) => v + way[i] * this._reach);
    }
}
