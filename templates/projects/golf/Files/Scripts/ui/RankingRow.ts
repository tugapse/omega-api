import { ClassMetadata, ClassType, Color, entity, SceneEntity, ScriptBehaviour, UiPanel, UiText } from "omega-game-engine";
import { part } from "./parts";

/** A player on the final screen. */
export class RankingRow extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "RankingRow", type: ClassType.EntityBehaviour, path: "Golf/UI",
        description: "A player on the final screen.",
    };

    @entity(UiPanel) dot: SceneEntity | null = null;
    @entity(UiText) playerName: SceneEntity | null = null;
    @entity(UiText) toPar: SceneEntity | null = null;
    @entity(UiText) score: SceneEntity | null = null;

    /** `toPar` is empty in the games without strokes. */
    fill(name: string, [r, g, b]: number[], score: string, toPar: string): void {
        part(this.dot, UiPanel).color = new Color(r, g, b);
        part(this.playerName, UiText).text = name;
        part(this.score, UiText).text = score;
        part(this.toPar, UiText).text = toPar;
        this.toPar!.active = !!toPar;
    }
}
