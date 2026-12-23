import { SceneEntity, UiButton, UiControl, UiNode, UiPanel } from "omega-game-engine";
import type { DriveControls } from "../gameplay/DriveControls";
import { CarInput } from "../rules/CarInput";
import { Looks } from "./Looks";
import { fit, UiKit } from "./UiKit";

/** How far (px) a finger goes sideways for full lock. */
const LOCK = 70;

/** An element that tells where the finger on it is, also once it slid off it, and when it is lifted. */
class SteerZone extends UiControl {
    protected override _className = "SteerZone";
    /** The finger, in the element's space; null: lifted. */
    onTouch: (x: number | null) => void = () => { };

    override get savedFields(): readonly string[] {
        return UiControl.CONTROL_FIELDS;
    }

    constructor() {
        super();
        this.hoverShade = this.pressedShade = Looks.color("#ffffff", 0);
    }

    override pointerDown(_node: UiNode, x: number): void {
        this.onTouch(x);
    }

    override pointerMove(_node: UiNode, x: number): void {
        this.onTouch(x);
    }

    override pointerUp(): void {
        this.onTouch(null);
    }
}

/** The controls on a touch screen: steer by sliding on the left, brake and drift on the right. The car goes by itself. */
export class TouchControls {
    readonly root: SceneEntity;
    private start: number | null = null;
    private steer = 0;
    private brake = false;
    private drift = false;

    /** Only on a screen with fingers. */
    static get wanted(): boolean {
        return matchMedia("(pointer: coarse)").matches;
    }

    constructor(kit: UiKit, private readonly controls: DriveControls) {
        const ink = Looks.INK;
        this.root = kit.canvas("Touch", 1);
        const zone = new SteerZone();
        zone.onTouch = (x) => this.slide(x);
        const area = kit.add(this.root, "Steer", (rect) => {
            rect.anchorTo("bottom-left");
            rect.size = { x: 360, y: 260 };
        }, Object.assign(new UiPanel(), { color: Looks.color(ink.dark, 0), radius: 0 }), zone);
        const pad = kit.stack(area, "Pad", { direction: "row", gap: 60 }, (rect) => {
            rect.size = { x: 168, y: 70 };
            rect.anchorTo("bottom-left", { x: 18, y: 22 });
        }, Object.assign(new UiPanel(), Looks.glass(35, ink.line)));
        kit.text(pad, "◀", Looks.body(22, ink.muted));
        kit.text(pad, "▶", Looks.body(22, ink.muted));
        this.hold(kit, "Drift", ink.orange, 104, { x: 165, y: 24 }, (on) => { this.drift = on; });
        this.hold(kit, "Brake", ink.cyan, 84, { x: 40, y: 120 }, (on) => { this.brake = on; });
        this.visible = false;
    }

    set visible(visible: boolean) {
        this.root.active = visible;
        if (!visible) {
            this.start = null;
            this.steer = 0;
            this.brake = this.drift = false;
        }
        this.apply();
    }

    /** A round button that counts while a finger holds it. */
    private hold(kit: UiKit, label: string, ink: string, size: number, margin: { x: number; y: number }, set: (on: boolean) => void): void {
        const button = new UiButton();
        button.onPress.subscribe(() => { set(true); this.apply(); });
        button.onRelease.subscribe(() => { set(false); this.apply(); });
        const round = kit.stack(this.root, label, {}, (rect) => {
            rect.size = { x: size, y: size };
            rect.anchorTo("bottom-right", margin);
        }, Object.assign(new UiPanel(), Looks.glass(size / 2, ink), { border: 2 }), button);
        kit.text(round, label.toUpperCase(), Looks.display(16, ink), fit);
    }

    /** Steering is how far the finger slid from where it came down. */
    private slide(x: number | null): void {
        if (x === null) this.start = null;
        else this.start ??= x;
        this.steer = this.start === null || x === null ? 0 : Math.max(-1, Math.min(1, (x - this.start) / LOCK));
        this.apply();
    }

    private apply(): void {
        this.controls._touch = this.root.active ? new CarInput(this.brake ? 0 : 1, this.brake ? 1 : 0, this.steer, this.drift) : null;
    }
}
