import { ClassMetadata, ClassType, entity, header, SceneEntity, Sound, UiButton, UiText } from "omega-game-engine";
import { Save } from "../core/Save";
import { GolfGame } from "../gameplay/GolfGame";
import { ButtonLight } from "./ButtonLight";
import { part, partsIn } from "./parts";
import { Screen } from "./Screen";

/** The pause screen, with the switches for the sounds and the music. */
export class PauseMenu extends Screen {
    static metadata: ClassMetadata = {
        name: "PauseMenu", type: ClassType.EntityBehaviour, path: "Golf/UI",
        description: "The screen shown while the game is paused.",
    };

    @header("Buttons")
    @entity(UiButton) resume: SceneEntity | null = null;
    @entity(UiButton) restart: SceneEntity | null = null;
    @entity(UiButton) menu: SceneEntity | null = null;
    @entity(UiButton) sound: SceneEntity | null = null;
    @entity(UiButton) music: SceneEntity | null = null;

    private readonly _save = new Save("omega-golf");

    protected override onStart(): void {
        super.onStart();
        const game = this.need(GolfGame);
        this.own(game.onPaused.on((paused) => { this.visible = paused; }));
        this.own(part(this.resume, UiButton).onClick.subscribe(() => game.setPaused(false)));
        this.own(part(this.restart, UiButton).onClick.subscribe(() => game.restart()));
        this.own(part(this.menu, UiButton).onClick.subscribe(() => game.openMenu()));
        this.addSwitch(this.sound, "Sound", "sfx");
        this.addSwitch(this.music, "Music", "music");
    }

    /** A button that turns one kind of sound on and off, and remembers it. */
    private addSwitch(button: SceneEntity | null, name: string, bus: "sfx" | "music"): void {
        const [label] = partsIn(button!, UiText);
        const apply = (on: boolean) => {
            Sound.setVolume(bus, on ? 1 : 0);
            part(button, ButtonLight).on = on;
            label.text = `${name}: ${on ? "on" : "off"}`;
        };
        apply(this._save.get(bus, true));
        this.own(part(button, UiButton).onClick.subscribe(() => {
            const on = !this._save.get(bus, true);
            this._save.set(bus, on);
            apply(on);
        }));
    }
}
