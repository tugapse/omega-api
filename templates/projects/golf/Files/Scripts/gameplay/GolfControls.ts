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
    private _heldTime = 0;
    private _curve = 0;
    /** "swing" must come up before it can swing again. */
    private _mustRelease = false;

    protected override onStart(): void {
        this._canvas = Resources.for().gl!.canvas as HTMLCanvasElement;
        this.own(Pointer.onDown((pointer) => this.down(pointer)));
        this.own(Pointer.onMove((pointer) => this.move(pointer)));
        this.own(Pointer.onUp((pointer) => this.up(pointer)));
    }

    /** Forgets what is being held, so a press that went on to the next moment is not also a swing there. */
    drop(): void {
        for (const gesture of this._gestures.values()) gesture.mode = "done";
        this._mustRelease = true;
        this._heldTime = this._curve = 0;
    }

    // --- Fingers and the mouse ---

    private down(pointer: PointerState): void {
        // On a button or a menu: not for the course.
        if (pointer.overUi) return;
        this._gestures.set(pointer.id, { mode: "undecided", path: [{ x: pointer.x, y: pointer.y, time: performance.now() }] });
        this.onContinue.emit();
    }

    private move(pointer: PointerState): void {
        const gesture = this._gestures.get(pointer.id);
        if (!gesture) return;
        const last = gesture.path[gesture.path.length - 1];
        gesture.path.push({ x: pointer.x, y: pointer.y, time: performance.now() });

        if (gesture.mode === "undecided") gesture.mode = this.modeOf(pointer);
        if (gesture.mode === "aim") this.dragAim(pointer.x - last.x);
        if (gesture.mode === "swing") this.dragSwing(gesture);
    }

    /** What a drag is for, as soon as it is long enough to tell: sideways to aim, up or down to swing. */
    private modeOf(pointer: PointerState): Gesture["mode"] {
        const across = Math.abs(pointer.x - pointer.startX), down = Math.abs(pointer.y - pointer.startY);
        if (Math.hypot(across, down) <= TAP) return "undecided";
        return across > down * 1.2 ? "aim" : "swing";
    }

    private dragAim(pixels: number): void {
        this.onTurn.emit((pixels / this._canvas.clientWidth) * this.dragTurn);
    }

    /** The ball goes the moment the finger turns back up, without waiting for it to lift. */
    private dragSwing(gesture: Gesture): void {
        const screenHeight = this._canvas.clientHeight;
        const swing = gestureToSwing(gesture.path, screenHeight);
        if (swing) {
            gesture.mode = "done";
            this.onSwing.emit(swing);
        } else {
            this.onBackswing.emit(backswingPower(gesture.path, screenHeight));
        }
    }

    /** Lifted before the flick: no swing. */
    private up(pointer: PointerState): void {
        const gesture = this._gestures.get(pointer.id);
        this._gestures.delete(pointer.id);
        if (gesture?.mode === "swing") this.onBackswing.emit(null);
    }

    // --- Keys and controllers ---

    override update(dt: number): void {
        const side = Input.getAxis("aim");
        if (side) this.onTurn.emit(side * this.keyTurn * dt);
        if (Input.isActionPressed("longerClub")) this.onClub.emit(-1);
        if (Input.isActionPressed("shorterClub")) this.onClub.emit(1);
        if (Input.isActionPressed("map")) this.onMap.emit();
        if (Input.isActionPressed("pause")) this.onPause.emit();
        if (Input.isActionPressed("swing")) this.onContinue.emit();

        const isDown = Input.isActionDown("swing");
        if (!isDown) this._mustRelease = false;
        if (isDown && !this._mustRelease) this.holdSwing(dt);
        else if (this._heldTime) this.releaseSwing();
    }

    /** The club goes back for as long as "swing" is down. */
    private holdSwing(dt: number): void {
        this._heldTime += dt;
        // The last side asked for stays until the ball is hit.
        this._curve = Input.getAxis("curve") * this.keyCurve || this._curve;
        this.onBackswing.emit(this.heldPower);
    }

    private releaseSwing(): void {
        const swing: Swing = { power: this.heldPower, curve: this._curve };
        this._heldTime = this._curve = 0;
        this.onSwing.emit(swing);
    }

    private get heldPower(): number {
        return Math.min(1, this._heldTime / this.keyBackswing);
    }
}
