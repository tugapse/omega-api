import { ClassMetadata, ClassType, ScriptBehaviour, Sound, tooltip, UiButton, UiText } from "omega-game-engine";
import { RaceGame } from "../gameplay/RaceGame";
import { ButtonLight } from "./ButtonLight";
import { partsIn } from "../core/parts";

/** Makes a button turn the sounds or the music on and off. The choice is remembered on this device. */
export class SoundSwitch extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "SoundSwitch", type: ClassType.EntityBehaviour, path: "Drift/UI",
        description: "This button turns the sounds, or the music, on and off.",
    };

    @tooltip("On: the button is for the music. Off: for all the other sounds.")
    music = false;

    protected override onStart(): void {
        const save = this.need(RaceGame)._save, bus = this.bus;
        this.apply(save.get(bus, true));
        this.own(this.parent.getBehaviour(UiButton)!.onClick.subscribe(() => {
            const on = !save.get(bus, true);
            save.set(bus, on);
            this.apply(on);
        }));
    }

    private get bus(): "sfx" | "music" {
        return this.music ? "music" : "sfx";
    }

    private apply(on: boolean): void {
        Sound.setVolume(this.bus, on ? 1 : 0);
        this.parent.getBehaviour(ButtonLight)!.on = on;
        partsIn(this.parent, UiText)[0].text = `${this.music ? "Music" : "Sound"}: ${on ? "on" : "off"}`;
    }
}
