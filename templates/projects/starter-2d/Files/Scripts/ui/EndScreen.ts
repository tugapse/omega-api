import { ClassMetadata, ClassType, entity, header, SceneEntity, tooltip, UiButton, UiText, unit } from "omega-game-engine";
import { Level, LevelStage } from "../level/Level";
import { diamonds } from "./Hud";
import { part } from "./parts";
import { Screen } from "./Screen";

/** The screen at the end of a level, won or lost. */
export class EndScreen extends Screen {
    static metadata: ClassMetadata = {
        name: "EndScreen", type: ClassType.EntityBehaviour, path: "Starter/UI",
        description: "The screen at the end of a level, won or lost.",
    };

    @header("Texts")
    @entity(UiText) heading: SceneEntity | null = null;
    @entity(UiText) coins: SceneEntity | null = null;
    @entity(UiText) bigCoins: SceneEntity | null = null;

    wonHeading = "Level complete!";
    lastHeading = "The end!";
    lostHeading = "Out of hearts";

    @header("Buttons")
    @entity(UiButton) next: SceneEntity | null = null;
    @entity(UiButton) restart: SceneEntity | null = null;

    @tooltip("The time before it opens.")
    @unit("s")
    wait = 1.2;

    /** Counts down to the opening; Infinity while the level goes on. */
    private _opens = Infinity;

    protected override onStart(): void {
        super.onStart();
        const level = this.need(Level);
        this.own(level.onStage.on((stage) => {
            if (stage !== "won" && stage !== "lost") return;
            this.fill(level, stage);
            this._opens = this.wait;
        }));
        this.own(part(this.next, UiButton).onClick.subscribe(() => level.openNext()));
        this.own(part(this.restart, UiButton).onClick.subscribe(() => level.restart()));
    }

    override update(dt: number): void {
        this._opens -= dt;
        if (this._opens <= 0) this.visible = true;
        super.update(dt);
    }

    private fill(level: Level, stage: LevelStage): void {
        const goesOn = stage === "won" && level.nextScene !== "";
        part(this.heading, UiText).text = stage === "lost" ? this.lostHeading : goesOn ? this.wonHeading : this.lastHeading;
        part(this.coins, UiText).text = `${level.coins} coins`;
        part(this.bigCoins, UiText).text = diamonds(level.bigCoins);
        this.next!.active = goesOn;
        this.firstButton = goesOn ? this.next : this.restart;
    }
}
