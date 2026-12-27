import { ClassMetadata, ClassType, RigidBodyBehaviour, ScriptBehaviour, range, tooltip, unit } from "omega-game-engine";

/** Takes its entity back to where it started when it falls off the level. */
export class FallReset extends ScriptBehaviour {

    static metadata: ClassMetadata = {
        name: "FallReset",
        type: ClassType.EntityBehaviour,
        path: "Scripts",
        description: "Goes back to where it started after falling off the level.",
    };

    @range(-100, 0, 1) @unit("m") @tooltip("Below this height it has fallen off")
    lowest = -8;

    private _start: [number, number, number] = [0, 0, 0];

    protected override onStart(): void {
        const [x, y, z] = this.transform.worldPosition;
        this._start = [x, y, z];
    }

    override update(elapsed: number): void {
        super.update(elapsed);
        if (this.transform.worldPosition[1] > this.lowest) return;
        const body = this.parent.getBehaviour(RigidBodyBehaviour);
        this.transform.setWorldPosition(...this._start);
        body?.teleport(this.transform.worldPosition);
        body?.setLinearVelocity([0, 0, 0]);
    }
}
