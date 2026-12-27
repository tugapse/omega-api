import { ClassMetadata, ClassType, Color, entity, header, SceneEntity, ScriptBehaviour, UiButton, UiText } from "omega-game-engine";
import { HeroControls, TouchButton } from "../hero/HeroControls";
import { part } from "./parts";
import { SideZone } from "./SideZone";

/** The buttons on a touch screen: a pad to go left and right, where the finger may slide, and two round buttons. */
export class TouchPad extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "TouchPad", type: ClassType.EntityBehaviour, path: "Platformer/UI",
        description: "Moves the hero with the buttons of this canvas, on a touch screen.",
    };

    @header("Move")
    @entity(SideZone) pad: SceneEntity | null = null;
    @entity(UiText) left: SceneEntity | null = null;
    @entity(UiText) right: SceneEntity | null = null;
    /** The colour of the arrow that a finger is on. */
    pressedColor = new Color(0.965, 0.945, 1, 1);

    @header("Buttons")
    @entity(UiButton) jump: SceneEntity | null = null;
    @entity(UiButton) run: SceneEntity | null = null;

    private _arrowColor!: Color;

    /** Only on a screen with fingers. */
    static get wanted(): boolean {
        return matchMedia("(pointer: coarse)").matches;
    }

    protected override onStart(): void {
        this._arrowColor = part(this.left, UiText).color;
        this.own(part(this.pad, SideZone)._onSide.on((side) => this.move(side)));
        this.hold(this.jump, "jump");
        this.hold(this.run, "run");
        this.parent.show = false;
    }

    set visible(visible: boolean) {
        this.parent.show = visible;
        if (visible) return;
        this.move(0);
        for (const button of ["jump", "run"] as const) this.need(HeroControls).touch(button, false);
    }

    private move(side: number): void {
        const controls = this.need(HeroControls);
        controls.touch("left", side < 0);
        controls.touch("right", side > 0);
        part(this.left, UiText).color = side < 0 ? this.pressedColor : this._arrowColor;
        part(this.right, UiText).color = side > 0 ? this.pressedColor : this._arrowColor;
    }

    /** The button counts while a finger holds it. */
    private hold(slot: SceneEntity | null, name: TouchButton): void {
        const button = part(slot, UiButton);
        this.own(button.onPress.subscribe(() => this.need(HeroControls).touch(name, true)));
        this.own(button.onRelease.subscribe(() => this.need(HeroControls).touch(name, false)));
    }
}
