import { ClassMetadata, ClassType, INSTANCE_FLOATS, InstancedMeshRendererBehaviour, Instancing } from "omega-game-engine";
import { Vec, Vec3 } from "../core/Vec";
import { SeeThrough } from "./SeeThrough";

const PUFFS = 60;
/** Seconds a puff lasts. */
const LIFE = 1.1;

interface Puff {
    at: Vec3;
    speed: Vec3;
    age: number;
    size: number;
}

/** The smoke of sliding tyres: puffs that grow, rise and vanish. */
export class TyreSmoke extends InstancedMeshRendererBehaviour {
    static metadata: ClassMetadata = {
        name: "TyreSmoke", type: ClassType.RenderBehaviour, path: "Drift/Effects",
        description: "Draws the smoke of the sliding tyres.",
    };

    private _puffs: Puff[] = [];
    private _data = new Float32Array(PUFFS * INSTANCE_FLOATS);

    puff(at: Vec3, speed: Vec3): void {
        if (this._puffs.length >= PUFFS) this._puffs.shift();
        this._puffs.push({ at, speed, age: 0, size: 0.3 + Math.random() * 0.2 });
    }

    override initialize(): boolean {
        SeeThrough.apply(this);
        return super.initialize();
    }

    clear(): void {
        this._puffs = [];
        this.setInstances(this._data, 0);
    }

    override update(elapsed: number): void {
        super.update(elapsed);
        if (!this._puffs.length && !this.instanceTotal) return;
        this._puffs = this._puffs.filter((puff) => (puff.age += elapsed) < LIFE);
        this._puffs.forEach((puff, i) => {
            const k = puff.age / LIFE, [x, y, z] = (puff.at = Vec.add(puff.at, puff.speed, elapsed));
            // It grows, then thins out to nothing.
            const size = puff.size * (1 + k * 2.4) * Math.min(1, (1 - k) * 2.5);
            Instancing.pack(this._data, i, x, y + size * 0.3, z, 0, size, size * 0.75);
        });
        this.setInstances(this._data, this._puffs.length);
    }
}
