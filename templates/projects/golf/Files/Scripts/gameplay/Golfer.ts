import { Animator, ClassMetadata, ClassType, Color, MeshRendererBehaviour, NumberRange, SceneEntity } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { Signal } from "../core/Signal";
import { ClubId } from "../rules/clubs";
import { Ground, Spot } from "../rules/surfaces";

/** The order of the Animator's clips. */
const IDLE = 0, SWING = 1, PUTT = 2;

/** Each club's shaft in metres, and the entity with its head. */
const CLUB_LOOKS: Record<ClubId, { shaft: number; head: string }> = {
    driver: { shaft: 1.12, head: "Wood" }, wood: { shaft: 1.05, head: "Wood" },
    iron: { shaft: 0.98, head: "Blade" }, wedge: { shaft: 0.92, head: "Blade" }, putter: { shaft: 0.86, head: "Putter" },
};

/** The figure that stands at the ball and swings. Its backswing follows the power, and the ball goes when the club gets to it. */
export class Golfer extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "Golfer", type: ClassType.EntityBehaviour, path: "Golf",
        description: "Stands at the ball, swings the club and wears the player's colour.",
    };

    /** In the swing: the top of the backswing and the club at the ball, in seconds. And the same for a putt. */
    swingTop = new NumberRange(0.9, 0, 3, 0.01);
    swingImpact = new NumberRange(1.12, 0, 3, 0.01);
    puttTop = new NumberRange(0.6, 0, 3, 0.01);
    puttImpact = new NumberRange(0.9, 0, 3, 0.01);
    /** From the flick to the ball. Seconds. */
    downswing = new NumberRange(0.15, 0.05, 0.6, 0.01);
    shaftName = "Shaft";
    headName = "Club head";
    /** The material that takes the player's colour. */
    shirtMaterial = "Shirt";

    /** The club is at the ball. */
    readonly onStrike = new Signal();

    private _animator!: Animator;
    private _club: ClubId = "iron";
    /** The downswing: the clip's time at its start, and the seconds since. */
    private _down: { from: number; time: number } | null = null;

    constructor() {
        super("Golfer");
    }

    protected override onStart(): void {
        this._animator = this.parent.getBehaviour(Animator)!;
    }

    /** The clips come from the model's files. */
    whenReady(): Promise<void> {
        return this._animator.whenLoaded();
    }

    private get clip(): number {
        return this._club === "putter" ? PUTT : SWING;
    }

    private get top(): number {
        return (this._club === "putter" ? this.puttTop : this.swingTop).value;
    }

    private get impact(): number {
        return (this._club === "putter" ? this.puttImpact : this.swingImpact).value;
    }

    /** Stands where the club meets the ball, across the line it goes on. */
    address(ball: Spot, aim: number, club: ClubId, ground: Ground): void {
        this.hold(club);
        this.transform.setLocalRotation(0, -90 - (aim * 180) / Math.PI, 0);
        // Acts the impact once, to see where the club's head is.
        this.pose(this.impact);
        const [hx, , hz] = this.part(this.headName)!.transform.worldPosition, [px, , pz] = this.transform.worldPosition;
        const x = ball.x + px - hx, z = ball.z + pz - hz;
        this.transform.setLocalPosition(x, ground.height(x, z), z);
        this.rest();
    }

    /** Waits, breathing. */
    rest(): void {
        this._down = null;
        this._animator.play(IDLE, { loop: true });
        this._animator.speed = 1;
    }

    /** Takes the club back by a share of the whole backswing. */
    takeBack(share: number): void {
        this.pose(share * this.top);
    }

    /** Brings the club down to the ball, from wherever it is. */
    swing(power: number): void {
        if (this._animator.currentClip !== this._animator.clipList[this.clip]) this.takeBack(Math.max(0.3, power));
        this._down = { from: this._animator.time, time: 0 };
    }

    set paused(paused: boolean) {
        this._animator.active = !paused;
    }

    wear(color: ArrayLike<number>): void {
        for (const entity of this.family()) {
            const material = entity.getBehaviour(MeshRendererBehaviour)?.shader?.material as { name: string; color: Color } | undefined;
            if (material?.name === this.shirtMaterial) material.color = new Color(color[0], color[1], color[2], 1);
        }
    }

    set visible(visible: boolean) {
        this.setShown(visible);
        if (visible) this.hold(this._club);
    }

    protected override onUpdate(dt: number): void {
        const down = this._down;
        if (!down || !this._animator.active) return;
        down.time += dt;
        const share = Math.min(1, down.time / this.downswing.value);
        this._animator.time = down.from + (this.impact - down.from) * share * share;
        if (share < 1) return;
        this._down = null;
        this._animator.speed = 1;
        this.onStrike.emit();
    }

    /** Freezes the swing at a moment. */
    private pose(time: number): void {
        const clip = this._animator.clipList[this.clip];
        if (this._animator.currentClip !== clip) this._animator.play(this.clip, { loop: false });
        this._animator.speed = 0;
        this._animator.time = time;
        this.transform.updateMatrices();
    }

    private hold(club: ClubId): void {
        this._club = club;
        const look = CLUB_LOOKS[club], head = this.part(this.headName)!;
        this.part(this.shaftName)!.transform.setLocalScale(1, look.shaft, 1);
        head.transform.setLocalPosition(0, -look.shaft, 0);
        for (const part of this.children(head)) part.show = part.name === look.head;
    }

    private children(entity: SceneEntity): SceneEntity[] {
        return this.family(entity).filter((part) => part !== entity);
    }
}
