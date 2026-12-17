import { ClassMetadata, ClassType, NumberRange, Pointer, PointerState, Resources } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { Keys } from "../core/Keys";
import { Signal } from "../core/Signal";
import { backswingPower, gestureToSwing, PathPoint, Swing } from "../rules/swing";

/** A drag shorter than this is a tap. Pixels. */
const TAP = 12;

interface Gesture {
    mode: "undecided" | "aim" | "swing" | "done";
    path: PathPoint[];
}

/**
 * Reads the player: drag sideways to aim, drag down and flick up to hit. With
 * the keyboard: the side arrows aim, up and down change the club, Space held
 * is the backswing (with Q or E the ball curves), M shows the map, P pauses.
 */
export class GolfControls extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "GolfControls", type: ClassType.EntityBehaviour, path: "Golf",
        description: "Turns drags, flicks and keys into aims and swings.",
    };

    /** How far a drag over the whole width turns the aim. Radians. */
    dragTurn = new NumberRange(0.6, 0.1, 3, 0.1);
    /** Radians per second. */
    keyTurn = new NumberRange(0.35, 0.05, 2, 0.05);
    /** Seconds with the key down for full power. */
    keyBackswing = new NumberRange(1.1, 0.3, 3, 0.1);
    keyCurve = new NumberRange(0.7, 0, 1, 0.05);

    readonly onTurn = new Signal<number>();
    /** The share of the backswing, or null when it is called off. */
    readonly onBackswing = new Signal<number | null>();
    readonly onSwing = new Signal<Swing>();
    /** One club up (-1) or down (1). */
    readonly onClub = new Signal<number>();
    readonly onMap = new Signal();
    /** Go on: skip what is being shown. */
    readonly onContinue = new Signal();
    readonly onPause = new Signal();

    private readonly _keys = new Keys();
    private readonly _gestures = new Map<number, Gesture>();
    private _canvas!: HTMLCanvasElement;
    /** Seconds the swing key has been down. */
    private _held = 0;
    private _curve = 0;
    /** The swing key must come up before it can swing again. */
    private _spent = false;

    constructor() {
        super("GolfControls");
    }

    protected override onStart(): void {
        this._canvas = Resources.for().gl!.canvas as HTMLCanvasElement;
        this.own(Pointer.onDown((p) => this.down(p)));
        this.own(Pointer.onMove((p) => this.move(p)));
        this.own(Pointer.onUp((p) => this.up(p)));
    }

    /** Forgets what is being held, so a press that went on to the next moment is not also a swing there. */
    drop(): void {
        for (const gesture of this._gestures.values()) gesture.mode = "done";
        this._spent = true;
        this._held = this._curve = 0;
    }

    private down(p: PointerState): void {
        this._gestures.set(p.id, { mode: "undecided", path: [{ x: p.x, y: p.y, time: performance.now() }] });
        this.onContinue.emit();
    }

    private move(p: PointerState): void {
        const gesture = this._gestures.get(p.id);
        if (!gesture) return;
        const dx = p.x - p.startX, dy = p.y - p.startY, { path } = gesture;
        if (gesture.mode === "undecided" && Math.hypot(dx, dy) > TAP) gesture.mode = Math.abs(dx) > Math.abs(dy) * 1.2 ? "aim" : "swing";
        if (gesture.mode === "aim") this.onTurn.emit((p.x - path[path.length - 1].x) / this._canvas.clientWidth * this.dragTurn.value);
        path.push({ x: p.x, y: p.y, time: performance.now() });
        if (gesture.mode !== "swing") return;
        // The ball goes the moment the finger turns back up, without waiting for it to lift.
        const swing = gestureToSwing(path, this._canvas.clientHeight);
        if (!swing) return this.onBackswing.emit(backswingPower(path, this._canvas.clientHeight));
        gesture.mode = "done";
        this.onSwing.emit(swing);
    }

    private up(p: PointerState): void {
        const gesture = this._gestures.get(p.id);
        this._gestures.delete(p.id);
        if (gesture?.mode === "swing") this.onBackswing.emit(null);
    }

    protected override onUpdate(dt: number): void {
        const keys = this._keys;
        const side = Number(keys.held("arrowright")) - Number(keys.held("arrowleft"));
        if (side) this.onTurn.emit(side * this.keyTurn.value * dt);
        if (keys.pressed("arrowup")) this.onClub.emit(-1);
        if (keys.pressed("arrowdown")) this.onClub.emit(1);
        if (keys.pressed("m")) this.onMap.emit();
        if (keys.pressed("p", "escape")) this.onPause.emit();
        this.keySwing(dt);
    }

    /** Space takes the club back for as long as it is down, and hits when it is let go. */
    private keySwing(dt: number): void {
        const down = this._keys.held(" ", "enter");
        if (!down) this._spent = false;
        if (this._keys.pressed(" ", "enter")) this.onContinue.emit();
        if (down && !this._spent) {
            this._held += dt;
            if (this._keys.held("q")) this._curve = -this.keyCurve.value;
            if (this._keys.held("e")) this._curve = this.keyCurve.value;
            this.onBackswing.emit(Math.min(1, this._held / this.keyBackswing.value));
        } else if (this._held) {
            const swing = { power: Math.min(1, this._held / this.keyBackswing.value), curve: this._curve };
            this._held = this._curve = 0;
            this.onSwing.emit(swing);
        }
    }
}
