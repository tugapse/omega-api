import { Camera, ClassMetadata, ClassType, range, ScriptBehaviour, Smooth, tooltip, unit } from "omega-game-engine";
import { PlayerController } from "../player/PlayerController";

/**
 * Keeps the camera on the player, catching up smoothly, inside the level. It
 * only goes up when the player is high on the screen, so small jumps and low
 * platforms do not move it.
 */
export class CameraFollow extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "CameraFollow", type: ClassType.EntityBehaviour, path: "Starter/View",
        description: "Follows the player across the level.",
    };

    @tooltip("How quickly it catches up. Higher is tighter.")
    @range(0.5, 20)
    smoothing = 2;

    @tooltip("Looks this far above the player.")
    @unit("m")
    lookAbove = 1.5;

    @tooltip("The camera only goes up when the player is above this part of the screen's height: 0 is the bottom, 100 the top.")
    @range(50, 95)
    @unit("%")
    riseAbove = 80;

    @tooltip("The camera never goes below this height, the bottom of the level.")
    @unit("m")
    lowest = 0.5;

    @tooltip("The camera shows nothing to the left of this.")
    @unit("m")
    left = -12;

    @tooltip("The camera shows nothing to the right of this.")
    @unit("m")
    right = 100;

    /** The height of the player that the camera is following. */
    private _height = 0;

    protected override onReady(): void {
        this._height = this.need(PlayerController).transform.worldPosition[1];
        this.follow(1);
    }

    override update(elapsed: number): void {
        this.follow(Smooth.follow(this.smoothing, elapsed));
    }

    /** Goes a share of the way to where it should be: 1 is all of it. */
    private follow(share: number): void {
        const camera = this.parent;
        if (!(camera instanceof Camera)) return;
        const player = this.need(PlayerController);
        const from = this.transform.worldPosition, to = player.transform.worldPosition;
        const half = camera.orthoSize * (camera.aspectRatio || 16 / 9);
        this._height = this.heightFor(player.onGround, to[1], camera.orthoSize);
        const x = from[0] + (Math.min(this.right - half, Math.max(this.left + half, to[0])) - from[0]) * share;
        const y = from[1] + (this._height + this.lookAbove - from[1]) * share;
        // However fast the player goes up or down, they stay on the screen.
        const reach = camera.orthoSize - 1, seen = Math.min(to[1] + reach, Math.max(to[1] - reach, y));
        this.transform.setWorldPosition(x, Math.max(this.lowest, seen), from[2]);
    }

    /** A fall is followed at once. Going up, only what is above `riseAbove` counts. */
    private heightFor(onGround: boolean, y: number, halfScreen: number): number {
        if (y < this._height) return y;
        const middle = Math.max(this.lowest, this._height + this.lookAbove);
        const over = y - (middle + (this.riseAbove / 50 - 1) * halfScreen);
        if (over <= 0) return this._height;
        // Standing up there, the view settles around the player. In the air it goes up just enough.
        return onGround ? y : middle + over - this.lookAbove;
    }
}
