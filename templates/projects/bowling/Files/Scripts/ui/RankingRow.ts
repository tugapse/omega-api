import { ClassMetadata, ClassType, Color, entity, SceneEntity, ScriptBehaviour, tooltip, UiPanel, UiText } from "omega-game-engine";
import { part } from "../core/parts";

/** A player on the final screen. */
export class RankingRow extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "RankingRow", type: ClassType.EntityBehaviour, path: "Bowling/UI",
        description: "A player on the final screen.",
    };

    @entity(UiPanel) dot: SceneEntity | null = null;
    @entity(UiText) playerName: SceneEntity | null = null;

    @tooltip("The level, or the leaves that were cleared.")
    @entity(UiText) extra: SceneEntity | null = null;

    @entity(UiText) score: SceneEntity | null = null;

    @tooltip("The ten frames in one line.")
    @entity(UiText) marks: SceneEntity | null = null;

    fill(name: string, [r, g, b]: number[], score: number, extra: string, marks: string): void {
        part(this.dot, UiPanel).color = new Color(r, g, b);
        part(this.playerName, UiText).text = name;
        part(this.score, UiText).text = String(score);
        part(this.extra, UiText).text = extra;
        part(this.marks, UiText).text = marks;
    }
}
