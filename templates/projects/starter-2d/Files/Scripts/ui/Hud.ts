import { ClassMetadata, ClassType, Color, entity, header, Input, SceneEntity, ScriptBehaviour, UiButton, UiImage, UiText } from "omega-game-engine";
import { Level } from "../level/Level";
import { Messages } from "./Messages";
import { part, partsIn } from "./parts";

/** The big coins of the level as diamonds, the found ones filled. */
export const diamonds = (found: number) => "◆ ".repeat(found) + "◇ ".repeat(Math.max(0, 3 - found));

/** Shows the hearts, the coins and the messages, and pauses the level. */
export class Hud extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "Hud", type: ClassType.EntityBehaviour, path: "Starter/UI",
        description: "Shows the hearts, the coins and the messages.",
    };

    @header("Parts")
    @entity hearts: SceneEntity | null = null;
    @entity(UiText) coins: SceneEntity | null = null;
    @entity(UiText) bigCoins: SceneEntity | null = null;
    @entity(UiText) levelName: SceneEntity | null = null;
    @entity(UiButton) pauseButton: SceneEntity | null = null;

    @header("Hearts")
    full = new Color(1, 1, 1);
    lost = new Color(0.15, 0.12, 0.22);

    protected override onReady(): void {
        const level = this.need(Level), messages = this.need(Messages);
        part(this.levelName, UiText).text = level.title;
        this.own(part(this.pauseButton, UiButton).onClick.subscribe(() => level.togglePause()));
        this.own(level.onEvent.on(({ type }) => {
            if (type === "checkpoint") void messages.flash("Checkpoint!");
        }));
        void messages.flash(level.title);
    }

    override update(): void {
        const level = this.need(Level);
        if (Input.isActionPressed("pause")) level.togglePause();
        part(this.coins, UiText).text = String(level.coins);
        part(this.bigCoins, UiText).text = diamonds(level.bigCoins);
        partsIn(this.hearts!, UiImage).forEach((image, i) => {
            image.parent.active = i < level.maxHearts;
            image.color = i < level.hearts ? this.full : this.lost;
        });
    }
}
