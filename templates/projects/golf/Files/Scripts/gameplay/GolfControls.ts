import {
    ClassMetadata, ClassType, Input, Pointer, PointerState, Resources, ScriptBehaviour, Signal,
    header, hidden, range, tooltip, unit,
} from "omega-game-engine";
import { backswingPower, gestureToSwing, PathPoint, Swing } from "../rules/swing";

/** A drag shorter than this is a tap. Pixels. */
const TAP = 12;

interface Gesture {
    mode: "undecided" | "aim" | "swing" | "done";
    path: PathPoint[];
}

/**
 * Reads the player: drag sideways to aim, drag down and flick up to hit. Keys
 * and controllers come through the project's actions (Window ▸ Input): "aim",
 * "longerClub", "shorterClub", "swing" (held, it is the backswing), "curve",
 * "map" and "pause".
 */
export class GolfControls extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "GolfControls", type: ClassType.EntityBehaviour, path: "Golf",
        description: "Turns drags, flicks and the project's Input actions into aims and swings.",
    };

    @header("Drag")
    @tooltip("How far a drag over the whole width turns the aim.")
    @unit("rad") @range(0.1, 3, 0.1)
    dragTurn = 0.6;

    @header("Keys and controllers")
    @tooltip("How fast keys or a stick turn the aim.")
    @unit("rad/s") @range(0.05, 2, 0.05)
    keyTurn = 0.35;

    @tooltip("How long \"swing\" is held for full power.")
    @unit("s") @range(0.3, 3, 0.1)
    keyBackswing = 1.1;

    @tooltip("How much of the most curve the keys give.")
    @range(0, 1, 0.05)
    keyCurve = 0.7;

    @hidden readonly onTurn = new Signal<number>();
    /** The share of the backswing, or null when it is called off. */
    @hidden readonly onBackswing = new Signal<number | null>();
    @hidden readonly onSwing = new Signal<Swing>();
    /** One club up (-1) or down (1). */
    @hidden readonly onClub = new Signal<number>();
    @hidden readonly onMap = new Signal();
    /** Go on: skip what is being shown. */
    @hidden readonly onContinue = new Signal();
    @hidden readonly onPause = new Signal();

    private readonly _gestures = new Map<number, Gesture>();
    private _canvas!: HTMLCanvasElement;
    /** Seconds "swing" has been down. */
    private _held = 0;
    private _curve = 0;
    /** "swing" must come up before it can swing again. */
    private _spent = false;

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
        // On a button or a menu: not for the course.
        if (p.overUi) return;
        this._gestures.set(p.id, { mode: "undecided", path: [{ x: p.x, y: p.y, time: performance.now() }] });
        this.onContinue.emit();
    }

    private move(p: PointerState): void {
        const gesture = this._gestures.get(p.id);
        if (!gesture) return;
        const dx = p.x - p.startX, dy = p.y - p.startY, { path } = gesture;
        if (gesture.mode === "undecided" && Math.hypot(dx, dy) > TAP) gesture.mode = Math.abs(dx) > Math.abs(dy) * 1.2 ? "aim" : "swing";
        if (gesture.mode === "aim") this.onTurn.emit((p.x - path[path.length - 1].x) / this._canvas.clientWidth * this.dragTurn);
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

    override update(dt: number): void {
        const side = Input.getAxis("aim");
        if (side) this.onTurn.emit(side * this.keyTurn * dt);
        if (Input.isActionPressed("longerClub")) this.onClub.emit(-1);
        if (Input.isActionPressed("shorterClub")) this.onClub.emit(1);
        if (Input.isActionPressed("map")) this.onMap.emit();
        if (Input.isActionPressed("pause")) this.onPause.emit();
        this.heldSwing(dt);
    }

    /** "swing" takes the club back for as long as it is down, and hits when it is let go. */
    private heldSwing(dt: number): void {
        const down = Input.isActionDown("swing");
        if (!down) this._spent = false;
        if (Input.isActionPressed("swing")) this.onContinue.emit();
        if (down && !this._spent) {
            this._held += dt;
            // The last side asked for stays until the ball is hit.
            this._curve = Input.getAxis("curve") * this.keyCurve || this._curve;
            this.onBackswing.emit(Math.min(1, this._held / this.keyBackswing));
        } else if (this._held) {
            const swing = { power: Math.min(1, this._held / this.keyBackswing), curve: this._curve };
            this._held = this._curve = 0;
            this.onSwing.emit(swing);
        }
    }
}
