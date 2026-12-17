import { ClassMetadata, ClassType, NumberRange, PhysicsWorld, SceneEntity } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { Signal } from "../core/Signal";
import { Quat, Quats, Vec, Vec3 } from "../core/Vec";
import { Impact, Impacts } from "./Impacts";

interface Moment {
    time: number;
    poses: { position: Vec3; rotation: Quat }[];
}

/** Records where things were during a roll, and plays it back in slow motion. */
export class Replay extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "Replay", type: ClassType.EntityBehaviour, path: "Bowling",
        description: "Shows the best rolls again, slowly.",
    };

    speed = new NumberRange(0.35, 0.05, 1, 0.05);
    /** How much to show before and after the ball reaches the pins. Seconds. */
    before = new NumberRange(0.9, 0, 3, 0.1);
    after = new NumberRange(2.2, 0.5, 5, 0.1);

    /** The hits, at the moment they are shown. */
    readonly onImpact = new Signal<Impact>();

    private _entities: SceneEntity[] = [];
    private _moments: Moment[] = [];
    private _impacts: { time: number; impact: Impact }[] = [];
    private _recording = false;
    private _clock = 0;
    private _impactTime = -1;
    private _playing = -1;
    private _next = 0;

    constructor() {
        super("Replay");
    }

    protected override onStart(): void {
        this.own(this.need(Impacts).onImpact.on((impact) => {
            if (!this._recording) return;
            if (impact.kind === "strike" && this._impactTime < 0) this._impactTime = this._clock;
            this._impacts.push({ time: this._clock, impact });
        }));
    }

    /** Seconds since the ball reached the pins in the roll being recorded, or -1. */
    get sinceImpact(): number {
        return this._impactTime < 0 ? -1 : this._clock - this._impactTime;
    }

    /** Seconds recorded so far. */
    get clock(): number {
        return this._clock;
    }

    get isPlaying(): boolean {
        return this._playing >= 0;
    }

    record(entities: SceneEntity[]): void {
        this._entities = entities;
        this._moments = [];
        this._impacts = [];
        this._clock = 0;
        this._impactTime = -1;
        this._recording = true;
    }

    endRecording(): void {
        this._recording = false;
    }

    /** Plays the roll around its impact. The bodies of the physics stay where they are. */
    play(): void {
        PhysicsWorld.main!.paused = true;
        const from = Math.max(0, this._impactTime - this.before.value);
        this._playing = from;
        this._next = this._impacts.findIndex((i) => i.time >= from);
        if (this._next < 0) this._next = this._impacts.length;
        this.pose(from);
    }

    stop(): void {
        if (!this.isPlaying) return;
        this._playing = -1;
        PhysicsWorld.main!.paused = false;
        PhysicsWorld.main!.step(0); // puts every entity back where its body is
    }

    protected override onUpdate(dt: number): void {
        if (this._recording) this.capture(dt);
        if (!this.isPlaying) return;
        this._playing += dt * this.speed.value;
        while (this._impacts[this._next]?.time <= this._playing) this.onImpact.emit(this._impacts[this._next++].impact);
        const end = Math.min(this._clock, this._impactTime + this.after.value);
        this.pose(Math.min(this._playing, end));
        if (this._playing > end + 0.3) this.stop();
    }

    private capture(dt: number): void {
        this._clock += dt;
        this._moments.push({
            time: this._clock,
            poses: this._entities.map(({ transform }) => ({
                position: Vec.of(transform.worldPosition), rotation: Quats.of(transform.worldRotationQuat),
            })),
        });
    }

    private pose(time: number): void {
        const next = Math.max(1, this._moments.findIndex((m) => m.time >= time));
        const a = this._moments[next - 1], b = this._moments[next];
        if (!a || !b) return;
        const t = Math.min(1, Math.max(0, (time - a.time) / (b.time - a.time || 1)));
        this._entities.forEach((entity, i) => {
            entity.transform.worldPosition = Vec.lerp(a.poses[i].position, b.poses[i].position, t);
            entity.transform.worldRotationQuat = Quats.blend(a.poses[i].rotation, b.poses[i].rotation, t);
        });
    }
}
