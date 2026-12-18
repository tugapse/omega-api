import { Animator, ClassMetadata, ClassType, Color, MeshRendererBehaviour, NumberRange, SceneEntity } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { Signal } from "../core/Signal";
import { Vec, Vec3 } from "../core/Vec";
import { BALL } from "../rules/throwing";

/** The order of the Animator's clips. */
const IDLE = 0, THROW = 1;

/** The figure that walks up and lets the ball go. */
export class Bowler extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "Bowler", type: ClassType.EntityBehaviour, path: "Bowling",
        description: "Walks up, swings and releases the ball; wears the player's colour.",
    };

    /** When the ball leaves the hand, in seconds into the throw. */
    releaseTime = new NumberRange(1.38, 0, 3, 0.01);
    /** The entity in the hand that shows the ball. */
    ballName = "Held ball";
    hipsName = "Hips";
    /** The material that takes the player's colour. */
    shirtMaterial = "Shirt";

    /** The ball leaves the hand, at this place. */
    readonly onRelease = new Signal<Vec3>();

    private _animator!: Animator;
    private _ball!: SceneEntity;
    private _hips!: SceneEntity;
    /** Where the ball is at the release, from where the bowler stands. */
    private _reach: Vec3 = [0, 0, 0];
    private _x = 0;
    private _throwing = false;

    constructor() {
        super("Bowler");
    }

    protected override onStart(): void {
        this._animator = this.parent.getBehaviour(Animator)!;
        this._ball = this.part(this.ballName)!;
        this._hips = this.part(this.hipsName)!;
    }

    protected override onReady(): void {
        // The clips come from the model's file.
        void this._animator.whenLoaded().then(() => {
            if (!this.scene?.isRunning) return;
            this.measureReach();
            this.ready(this._x);
        });
    }

    /** Acts the release once, to know where to stand so the ball lands on its spot. */
    private measureReach(): void {
        const before = Vec.of(this.transform.worldPosition);
        this._animator.play(THROW, { loop: false });
        this._animator.time = this.releaseTime.value;
        this._reach = Vec.sub(this.worldPositionOf(this._ball), before);
    }

    get hips(): Vec3 {
        return Vec.of(this._hips.transform.worldPosition);
    }

    /** Where the approach starts, in z. */
    get startZ(): number {
        return BALL.startZ - this._reach[2];
    }

    /** Stands ready to throw from `x`, ball in hand. */
    ready(x: number): void {
        this._throwing = false;
        this._animator.play(IDLE, { loop: true });
        this.stepTo(x);
        this.setVisible(true);
        this._ball.show = true;
    }

    stepTo(x: number): void {
        this._x = x;
        this.transform.setLocalPosition(x - this._reach[0], 0, this.startZ);
    }

    throw(): void {
        this._throwing = true;
        this._animator.play(THROW, { loop: false });
    }

    /** Holds the pose while the game is paused. */
    set paused(paused: boolean) {
        this._animator.active = !paused;
    }

    setVisible(visible: boolean): void {
        for (const entity of this.family()) if (entity !== this._ball) entity.show = visible;
    }

    wear(color: ArrayLike<number>): void {
        for (const entity of this.family()) {
            const material = entity.getBehaviour(MeshRendererBehaviour)?.shader?.material as { name: string; color: Color } | undefined;
            if (material?.name === this.shirtMaterial) material.color = new Color(color[0], color[1], color[2], 1);
        }
    }

    protected override onUpdate(): void {
        if (!this._throwing || this._animator.time < this.releaseTime.value) return;
        this._throwing = false;
        this._ball.show = false;
        this.onRelease.emit(this.worldPositionOf(this._ball));
    }

    private worldPositionOf(entity: SceneEntity): Vec3 {
        this.transform.updateMatrices();
        return Vec.of(entity.transform.worldPosition);
    }
}
