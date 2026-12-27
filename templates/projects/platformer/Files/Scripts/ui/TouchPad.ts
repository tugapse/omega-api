import { SceneEntity, UiButton, UiControl, UiNode, UiPanel } from "omega-game-engine";
import type { HeroControls, TouchButton } from "../hero/HeroControls";
import { Looks } from "./Looks";
import { UiKit } from "./UiKit";

/** The size of the pad that moves the hero. */
const PAD = { width: 176, height: 88 };

/** Where the finger on it is, also once it slid off it: left or right of its middle. */
class SideZone extends UiControl {
    protected override _className = "SideZone";
    /** -1 left, 1 right, 0 lifted. */
    onSide: (side: number) => void = () => { };

    override get savedFields(): readonly string[] {
        return UiControl.CONTROL_FIELDS;
    }

    constructor() {
        super();
        this.hoverShade = this.pressedShade = Looks.color("#ffffff", 0);
    }

    override pointerDown(node: UiNode, x: number): void {
        this.onSide(x < node.width / 2 ? -1 : 1);
    }

    override pointerMove(node: UiNode, x: number): void {
        this.pointerDown(node, x);
    }

    override pointerUp(): void {
        this.onSide(0);
    }
}

/** The buttons on a touch screen: a pad to go left and right, where the finger may slide, and two round buttons. */
export class TouchPad {
    private readonly root: SceneEntity;

    /** Only on a screen with fingers. */
    static get wanted(): boolean {
        return matchMedia("(pointer: coarse)").matches;
    }

    constructor(private readonly kit: UiKit, private readonly controls: HeroControls) {
        const { teal, pink } = Looks.INK;
        this.root = kit.canvas("Touch", 1);
        this.addPad();
        this.addButton("B", "run", pink, 68, { x: 118, y: 24 });
        this.addButton("A", "jump", teal, 88, { x: 20, y: 48 });
    }

    set visible(visible: boolean) {
        this.root.active = visible;
        if (!visible) for (const button of ["left", "right", "jump", "run"] as const) this.controls.touch(button, false);
    }

    private addPad(): void {
        const zone = new SideZone(), glass = Looks.glass(PAD.height / 2, Looks.INK.line, 0.6);
        const pad = this.kit.stack(this.root, "Move", { direction: "row", gap: 58 }, (rect) => {
            rect.size = { x: PAD.width, y: PAD.height };
            rect.anchorTo("bottom-left", { x: 18, y: 24 });
        }, glass, zone);
        const arrows = ["◀", "▶"].map((arrow) => this.kit.text(pad, arrow, Looks.body(28, Looks.INK.muted)));
        zone.onSide = (side) => {
            this.controls.touch("left", side < 0);
            this.controls.touch("right", side > 0);
            arrows.forEach((arrow, i) => { arrow.color = Looks.color(side === i * 2 - 1 ? Looks.INK.fg : Looks.INK.muted); });
        };
    }

    /** A round button that counts while a finger holds it. */
    private addButton(label: string, button: TouchButton, ink: string, size: number, margin: { x: number; y: number }): void {
        const hold = new UiButton();
        hold.onPress.subscribe(() => this.controls.touch(button, true));
        hold.onRelease.subscribe(() => this.controls.touch(button, false));
        const glass: UiPanel = Object.assign(Looks.glass(size / 2, ink, 0.6), { border: 2 });
        const round = this.kit.stack(this.root, label, {}, (rect) => {
            rect.size = { x: size, y: size };
            rect.anchorTo("bottom-right", margin);
        }, glass, hold);
        this.kit.text(round, label, Looks.display(size * 0.36, ink));
    }
}
