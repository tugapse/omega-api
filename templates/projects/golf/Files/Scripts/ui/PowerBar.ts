import { ClassMetadata, ClassType, entity, range, SceneEntity, ScriptBehaviour, tooltip, UiCanvas, UiRect, UiText, unit } from "omega-game-engine";
import { GolfGame } from "../gameplay/GolfGame";
import { metres } from "../rules/outcome";
import { distance } from "../rules/surfaces";
import { part, partsIn } from "./parts";
import { PowerFill } from "./PowerFill";

/** How far back the club is, and how far each power sends the ball. Its marks are the ones on the map's line. */
export class PowerBar extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "PowerBar", type: ClassType.EntityBehaviour, path: "Golf/UI",
        description: "Shows the power of the swing and how far it sends the ball.",
    };

    @entity("PowerFill") fill: SceneEntity | null = null;

    @tooltip("Holds one text for each mark, from the weakest to the strongest.")
    @entity marks: SceneEntity | null = null;

    @tooltip("How far the ball goes with the power there is now. It goes up with the power.")
    @entity(UiText) now: SceneEntity | null = null;

    @tooltip("How far from the left of the screen the bar is, as a part of its width.")
    @range(0, 0.5, 0.01)
    side = 0.14;

    @tooltip("It is never nearer to the left than this.")
    @unit("px")
    leastSide = 78;

    set visible(visible: boolean) {
        this.parent.active = visible;
        if (visible) this.refresh();
    }

    /** With the club at rest the diamond waits at full power, as the marker on the course does. */
    refresh(): void {
        const { stance, parts } = this.need(GolfGame), { power, reach } = stance, ball = parts.ball.spot;
        partsIn(this.marks!, UiText).forEach((mark, i) => { if (reach[i]) mark.text = metres(distance(ball, reach[i])); });
        part(this.fill, PowerFill).power = power;

        const height = 1 - (power ?? 1), rect = part(this.now, UiRect);
        rect.anchorMin = { x: 0, y: height };
        rect.anchorMax = { x: 0, y: height };
        part(this.now, UiText).text = power === null ? "" : metres(distance(ball, parts.marker.spot));
    }

    override update(): void {
        const width = UiCanvas.of(this.parent)?.width ?? 0;
        this.parent.getBehaviour(UiRect)!.position.x = Math.max(this.leastSide, width * this.side);
    }
}
