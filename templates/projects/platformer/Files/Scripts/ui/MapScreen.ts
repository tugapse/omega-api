import { ClassMetadata, ClassType, entity, header, Resources, SceneEntity, Scenes, tooltip, UiText } from "omega-game-engine";
import { loadProgress } from "../flow/saved";
import { isOpen, levelProgress, totals } from "../rules/progress";
import { LevelButton } from "./LevelButton";
import { part, partsIn } from "./parts";
import { Screen } from "./Screen";

/** The title of the game and its levels. The levels are the buttons under "Worlds", in their order. */
export class MapScreen extends Screen {
    static metadata: ClassMetadata = {
        name: "MapScreen", type: ClassType.EntityBehaviour, path: "Platformer/UI",
        description: "The map: opens the levels, one after the other.",
    };

    @header("Map")
    @entity worlds: SceneEntity | null = null;

    @tooltip("What was done in all the levels. It is seen once a level is finished.")
    @entity(UiText) total: SceneEntity | null = null;

    @tooltip("Every level can be played from the start.")
    allOpen = false;

    private _opening = false;

    protected override onReady(): void {
        const buttons = partsIn(this.worlds!, LevelButton), levels = buttons.map((button) => button.level), progress = loadProgress();
        buttons.forEach((button, i) => {
            button.show(levelProgress(progress, button.level), this.allOpen || isOpen(progress, levels, i));
            this.own(button.button.onClick.subscribe(() => void this.play(button.level)));
        });

        const { done, big, points } = totals(progress, levels);
        this.total!.active = done > 0;
        part(this.total, UiText).text = `${done}/${levels.length} levels · ${big} big coins · ${points} points`;

        // Enter plays the first level that is not finished.
        const next = buttons.find((button) => !levelProgress(progress, button.level).done) ?? buttons[0];
        this.firstButton = next.parent;
        this.visible = true;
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
}
