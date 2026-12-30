import { ClassMetadata, ClassType, Color, LitMaterial, MeshRendererBehaviour, range, SceneEntity, ScriptBehaviour } from "omega-game-engine";
import { flicker, hourOf, isBetween } from "./DayHours";

interface Window { material: LitMaterial; seed: number; from: number; to: number; level: number }

/** On what holds the houses: their windows light up one by one at dusk, and most go dark late in the evening. */
export class NightWindows extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "NightWindows", type: ClassType.EntityBehaviour, path: "Showcase",
        description: "Lights the windows of the houses under this entity in the evening. Their material is called 'glow'.",
    };

    /** The hour the first ones are lit. */
    @range(0, 24, 0.1)
    from = 18;
    /** The hour the first ones go to bed. */
    @range(0, 24, 0.1)
    bedtime = 22;
    /** How many hours there are from the first to the last. */
    @range(0, 4, 0.1)
    spread = 1.5;
    /** How many keep a light all night. */
    @range(0, 1, 0.05)
    awake = 0.4;
    @range(0, 20, 0.1)
    glow = 1.1;

    private _windows: Window[] = [];
    private _time = 0;

    protected override onReady(): void {
        this._windows = [];
        this.gather(this.parent);
        this._windows.forEach((window) => (window.level = this.lit(window) ? 1 : 0));
        this.show();
    }

    override update(elapsed: number): void {
        this._time += elapsed;
        for (const window of this._windows) window.level = Math.max(0, Math.min(1, window.level + (this.lit(window) ? elapsed : -elapsed) / 1.5));
        this.show();
    }

    private lit(window: Window): boolean {
        const hour = hourOf(this.scene);
        return hour === null || isBetween(hour, window.from, window.to);
    }

    private show(): void {
        for (const { material, seed, level } of this._windows) {
            // Dark glass by day; its light is all its own at night.
            Object.assign(material.color, { r: 0.05 + 0.2 * level, g: 0.06 + 0.09 * level, b: 0.07 });
            Object.assign(material.emissiveColor, { r: 1, g: 0.52, b: 0.2 } satisfies Partial<Color>);
            material.emissiveStrength = this.glow * level * (1 + 0.05 * flicker(this._time * 0.6, seed));
        }
    }

    private gather(entity: SceneEntity): void {
        for (const behaviour of entity.behaviours) {
            const material = behaviour instanceof MeshRendererBehaviour ? behaviour.shader?.material : null;
            if (material instanceof LitMaterial && material.name === "glow") this.add(material);
        }
        for (const child of entity.transform.children) if (child.parentEntity) this.gather(child.parentEntity);
    }

    private add(material: LitMaterial): void {
        const n = this._windows.length + 1, chance = (k: number) => (n * k) % 1;
        const from = this.from + chance(0.618) * this.spread, to = chance(0.377) < this.awake ? 6.5 : (this.bedtime + chance(0.755) * this.spread) % 24;
        this._windows.push({ material, seed: n * 3.7, from, to, level: 0 });
    }
}
