import { ClassMetadata, ClassType, Color, LitMaterial, MeshRendererBehaviour, ScriptBehaviour } from "omega-game-engine";
import { partsIn } from "../ui/parts";
import { Playfield, restingBall } from "../rules/ballFlight";
import type { GolfMatch } from "../rules/match";
import { GolfBall } from "./GolfBall";
import { PlayerColors } from "./PlayerColors";

/**
 * The balls of the players who wait for their turn: one under this entity for
 * each player, in their order. They are saved hidden, and each takes its
 * player's colour. The shot in play does not touch them.
 */
export class WaitingBalls extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "WaitingBalls", type: ClassType.EntityBehaviour, path: "Golf",
        description: "Shows the balls of the players who wait for their turn.",
    };

    private _balls: MeshRendererBehaviour[] = [];

    protected override onStart(): void {
        const colors = this.need(PlayerColors);
        this._balls = partsIn(this.parent, MeshRendererBehaviour);
        this._balls.forEach((ball, player) => {
            const [r, g, b] = colors.of(player), material = ball.shader?.material;
            if (material instanceof LitMaterial) material.color = new Color(r, g, b, 1);
        });
        this.hide();
    }

    /** Shows these balls, and only these. */
    show(waiting: GolfMatch["waiting"], ground: Playfield["ground"]): void {
        this.hide();
        const { lift } = this.need(GolfBall);
        for (const { player, spot } of waiting) {
            const ball = this._balls[player].parent, [x, y, z] = restingBall(ground, spot).pos;
            ball.transform.setWorldPosition(x, y + lift, z);
            ball.show = true;
        }
    }

    hide(): void {
        for (const ball of this._balls) ball.parent.show = false;
    }
}
