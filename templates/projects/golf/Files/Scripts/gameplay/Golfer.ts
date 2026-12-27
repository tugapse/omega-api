import {
    Animator, ClassMetadata, ClassType, Color, MeshRendererBehaviour, ScriptBehaviour, Signal, Transform,
    header, hidden, range, tooltip, unit,
} from "omega-game-engine";
import { ClubId } from "../rules/clubs";
import { Ground, Spot } from "../rules/surfaces";

/** The order of the Animator's clips. */
const IDLE = 0, SWING = 1, PUTT = 2;

/** Each club's shaft in metres, and the entity with its head. */
const CLUB_LOOKS: Record<ClubId, { shaft: number; head: string }> = {
    driver: { shaft: 0.95, head: "Wood" }, wood: { shaft: 0.89, head: "Wood" },
    iron: { shaft: 0.83, head: "Blade" }, wedge: { shaft: 0.79, head: "Blade" }, putter: { shaft: 0.75, head: "Putter" },
};

/** From the middle of the club's head to the ball when they meet, in metres. */
const REACH = 0.045;

/** Bit, who stands at the ball and swings. Its backswing follows the power, and the ball goes when the club gets to it. */
export class Golfer extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "Golfer", type: ClassType.EntityBehaviour, path: "Golf",
        description: "Stands at the ball, swings the club and wears the player's colour.",
    };

    @header("Clips")
    @tooltip("In the swing clip: the top of the backswing.")
    @unit("s") @range(0, 3, 0.01)
    swingTop = 0.9;

    @tooltip("In the swing clip: the club is at the ball.")
    @unit("s") @range(0, 3, 0.01)
    swingImpact = 1.12;

    @tooltip("In the putt clip: the top of the backswing.")
    @unit("s") @range(0, 3, 0.01)
    puttTop = 0.6;

    @tooltip("In the putt clip: the club is at the ball.")
    @unit("s") @range(0, 3, 0.01)
    puttImpact = 0.9;

    @tooltip("From the flick to the ball.")
    @unit("s") @range(0.05, 0.6, 0.01)
    downswing = 0.15;

    @header("Parts")
    @tooltip("The entity of the club, inside this one.")
    clubName = "Club";

    shaftName = "Shaft";

    headName = "Club head";

    @tooltip("The material that takes the player's colour: the bands around the head, the waist, the wrists and the legs.")
    bandMaterial = "Bit Band";

    /** The club is at the ball. */
    @hidden readonly onStrike = new Signal();

    private _animator!: Animator;
    private _club: ClubId = "iron";
    /** The downswing: the clip's time at its start, and the seconds since. */
    private _down: { from: number; time: number } | null = null;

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
        return this._club === "putter" ? this.puttTop : this.swingTop;
    }

    private get impact(): number {
        return this._club === "putter" ? this.puttImpact : this.swingImpact;
    }

    /** Stands where the club meets the ball, across the line it goes on. */
    address(ball: Spot, aim: number, club: ClubId, ground: Ground): void {
        this._club = club;
        this.transform.setLocalRotation(0, 90 - (aim * 180) / Math.PI, 0);
        // Acts the impact once, to fit the club to the hands' height and see where its head is.
        this.pose(this.impact);
        this.fit();
        const [headX, , headZ] = this.part(CLUB_LOOKS[club].head).worldPosition;
        const [bodyX, , bodyZ] = this.transform.worldPosition;
        // The head goes just behind the ball, and the body stays as far from the head as it is now.
        const x = ball.x - Math.sin(aim) * REACH + (bodyX - headX);
        const z = ball.z + Math.cos(aim) * REACH + (bodyZ - headZ);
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
        const isClubUp = this._animator.currentClip === this._animator.clipList[this.clip];
        if (!isClubUp) this.takeBack(Math.max(0.3, power));
        this._down = { from: this._animator.time, time: 0 };
    }

    set paused(paused: boolean) {
        this._animator.active = !paused;
    }

    wear(color: ArrayLike<number>): void {
        for (const entity of this.parent.tree()) {
            const material = entity.getBehaviour(MeshRendererBehaviour)?.shader?.material as { name: string; color: Color } | undefined;
            if (material?.name === this.bandMaterial) material.color = new Color(color[0], color[1], color[2], 1);
        }
    }

    set visible(visible: boolean) {
        this.parent.setShown(visible);
        if (visible) this.showHead();
    }

    override update(dt: number): void {
        const down = this._down;
        if (!down || !this._animator.active) return;
        down.time += dt;
        const share = Math.min(1, down.time / this.downswing);
        // Squared: it starts slowly and is fastest at the ball.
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

    /** Leans the shaft by as much as its length asks for, so that every club's head lies flat on the ground at the ball. */
    private fit(): void {
        const { shaft } = CLUB_LOOKS[this._club], club = this.part(this.clubName), head = this.part(this.headName);
        const hands = club.worldPosition[1] - this.transform.worldPosition[1];
        const lean = (Math.acos(Math.min(1, hands / shaft)) * 180) / Math.PI;
        club.setLocalRotation(-lean, 0, 0);
        this.part(this.shaftName).setLocalScale(1, shaft, 1);
        head.setLocalPosition(0, -shaft, 0);
        head.setLocalRotation(lean, 0, 0);
        this.showHead();
        this.transform.updateMatrices();
    }

    /** Only the head of the club in hand is seen. */
    private showHead(): void {
        const head = this.parent.findChild(this.headName)!;
        for (const part of head.tree()) {
            if (part !== head) part.show = part.name === CLUB_LOOKS[this._club].head;
        }
    }

    private part(name: string): Transform {
        return this.parent.findChild(name)!.transform;
    }
}
