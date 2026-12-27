import { Color, LitMaterial, LitShader, MeshRendererBehaviour, Resources, SceneEntity } from "omega-game-engine";
import { restingBall } from "../rules/ballFlight";
import type { GolfMatch } from "../rules/match";
import type { GolfGame } from "./GolfGame";

/** The balls of the players who wait for their turn, each in its player's colour. The shot in play does not touch them. */
export class WaitingBalls {
    /** One for each player, made the first time it is seen. */
    private readonly balls = new Map<number, SceneEntity>();

    constructor(private readonly game: GolfGame) { }

    /** Shows these balls, and only these. */
    show(waiting: GolfMatch["waiting"]): void {
        this.hide();
        const { ground } = this.game.target.field, { lift } = this.game.parts.ball;
        for (const { player, spot } of waiting) {
            const ball = this.ballOf(player), [x, y, z] = restingBall(ground, spot).pos;
            ball.transform.setLocalPosition(x, y + lift, z);
            ball.show = true;
        }
    }

    hide(): void {
        for (const ball of this.balls.values()) ball.show = false;
    }

    /** Takes them out of the scene. */
    remove(): void {
        for (const ball of this.balls.values()) this.game.scene.removeEntity(ball);
        this.balls.clear();
    }

    private ballOf(player: number): SceneEntity {
        const ball = this.balls.get(player) ?? this.make(player);
        this.balls.set(player, ball);
        return ball;
    }

    /** The same model as the ball in play, painted in the player's colour. */
    private make(player: number): SceneEntity {
        const gl = Resources.for().gl!, [r, g, b] = this.game.parts.colors.of(player);
        const material = new LitMaterial();
        material.color = new Color(r, g, b, 1);
        material.roughness = 0.5;

        const renderer = new MeshRendererBehaviour(gl);
        renderer.shader = new LitShader(gl, material);
        void renderer.useMeshUri(this.model);

        const ball = new SceneEntity(`Ball of player ${player + 1}`);
        ball.transient = true;
        ball.addBehaviour(renderer);
        this.game.scene.addEntity(ball);
        return ball;
    }

    private get model(): string {
        const parts = this.game.parts.ball.parent.tree();
        return parts.map((part) => part.getBehaviour(MeshRendererBehaviour)?.meshUri).find(Boolean)!;
    }
}
