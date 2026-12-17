import { ClassMetadata, ClassType, NumberRange, RigidBodyBehaviour } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { Quats, Vec, Vec3 } from "../core/Vec";
import { Lane } from "./Lane";

/** Where the pins that were swept away wait, under the floor. */
const STORAGE: Vec3 = [-1.4, -2.9, -10];

/** One pin. It stands where it was placed in the scene, and knows when it has fallen. */
export class Pin extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "Pin", type: ClassType.EntityBehaviour, path: "Bowling",
        description: "A pin: its number on the scoreboard and whether it is down.",
    };

    /** 1 at the front, 7 to 10 at the back. */
    number = 1;
    /** Tilted more than this, it is down. Degrees. */
    fallAngle = new NumberRange(45, 5, 90, 1);

    private _body!: RigidBodyBehaviour;
    private _lane!: Lane;
    private _spot: Vec3 = [0, 0, 0];

    constructor() {
        super("Pin");
    }

    protected override onStart(): void {
        this._body = this.parent.getBehaviour(RigidBodyBehaviour)!;
        this._lane = this.need(Lane);
        this._spot = Vec.of(this.transform.worldPosition);
    }

    get position(): Vec3 {
        return Vec.of(this.transform.worldPosition);
    }

    /** Down: tilted, or off the deck. A pin that slid but still stands counts as standing. */
    get isDown(): boolean {
        const p = this.position;
        const up = Vec.rotate([0, 1, 0], this.transform.worldRotationQuat)[1];
        return up < Math.cos(this.fallAngle.value * Math.PI / 180) || p[1] < -0.03 || !this._lane.covers(p);
    }

    get isStill(): boolean {
        return this._body.isSleeping
            || (Vec.length(this._body.getLinearVelocity()) < 0.05 && Vec.length(this._body.getAngularVelocity()) < 0.2);
    }

    /** Stands on its own spot. */
    rack(): void {
        this.stand(this._spot);
    }

    /** Stands at `position`, at rest. */
    stand(position: Vec3): void {
        this._body.teleport(position, Quats.identity);
        this._body.setLinearVelocity([0, 0, 0]);
        this._body.setAngularVelocity([0, 0, 0]);
    }

    /** Goes off the deck until the next rack. */
    stow(): void {
        this.stand(Vec.add(STORAGE, [(this.number - 1) * 0.3, 0, 0]));
    }
}
