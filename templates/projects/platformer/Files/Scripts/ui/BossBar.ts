import { SceneEntity, UiProgress, UiText } from "omega-game-engine";
import type { Boss } from "../enemies/Boss";
import { BOSS } from "../rules/bosses/boss";
import { Looks } from "./Looks";
import { fit, UiKit } from "./UiKit";

/** The name of the boss and what is left of it, at the bottom of the screen during a fight. */
export class BossBar {
    private readonly box: SceneEntity;
    private readonly name: UiText;
    private readonly bar: UiProgress;

    constructor(kit: UiKit, parent: SceneEntity) {
        const { pink, dark, fg } = Looks.INK;
        this.box = kit.stack(parent, "Boss", { gap: 5 }, (rect) => {
            fit(rect);
            rect.anchorTo("top", { x: 0, y: 56 });
        });
        this.name = kit.text(this.box, "", Looks.display(16, fg, Looks.glow(pink)));
        this.bar = Object.assign(new UiProgress(), {
            max: BOSS.hits, value: BOSS.hits, radius: 7, trackColor: Looks.color(dark, 0.8), fillColor: Looks.color(pink), smooth: 0.25,
        });
        kit.add(this.box, "Hits left", (rect) => { rect.size = { x: 220, y: 14 }; }, this.bar);
        this.box.active = false;
    }

    refresh(boss: Boss | undefined): void {
        const fighting = !!boss?.fighting;
        if (this.box.active !== fighting) this.box.active = fighting;
        if (!boss || !fighting) return;
        this.name.text = boss.title;
        this.bar.value = boss._state.hits;
    }
}
