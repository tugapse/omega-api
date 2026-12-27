import { SceneEntity, Sound } from "omega-game-engine";
import { loadSetting, saveSetting } from "../flow/saved";
import { Looks } from "./Looks";
import { fit, UiKit } from "./UiKit";

type SettingName = "sound" | "music";
const BUSES: Record<SettingName, "sfx" | "music"> = { sound: "sfx", music: "music" };

/** The switches for the sounds and the music. What was chosen before is applied when they are made. */
export class SoundSwitches {
    constructor(private readonly kit: UiKit, parent: SceneEntity) {
        const row = kit.stack(parent, "Sounds", { direction: "row", gap: 8 });
        this.add(row, "Sound", "sound");
        this.add(row, "Music", "music");
    }

    private add(row: SceneEntity, text: string, name: SettingName): void {
        let on = loadSetting(name);
        const apply = () => {
            Sound.setVolume(BUSES[name], on ? 1 : 0);
            UiKit.light(button, on, Looks.INK.teal);
            UiKit.labelOf(button).text = `${text}: ${on ? "on" : "off"}`;
        };
        const button = this.kit.button(row, text, () => {
            on = !on;
            saveSetting(name, on);
            apply();
        }, fit, 13);
        apply();
    }
}
