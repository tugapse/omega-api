import type { LevelGame } from "../flow/LevelGame";
import { Screen } from "./Screen";
import { SoundSwitches } from "./SoundSwitches";
import { UiKit } from "./UiKit";

/** The pause, with the switches for the sounds and the music. */
export class PauseScreen extends Screen {
    constructor(kit: UiKit, game: LevelGame) {
        super(kit, "Pause", { widest: 320 });
        this.title("Paused");
        this.first = kit.mainButton(this.card, "Continue", () => game.resume());
        kit.button(this.card, "Start again", () => game.begin(true));
        kit.button(this.card, "Map", () => game.openMap());
        new SoundSwitches(kit, this.card);
    }
}
