import { ClassMetadata, ClassType, header, PhysicsWorld, range, SpriteAnimatorBehaviour, SpriteRendererBehaviour, unit } from "omega-game-engine";
import { Touchable } from "../items/Touchable";
import { Level } from "../level/Level";
import { PlayerController } from "../player/PlayerController";
import { PlayerLife } from "../player/PlayerLife";

/** Seconds that a flat blob stays in sight. */
const FLAT_TIME = 0.4;

/** Walks back and forth, turning at walls and at edges. A jump on its head beats it; any other touch hurts. */
export class Blob extends Touchable {
    static metadata: ClassMetadata = {
        name: "Blob", type: ClassType.EntityBehaviour, path: "Starter/Enemies",
        description: "An enemy that walks back and forth. Jump on it.",
    };

    @header("Blob")
    @range(0, 6)
    @unit("m/s")
    speed = 1.6;

    @range(0, 30)
    @unit("m/s")
    bounce = 12;

    private _direction = -1;
    /** Counts down after it was beaten. */
    private _flat = 0;

    override update(dt: number): void {
        if (this._flat > 0) {
            this._flat -= dt;
            if (this._flat <= 0) this.parent.active = false;
            return;
        }
        if (this.need(Level).stage !== "pause") this.walk(dt);
        super.update(dt);
    }

    protected onTouch(player: PlayerController): void {
        const [x, y] = this.transform.worldPosition;
        const isAbove = player.transform.worldPosition[1] - player.feet > y - 0.15;
        if (!isAbove || player.climbing) return this.need(PlayerLife).hurt(x);
        this._flat = FLAT_TIME;
        this.parent.getBehaviour(SpriteAnimatorBehaviour)!.play("flat");
        player.launch(this.bounce);
        this.need(Level).report("stomp", this.parent);
    }

    private walk(dt: number): void {
        const [x, y, z] = this.transform.worldPosition;
        if (this.hits(x, y, this._direction, 0, 0.55) || !this.hits(x + this._direction * 0.45, y, 0, -1, 0.8)) this._direction *= -1;
        this.transform.setWorldPosition(x + this._direction * this.speed * dt, y, z);
        this.parent.getBehaviour(SpriteRendererBehaviour)!.flipX = this._direction < 0;
    }

    /** Whether something solid, other than the player, is that near on that side. */
    private hits(x: number, y: number, toX: number, toY: number, distance: number): boolean {
        return !!PhysicsWorld.main?.raycast([x, y, 0], [toX, toY, 0], distance, true, this.need(PlayerController).parent);
    }
}
