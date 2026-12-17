import { Sound } from "omega-game-engine";
import type { Save } from "../core/Save";
import { element, write } from "./Dom";

/** The switches for the sounds and the music. Making them also applies what was chosen before. */
export function addSoundSwitches(parent: HTMLElement, save: Save): void {
    for (const [text, bus] of [["Sound", "sfx"], ["Music", "music"]] as const) {
        let on = save.get(bus, true);
        const apply = () => {
            Sound.setVolume(bus, on ? 1 : 0);
            button.classList.toggle("on", on);
            write(button, `${text}: ${on ? "on" : "off"}`);
        };
        const button = element("button", {
            parent,
            onClick: () => {
                on = !on;
                save.set(bus, on);
                apply();
            },
        });
        apply();
    }
}
