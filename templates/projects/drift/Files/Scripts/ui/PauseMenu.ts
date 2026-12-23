import { SceneEntity } from "omega-game-engine";
import type { RaceGame } from "../gameplay/RaceGame";
import { Looks } from "./Looks";
import { SoundSwitches } from "./SoundSwitches";
import { UiKit } from "./UiKit";

const KEYS = "Arrows or WASD drive, Space is the handbrake, R puts you back on the road. "
    + "Flick the handbrake in a bend to drift, then hold it with the throttle and the wheel: "
    + "more throttle swings the tail wider, too much spins you. "
    + "Steer the other way and flick the handbrake to swing into a drift the other way. "
    + "Drifts earn points: drifts in a row multiply, and they fill the turbo.";

/** The pause: how to drive, and the settings. */
export class PauseMenu {
    readonly root: SceneEntity;

    constructor(kit: UiKit, game: RaceGame) {
        const ink = Looks.INK;
        this.root = kit.canvas("Pause", 10, true);
        kit.veil(this.root, 0.55);
        const box = kit.box(this.root, "Pause", (rect) => {
            rect.size.x = 380;
            rect.fitHeight = true;
            rect.anchorTo("center");
        });
        kit.text(box, "Paused", Looks.display(30, ink.gold, Looks.glow(ink.gold, 0.5)));
        kit.text(box, KEYS, Looks.body(13, ink.fg, { wrap: true }), (rect) => {
            rect.size.x = 332;
            rect.fitHeight = true;
        });
        kit.button(box, "Continue", () => game.resume(), true);
        kit.button(box, "Start again", () => game.restart());
        kit.button(box, "Menu", () => void game.showMenu());
        new SoundSwitches(kit, box, game._save);
    }

    set visible(visible: boolean) {
        this.root.active = visible;
    }
}
