import type { RaceGame } from "../gameplay/RaceGame";
import { element, write } from "./Dom";
import { addSoundSwitches } from "./soundSwitches";

const KEYS = "Arrows or WASD drive, Space is the handbrake, R puts you back on the road. To drift, hold Space in a bend: "
    + "let go of the wheel and the car follows the road, steer in to tighten. Drifts in a row multiply, and they fill the turbo.";

/** The pause: how to drive, and the settings. */
export class PauseMenu {
    private readonly root: HTMLElement;

    constructor(parent: HTMLElement, game: RaceGame) {
        this.root = element("div", { class: "screen", parent });
        const card = element("div", { class: "card", parent: this.root });
        element("h2", { class: "display", text: "Paused", parent: card });
        element("p", { class: "about", text: KEYS, parent: card });
        element("button", { class: "main", text: "Continue", parent: card, onClick: () => game.resume() });
        element("button", { class: "ghost", text: "Start again", parent: card, onClick: () => game.restart() });
        element("button", { class: "ghost", text: "Menu", parent: card, onClick: () => void game.showMenu() });
        const toggles = element("div", { class: "toggles", parent: card });
        const assist = element("button", {
            parent: toggles,
            onClick: () => {
                game.assist = !game.assist;
                show();
            },
        });
        const show = () => {
            assist.classList.toggle("on", game.assist);
            write(assist, `Drift help: ${game.assist ? "on" : "off"}`);
        };
        show();
        addSoundSwitches(toggles, game._save);
    }

    set visible(visible: boolean) {
        this.root.hidden = !visible;
    }
}
