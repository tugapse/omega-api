import { ClassMetadata, ClassType, SceneEntity } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { Spawner } from "../core/Spawner";
import { Level } from "../level/Level";
import { LevelEvent, LevelEventType } from "../level/LevelEvent";
import { Burst, BURSTS, BitKind } from "./burstTable";

/** How many bits of each kind there are; the oldest are used again. */
const POOL = 20;

interface Bit {
    entity: SceneEntity;
    x: number; y: number; z: number;
    vx: number; vy: number; vz: number;
    time: number; life: number; size: number; gravity: number; spin: number;
}

/** Little bits that fly out where something happens, and shrink away. */
export class Bursts extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "Bursts", type: ClassType.EntityBehaviour, path: "Platformer/View",
        description: "Throws little bits where something happens. Each kind is a small prefab.",
    };

    dustPrefab = "";
    goldPrefab = "";
    starPrefab = "";
    pinkPrefab = "";
    tealPrefab = "";
    brickPrefab = "";
    private readonly _bits: Record<BitKind, Bit[]> = { dust: [], gold: [], star: [], pink: [], teal: [], brick: [] };

    constructor() {
        super("Bursts");
    }

    protected override onReady(): void {
        this.own(this.need(Level)._happened.on((event) => this.react(event)));
        const spawner = new Spawner(this.scene);
        for (const kind of Object.keys(this._bits) as BitKind[]) void this.fill(spawner, kind, this[`${kind}Prefab`]);
    }

    private async fill(spawner: Spawner, kind: BitKind, prefab: string): Promise<void> {
        if (!prefab) return;
        for (let i = 0; i < POOL; i++) {
            const entity = await spawner.spawn(prefab, { name: `${kind} bit`, parent: this.parent });
            this.setShown(false, entity);
            this._bits[kind].push({ entity, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, time: 1, life: 0, size: 0, gravity: 0, spin: 0 });
        }
    }

    private react({ type, x, y }: LevelEvent): void {
        for (const burst of BURSTS[type as LevelEventType] ?? []) this.burst(burst, x, y + (burst.lift ?? 0));
    }

    private burst(burst: Burst, x: number, y: number): void {
        const bits = this._bits[burst.kind], { speed, up = 0.5, life = 0.6, size = 0.12, gravity = 18 } = burst;
        for (let i = 0; i < Math.min(burst.count, bits.length); i++) {
            const bit = bits.shift()!;
            bits.push(bit);
            const angle = Math.random() * Math.PI * 2, fast = speed * (0.5 + Math.random() * 0.6);
            Object.assign(bit, {
                x, y, z: 0.4,
                vx: Math.cos(angle) * fast * (1 - up * 0.6),
                vy: Math.abs(Math.sin(angle)) * fast * (0.4 + up) + up * fast * 0.4,
                vz: (Math.random() - 0.3) * fast * 0.4,
                time: 0, life: life * (0.7 + Math.random() * 0.6), size: size * (0.7 + Math.random() * 0.6), gravity,
                spin: (Math.random() - 0.5) * 900,
            });
            this.setShown(true, bit.entity);
        }
    }

    /** Called once per frame by the game, with 0 while it is paused. */
    refresh(dt: number): void {
        for (const bits of Object.values(this._bits)) for (const bit of bits) if (bit.time < bit.life) this.move(bit, dt);
    }

    private move(bit: Bit, dt: number): void {
        bit.time += dt;
        if (bit.time >= bit.life) return this.setShown(false, bit.entity);
        bit.vy -= bit.gravity * dt;
        bit.vx *= 1 - Math.min(1, dt * 1.5);
        bit.x += bit.vx * dt;
        bit.y += bit.vy * dt;
        bit.z += bit.vz * dt;
        const size = bit.size * (1 - bit.time / bit.life), t = bit.entity.transform;
        t.setLocalPosition(bit.x, bit.y, bit.z);
        t.setLocalScale(size, size, size);
        t.setLocalRotation(bit.time * bit.spin, bit.time * bit.spin * 0.7, 0);
    }
}
