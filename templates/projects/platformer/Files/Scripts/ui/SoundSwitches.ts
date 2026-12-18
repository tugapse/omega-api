import { Sound } from "omega-game-engine";
import { loadSetting, saveSetting } from "../flow/saved";
import { element } from "./Dom";

/** The switches for the sounds and the music. Making them also applies what was chosen before. */
export function soundSwitches(parent: HTMLElement): void {
    const row = element("div", { class: "actions switches", parent });
    for (const [text, name, bus] of [["Sound", "sound", "sfx"], ["Music", "music", "music"]] as const) {
        let on = loadSetting(name);
        const apply = () => {
            Sound.setVolume(bus, on ? 1 : 0);
            button.classList.toggle("on", on);
            button.textContent = `${text}: ${on ? "on" : "off"}`;
        };
        const button = element("button", {
            parent: row,
            onClick: () => {
                on = !on;
                saveSetting(name, on);
                apply();
            },
        });
        apply();
    }
}
