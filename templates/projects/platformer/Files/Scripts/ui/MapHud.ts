import { ClassMetadata, ClassType, header, Resources, Scenes, ScriptBehaviour, tooltip } from "omega-game-engine";
import { loadProgress } from "../flow/saved";
import { MapScreen } from "./MapScreen";
import { UiKit } from "./UiKit";

/** The title and the map: every scene of the project called "1-2 Something" is a level. */
export class MapHud extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "MapHud", type: ClassType.EntityBehaviour, path: "Platformer/HUD",
        description: "The map of the levels: every scene called \"1-2 Something\" is one.",
    };

    @header("Texts")
    title = "Omega Run";
    subtitle = "Take Bit to the flag, through three worlds.";
    @tooltip("The names of the worlds, with commas between them.")
    worlds = "Green Meadow, Crystal Caves, Cloud Factory";

    @header("Levels")
    @tooltip("Every level can be played from the start.")
    allOpen = false;

    private _kit!: UiKit;
    private _map!: MapScreen;
    private _opening = false;

    protected override onReady(): void {
        const kit = this._kit = new UiKit(this.scene);
        this.own(() => kit.removeAll());
        const texts = { title: this.title, subtitle: this.subtitle, worlds: this.worlds.split(",").map((name) => name.trim()) };
        kit.fitScreen();
        this._map = new MapScreen(kit, texts, Scenes.names, loadProgress(), this.allOpen, (level) => void this.play(level));
        (Resources.for().gl!.canvas as HTMLCanvasElement).focus({ preventScroll: true });
    }

    private async play(level: string): Promise<void> {
        if (this._opening) return;
        this._opening = true;
        try {
            await Scenes.load(level);
        } catch (error) {
            this._opening = false;
            console.error(error);
        }
    }

    override update(_dt: number): void {
        this._kit.fitScreen();
        this._map.fitScreen();
    }
}
