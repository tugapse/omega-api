import { SceneEntity, UiCanvas } from "omega-game-engine";
import { UiKit } from "./UiKit";

/** Makes an element come and go softly. It starts hidden. */
export class Fader {
    constructor(private readonly entity: SceneEntity) {
        UiKit.rectOf(entity).opacity = 0;
        entity.active = false;
    }

    /** Comes in; with `seconds` it goes again after them. */
    async show(seconds = 0): Promise<void> {
        this.entity.active = true;
        const there = await this.fade(1, 0.25);
        if (there && seconds) await this.hide(seconds);
    }

    async hide(delay = 0): Promise<void> {
        if (this.entity.active && await this.fade(0, 0.25, delay)) this.entity.active = false;
    }

    private fade(opacity: number, seconds: number, delay = 0): Promise<boolean> {
        const tweens = UiCanvas.of(this.entity)?.tweens;
        return tweens ? tweens.to(UiKit.rectOf(this.entity), { opacity }, seconds, "easeOut", delay) : Promise.resolve(false);
    }
}
