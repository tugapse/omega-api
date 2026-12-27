import { SceneEntity, UiCanvas, UiRect } from "omega-game-engine";

/** Seconds to come and to go. */
const TIME = 0.25;

/** Makes an element come and go softly. It starts hidden. */
export class Fader {
    constructor(private readonly entity: SceneEntity) {
        this.rect.opacity = 0;
        entity.active = false;
    }

    /** Comes in; with `seconds` it goes again after them. */
    async show(seconds = 0): Promise<void> {
        this.entity.active = true;
        const there = await this.fade(1);
        if (there && seconds) await this.hide(seconds);
    }

    async hide(delay = 0): Promise<void> {
        if (this.entity.active && await this.fade(0, delay)) this.entity.active = false;
    }

    private fade(opacity: number, delay = 0): Promise<boolean> {
        const tweens = UiCanvas.of(this.entity)?.tweens;
        return tweens ? tweens.to(this.rect, { opacity }, TIME, "easeOut", delay) : Promise.resolve(false);
    }

    private get rect(): UiRect {
        return this.entity.getBehaviour(UiRect)!;
    }
}
