import { Sound } from "omega-game-engine";
import { Save } from "../core/Save";
import { element } from "./Dom";

export interface PauseActions {
    resume: () => void;
    restart: () => void;
    menu: () => void;
}

/** The pause screen, with the switches for the sounds and the music. */
export class PauseMenu {
    private readonly root: HTMLElement;

    constructor(parent: HTMLElement, private readonly save: Save, actions: PauseActions) {
        this.root = element("div", { class: "screen", parent });
        const card = element("div", { class: "card", parent: this.root });
        element("h2", { class: "display", text: "Paused", parent: card });
        element("button", { class: "main", text: "Continue", parent: card, onClick: actions.resume });
        element("button", { class: "ghost", text: "Start again", parent: card, onClick: actions.restart });
        element("button", { class: "ghost", text: "Menu", parent: card, onClick: actions.menu });
        const toggles = element("div", { class: "toggles", parent: card });
        this.addSwitch(toggles, "Sound", "sfx");
        this.addSwitch(toggles, "Music", "music");
        this.visible = false;
    }

    set visible(visible: boolean) {
        this.root.hidden = !visible;
    }

    private addSwitch(parent: HTMLElement, text: string, bus: "sfx" | "music"): void {
        let on = this.save.get(bus, true);
        const apply = () => {
            Sound.setVolume(bus, on ? 1 : 0);
            button.classList.toggle("on", on);
        };
        const button = element("button", {
            text, parent,
            onClick: () => {
                on = !on;
                this.save.set(bus, on);
                apply();
            },
        });
        apply();
    }
}
