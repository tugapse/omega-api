import { ClassMetadata, ClassType, ScriptBehaviour, Sound, tooltip, UiButton, UiText } from "omega-game-engine";
import { loadSetting, saveSetting } from "../flow/saved";
import { ButtonLight } from "./ButtonLight";
import { partsIn } from "./parts";

/** Makes a button turn the sounds or the music on and off. The choice is remembered on this device. */
export class SoundSwitch extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "SoundSwitch", type: ClassType.EntityBehaviour, path: "Platformer/UI",
        description: "This button turns the sounds, or the music, on and off.",
    };

    @tooltip("On: the button is for the music. Off: for all the other sounds.")
    music = false;

    protected override onStart(): void {
        const setting = this.music ? "music" : "sound";
        this.apply(loadSetting(setting));
        this.own(this.parent.getBehaviour(UiButton)!.onClick.subscribe(() => {
            const on = !loadSetting(setting);
            saveSetting(setting, on);
            this.apply(on);
        }));
    }

    private apply(on: boolean): void {
        Sound.setVolume(this.music ? "music" : "sfx", on ? 1 : 0);
        this.parent.getBehaviour(ButtonLight)!.on = on;
        partsIn(this.parent, UiText)[0].text = `${this.music ? "Music" : "Sound"}: ${on ? "on" : "off"}`;
    }
}
