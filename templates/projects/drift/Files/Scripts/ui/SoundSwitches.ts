import { SceneEntity, Sound, UiText } from "omega-game-engine";
import type { Save } from "../core/Save";
import { UiKit } from "./UiKit";

/** The switches for the sound and the music. Making them also applies what was chosen before. */
export class SoundSwitches {
    constructor(kit: UiKit, parent: SceneEntity, private readonly save: Save) {
        const row = kit.stack(parent, "Sound switches", { direction: "row", gap: 8 });
        for (const [title, bus] of [["Sound", "sfx"], ["Music", "music"]] as const) {
            let label: UiText | null = null;
            const button = kit.button(row, title, () => {
                this.save.set(bus, !this.isOn(bus));
                this.apply(title, bus, label!);
            });
            label = UiKit.labelOf(button);
            this.apply(title, bus, label);
        }
    }

    private isOn(bus: string): boolean {
        return this.save.get(bus, true);
    }

    private apply(title: string, bus: "sfx" | "music", label: UiText): void {
        const on = this.isOn(bus);
        Sound.setVolume(bus, on ? 1 : 0);
        label.text = `${title}: ${on ? "on" : "off"}`;
    }
}
