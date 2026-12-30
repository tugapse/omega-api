import { ClassMetadata, ClassType, LitMaterial, MeshRendererBehaviour, ParticleSystemBehaviour, PointLight, range, SceneEntity, ScriptBehaviour } from "omega-game-engine";
import { flicker, hourOf, isBetween } from "./DayHours";

/** On a lantern or a campfire: lit from dusk to dawn, by the scene's day cycle. */
export class NightLight extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "NightLight", type: ClassType.EntityBehaviour, path: "Showcase",
        description: "Lights the lamps, the glowing materials and the flames under this entity at night, and puts them out by day.",
    };

    /** The hour it is lit. */
    @range(0, 24, 0.1)
    from = 18.2;
    /** The hour it is put out. */
    @range(0, 24, 0.1)
    to = 6.3;
    /** Up to this many hours later than its neighbours: somebody goes around with a taper. */
    @range(0, 2, 0.05)
    spread = 0.4;
    /** How much light its lamps give. */
    @range(0, 20, 0.1)
    light = 10;
    /** How bright the lantern's panes, or the embers, are. */
    @range(0, 20, 0.1)
    glow = 2;
    /** How restless the flame is. */
    @range(0, 1, 0.01)
    unrest = 0.12;
    /** Seconds it takes to catch, and to go out. */
    @range(0, 10, 0.1)
    seconds = 2;

    private _lamps: PointLight[] = [];
    private _materials: LitMaterial[] = [];
    private _flames: ParticleSystemBehaviour[] = [];
    private _seed = 0;
    private _late = 0;
    private _level = 0;
    private _time = 0;
    private _burning = false;

    protected override onReady(): void {
        this._lamps = [];
        this._materials = [];
        this._flames = [];
        this.gather(this.parent);
        const [x, , z] = this.transform.worldPosition;
        this._seed = Math.abs(x * 12.9898 + z * 78.233) % 100;
        this._late = (this._seed % 1) * this.spread;
        this._level = this.lit ? 1 : 0;
        this._burning = this._level > 0;
        for (const flame of this._flames) this._burning ? flame.play() : flame.stop({ clear: true });
        this.show();
    }

    override update(elapsed: number): void {
        this._time += elapsed;
        const lit = this.lit, step = this.seconds > 0 ? elapsed / this.seconds : 1;
        this._level = Math.max(0, Math.min(1, this._level + (lit ? step : -step)));
        if (lit !== this._burning) {
            this._burning = lit;
            for (const flame of this._flames) lit ? flame.play() : flame.stop();
        }
        this.show();
    }

    private get lit(): boolean {
        const hour = hourOf(this.scene);
        return hour === null || isBetween(hour, this.from + this._late, this.to + this._late);
    }

    private show(): void {
        const level = this._level * (1 + this.unrest * flicker(this._time, this._seed));
        for (const lamp of this._lamps) {
            // A lamp that is out is not even counted.
            lamp.active = level > 0.01;
            lamp.color.a = this.light * level;
        }
        for (const material of this._materials) material.emissiveStrength = this.glow * level;
    }

    private gather(entity: SceneEntity): void {
        if (entity instanceof PointLight) this._lamps.push(entity);
        for (const behaviour of entity.behaviours) {
            if (behaviour instanceof ParticleSystemBehaviour) this._flames.push(behaviour);
            const material = behaviour instanceof MeshRendererBehaviour ? behaviour.shader?.material : null;
            if (material instanceof LitMaterial && material.emissiveColor.r > 0) this._materials.push(material);
        }
        for (const child of entity.transform.children) if (child.parentEntity) this.gather(child.parentEntity);
    }
}
