import { ClassMetadata, ClassType, PhysicsWorld, range, SceneEntity, ScriptBehaviour, Signal } from "omega-game-engine";
import { Vec, Vec3 } from "../core/Vec";
import { Ball } from "./Ball";
import { Pin } from "./Pin";

/** What hit what: the ball a pin, the ball something hard, two pins, or a pin the deck. */
export type ImpactKind = "strike" | "thud" | "clack" | "deck";

export interface Impact {
    kind: ImpactKind;
    /** How hard, 0 to 1. */
    strength: number;
    /** Where: the pin that was hit, or the ball. */
    place: Vec3;
}

/** The ball's own weight on the lane stays under this. Newtons. */
const RESTING_FORCE = 400;

/** Turns contact forces into single hits: the physics reports a contact on every step it lasts. */
export class Impacts extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "Impacts", type: ClassType.EntityBehaviour, path: "Bowling",
        description: "Tells when the ball and the pins hit something, and how hard.",
    };

    /** Two things in touch count as one hit until they part for this long. Seconds. */
    @range(0.02, 0.5, 0.01)
    quietTime = 0.12;

    readonly onImpact = new Signal<Impact>();

    private readonly _lastTouch = new Map<string, number>();
    private _clock = 0;

    protected override onStart(): void {
        this.own(PhysicsWorld.main!.onContactForce((e) => this.touch(e.a.parent, e.b.parent, e.force)));
    }

    override update(dt: number): void {
        this._clock += dt;
    }

    private touch(a: SceneEntity, b: SceneEntity, force: number): void {
        const pair = a.uuid < b.uuid ? a.uuid + b.uuid : b.uuid + a.uuid;
        const last = this._lastTouch.get(pair) ?? -Infinity;
        this._lastTouch.set(pair, this._clock);
        if (this._clock - last < this.quietTime) return;
        const kind = this.kindOf(a, b);
        if (kind === "thud" && force < RESTING_FORCE) return;
        // On a log scale, as loudness is heard.
        const threshold = kind === "strike" ? 30 : 20;
        const strength = Math.min(1, Math.log10(Math.max(force, threshold) / threshold) / 2.5);
        if (strength > 0.02) this.onImpact.emit({ kind, strength, place: Vec.of((b.getBehaviour(Pin) ? b : a).transform.worldPosition) });
    }

    private kindOf(a: SceneEntity, b: SceneEntity): ImpactKind {
        const pins = Number(!!a.getBehaviour(Pin)) + Number(!!b.getBehaviour(Pin));
        const ball = !!(a.getBehaviour(Ball) ?? b.getBehaviour(Ball));
        if (ball) return pins ? "strike" : "thud";
        return pins === 2 ? "clack" : "deck";
    }
}
