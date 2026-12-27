import { Camera, ClassMetadata, ClassType, header, hidden, Input, Pointer, PointerState, range, Resources, ScriptBehaviour, Signal, tooltip, unit } from "omega-game-engine";
import { gestureToThrow, Point, swipeTurn } from "../rules/swipe";
import { ThrowParams } from "../rules/throwing";

/** A drag shorter than this is a tap. Pixels. */
const TAP = 12;

/** A finger or the mouse on the lane, from where it went down. */
export interface Swipe {
    mode: "undecided" | "move" | "throw";
    path: Point[];
    /** The time of each point, in ms. */
    times: number[];
}

/**
 * Reads the player: drag sideways to move, tap the lane to aim, swipe up to
 * bowl and curve the swipe for spin. Keys and controllers come through the
 * project's actions (Window ▸ Input): "move", "turn", "bowl", "bowlLeft" and
 * "bowlRight" (with spin), and "pause".
 */
export class PlayerControls extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "PlayerControls", type: ClassType.EntityBehaviour, path: "Bowling",
        description: "Turns swipes, taps and the project's Input actions into moves, aims and throws.",
    };

    @header("Drag")
    @tooltip("How far a drag over the whole width moves the ball.")
    @unit("m") @range(0.5, 4, 0.1)
    dragReach = 1.5;

    @header("Keys and controllers")
    @unit("m/s") @range(0.1, 3, 0.1)
    keyMoveSpeed = 0.6;

    @tooltip("How fast the aim turns.")
    @unit("rad/s") @range(0.01, 0.5, 0.01)
    keyAimSpeed = 0.08;

    @unit("m/s") @range(4, 10, 0.1)
    keyThrowSpeed = 8;

    @tooltip("The spin of \"bowlLeft\" and \"bowlRight\".")
    @unit("rad/s") @range(0, 25, 1)
    keySpin = 15;

    @hidden readonly onMove = new Signal<number>();
    @hidden readonly onTurn = new Signal<number>();
    /** A spot on the floor, in x and z. */
    @hidden readonly onAimAt = new Signal<{ x: number; z: number }>();
    @hidden readonly onThrow = new Signal<ThrowParams>();
    /** Go on: skip what is being shown. */
    @hidden readonly onContinue = new Signal();
    @hidden readonly onPause = new Signal();

    private readonly _swipes = new Map<number, Swipe>();
    private _last: Swipe | null = null;
    private _canvas!: HTMLCanvasElement;
    /** The bowl keys must come up before they can bowl again. */
    private _mustRelease = false;

    /** The last swipe, to draw its trail. */
    get lastSwipe(): Swipe | null {
        return this._last;
    }

    /** The size of the game's picture, in pixels. */
    get screen(): { width: number; height: number } {
        return { width: this._canvas.clientWidth, height: this._canvas.clientHeight };
    }

    /** Forgets what is being held, so the press that closed a menu does not also bowl. */
    drop(): void {
        this._swipes.clear();
        this._mustRelease = true;
    }

    isHeld(swipe: Swipe): boolean {
        return [...this._swipes.values()].includes(swipe);
    }

    protected override onStart(): void {
        this._canvas = Resources.for().gl!.canvas as HTMLCanvasElement;
        this.own(Pointer.onDown((p) => this.down(p)));
        this.own(Pointer.onMove((p) => this.move(p)));
        this.own(Pointer.onUp((p) => this.up(p)));
    }

    // --- Fingers and the mouse ---

    private down(p: PointerState): void {
        // On a button or a menu: not for the lane.
        if (p.overUi) return;
        this._last = { mode: "undecided", path: [{ x: p.x, y: p.y }], times: [performance.now()] };
        this._swipes.set(p.id, this._last);
    }

    private move(p: PointerState): void {
        const swipe = this._swipes.get(p.id);
        if (!swipe) return;
        const dx = p.x - p.startX, dy = p.y - p.startY;
        if (swipe.mode === "undecided" && Math.hypot(dx, dy) > TAP) swipe.mode = Math.abs(dx) > Math.abs(dy) ? "move" : "throw";
        const last = swipe.path[swipe.path.length - 1];
        if (swipe.mode === "move") this.onMove.emit((p.x - last.x) / this._canvas.clientWidth * this.dragReach);
        swipe.path.push({ x: p.x, y: p.y });
        swipe.times.push(performance.now());
    }

    private up(p: PointerState): void {
        const swipe = this._swipes.get(p.id);
        this._swipes.delete(p.id);
        if (swipe?.mode === "undecided") this.tap(p);
        if (swipe?.mode !== "throw") return;
        const { x, y } = Pointer.velocity(p, 100);
        const turn = swipeTurn(swipe.path);
        const bowled = gestureToThrow(x, y, p.x - p.startX, p.y - p.startY, this._canvas.clientHeight, turn);
        if (bowled) this.onThrow.emit(bowled);
    }

    private tap(p: PointerState): void {
        this.onContinue.emit();
        const ray = Camera.mainCamera!.screenToWorldRay([p.x, p.y], this._canvas.clientWidth, this._canvas.clientHeight);
        if (ray.direction[1] > -1e-4) return;
        const distance = -ray.origin[1] / ray.direction[1];
        this.onAimAt.emit({ x: ray.origin[0] + ray.direction[0] * distance, z: ray.origin[2] + ray.direction[2] * distance });
    }

    // --- Keys and controllers ---

    override update(dt: number): void {
        const side = Input.getAxis("move"), turn = Input.getAxis("turn");
        if (side) this.onMove.emit(side * this.keyMoveSpeed * dt);
        if (turn) this.onTurn.emit(turn * this.keyAimSpeed * dt);
        if (Input.isActionPressed("pause")) this.onPause.emit();

        if (this._mustRelease) this._mustRelease = ["bowl", "bowlLeft", "bowlRight"].some((action) => Input.isActionDown(action));
        else if (Input.isActionPressed("bowl")) this.bowl(0);
        else if (Input.isActionPressed("bowlLeft")) this.bowl(this.keySpin);
        else if (Input.isActionPressed("bowlRight")) this.bowl(-this.keySpin);
    }

    private bowl(spin: number): void {
        this.onContinue.emit();
        this.onThrow.emit({ speed: this.keyThrowSpeed, angle: 0, spin });
    }
}
