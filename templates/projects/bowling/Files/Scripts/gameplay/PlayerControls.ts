import { Camera, ClassMetadata, ClassType, NumberRange, Pointer, PointerState, Resources } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { Keys } from "../core/Keys";
import { Signal } from "../core/Signal";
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
 * bowl and curve the swipe for spin. With the keyboard: arrows move, A and D
 * aim, Space bowls, Q and E bowl with spin, P pauses.
 */
export class PlayerControls extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "PlayerControls", type: ClassType.EntityBehaviour, path: "Bowling",
        description: "Turns swipes, taps and keys into moves, aims and throws.",
    };

    /** How far a drag over the whole width moves the ball. Metres. */
    dragReach = new NumberRange(1.5, 0.5, 4, 0.1);
    keyMoveSpeed = new NumberRange(0.6, 0.1, 3, 0.1);
    keyAimSpeed = new NumberRange(0.08, 0.01, 0.5, 0.01);
    keyThrowSpeed = new NumberRange(8, 4, 10, 0.1);
    keySpin = new NumberRange(15, 0, 25, 1);

    readonly onMove = new Signal<number>();
    readonly onTurn = new Signal<number>();
    /** A spot on the floor, in x and z. */
    readonly onAimAt = new Signal<{ x: number; z: number }>();
    readonly onThrow = new Signal<ThrowParams>();
    /** Go on: skip what is being shown. */
    readonly onContinue = new Signal();
    readonly onPause = new Signal();

    private readonly _keys = new Keys();
    private readonly _swipes = new Map<number, Swipe>();
    private _last: Swipe | null = null;
    private _canvas!: HTMLCanvasElement;

    constructor() {
        super("PlayerControls");
    }

    /** The last swipe, to draw its trail. */
    get lastSwipe(): Swipe | null {
        return this._last;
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

    private down(p: PointerState): void {
        this._last = { mode: "undecided", path: [{ x: p.x, y: p.y }], times: [performance.now()] };
        this._swipes.set(p.id, this._last);
    }

    private move(p: PointerState): void {
        const swipe = this._swipes.get(p.id);
        if (!swipe) return;
        const dx = p.x - p.startX, dy = p.y - p.startY;
        if (swipe.mode === "undecided" && Math.hypot(dx, dy) > TAP) swipe.mode = Math.abs(dx) > Math.abs(dy) ? "move" : "throw";
        const last = swipe.path[swipe.path.length - 1];
        if (swipe.mode === "move") this.onMove.emit((p.x - last.x) / this._canvas.clientWidth * this.dragReach.value);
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

    protected override onUpdate(dt: number): void {
        const keys = this._keys;
        const side = Number(keys.held("arrowright")) - Number(keys.held("arrowleft"));
        const turn = Number(keys.held("d")) - Number(keys.held("a"));
        if (side) this.onMove.emit(side * this.keyMoveSpeed.value * dt);
        if (turn) this.onTurn.emit(turn * this.keyAimSpeed.value * dt);
        if (keys.pressed("p", "escape")) this.onPause.emit();
        const straight = keys.pressed(" ", "enter"), left = keys.pressed("q"), right = keys.pressed("e");
        if (!straight && !left && !right) return;
        this.onContinue.emit();
        const spin = this.keySpin.value * (Number(left) - Number(right));
        this.onThrow.emit({ speed: this.keyThrowSpeed.value, angle: 0, spin });
    }
}
