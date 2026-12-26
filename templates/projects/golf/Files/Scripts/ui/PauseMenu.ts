import { SceneEntity, Sound } from "omega-game-engine";
import { Save } from "../core/Save";
import { Looks } from "./Looks";
import { Screen } from "./Screen";
import { share, UiKit } from "./UiKit";

export interface PauseActions {
    resume: () => void;
    restart: () => void;
    menu: () => void;
}

/** The pause screen, with the switches for the sounds and the music. */
export class PauseMenu extends Screen {
    constructor(kit: UiKit, private readonly save: Save, actions: PauseActions) {
        super(kit, "Pause");
        this.title("Paused");
        kit.mainButton(this.card, "Continue", actions.resume);
        kit.button(this.card, "Start again", actions.restart);
        kit.button(this.card, "Menu", actions.menu);
        const switches = kit.stack(this.card, "Sounds", { direction: "row", gap: 8 });
        this.addSwitch(switches, "Sound", "sfx");
        this.addSwitch(switches, "Music", "music");
    }

    private addSwitch(parent: SceneEntity, text: string, bus: "sfx" | "music"): void {
        let on = this.save.get(bus, true);
        const apply = () => {
            Sound.setVolume(bus, on ? 1 : 0);
            UiKit.light(button, on, Looks.INK.cyan);
            UiKit.labelOf(button).text = `${text}: ${on ? "on" : "off"}`;
        };
        const button = this.kit.button(parent, text, () => {
            on = !on;
            this.save.set(bus, on);
            apply();
        }, share);
        apply();
    }
}
