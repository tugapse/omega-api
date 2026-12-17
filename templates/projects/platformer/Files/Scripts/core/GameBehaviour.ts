import { EntityBehaviour, JsonSerializedData, Scene, SceneEntity } from "omega-game-engine";

/** A class of behaviour, to look it up in the scene: one of its own, or the base of several. */
type BehaviourClass<T extends EntityBehaviour> = abstract new (...args: any[]) => T;
type Concrete<T> = new (...args: any[]) => T;

/** The longest step a frame may take, in seconds: after a hiccup the game slows down instead of jumping. */
const MAX_STEP = 0.1;

/**
 * The base of this project's behaviours. The editor also runs `initialize()`
 * and `update(0)` while a scene is being edited, so game code goes in:
 *
 * - `onStart()`: the first frame of the game;
 * - `onReady()`: the second frame, when every behaviour has started;
 * - `onUpdate(dt)`: every frame from then on;
 * - `onStop()`: the game ended or the entity was removed.
 *
 * Public fields show in the inspector and are saved with the scene; fields
 * that start with `_` are neither.
 */
export abstract class GameBehaviour extends EntityBehaviour {
    private _frames = 0;
    private readonly _cleanups: (() => void)[] = [];
    private readonly _found = new Map<unknown, EntityBehaviour>();

    constructor(className: string) {
        super();
        this._className = className;
    }

    protected onStart(): void { }
    protected onReady(): void { }
    protected onUpdate(_dt: number): void { }
    protected onStop(): void { }

    get scene(): Scene {
        return this.parent.scene;
    }

    override update(elapsed: number): void {
        if (!this.parent?.scene?.isRunning) return;
        this._frames++;
        if (this._frames === 1) return this.onStart();
        if (this._frames === 2) this.onReady();
        this.onUpdate(Math.min(elapsed, MAX_STEP));
    }

    override destroy(): void {
        if (this._frames > 0) this.onStop();
        this._frames = 0;
        for (const cleanup of this._cleanups.splice(0)) cleanup();
        super.destroy();
    }

    /** Keeps something to undo when the game stops, such as a listener. */
    protected own(cleanup: () => void): void {
        this._cleanups.push(cleanup);
    }

    /** The behaviour of this class in the scene. */
    protected find<T extends EntityBehaviour>(type: BehaviourClass<T>): T | undefined {
        for (const entity of this.scene.objects) {
            const found = entity.getBehaviour(type as Concrete<T>);
            if (found) return found;
        }
        return undefined;
    }

    /** As `find`, for what the game cannot do without. It looks once, so it can be asked every frame. */
    protected need<T extends EntityBehaviour>(type: BehaviourClass<T>): T {
        const known = this._found.get(type) as T | undefined;
        if (known?.parent?.scene === this.scene) return known;
        const found = this.find(type);
        if (found) this._found.set(type, found);
        if (!found) throw new Error(`${this.className} on "${this.parent.name}" needs a ${type.name} in the scene.`);
        return found;
    }

    /** Every behaviour of this class in the scene. */
    protected findAll<T extends EntityBehaviour>(type: BehaviourClass<T>): T[] {
        return this.scene.objects.flatMap((entity) => entity.getBehaviours(type as Concrete<T>));
    }

    /** This entity and everything under it. */
    protected family(root: SceneEntity = this.parent): SceneEntity[] {
        const children = root.transform.children.map((t) => t.parentEntity).filter((e): e is SceneEntity => !!e);
        return [root, ...children.flatMap((child) => this.family(child))];
    }

    /** The entity with this name under this one. */
    protected part(name: string): SceneEntity | undefined {
        return this.family().find((entity) => entity.name === name);
    }

    /** Shows or hides an entity with everything under it. */
    protected setShown(visible: boolean, root: SceneEntity = this.parent): void {
        for (const entity of this.family(root)) entity.show = visible;
    }

    override toJsonObject(): JsonSerializedData {
        for (const key of Object.keys(this)) {
            if (key.startsWith("_") && !this._serializationIgnoreKeys.includes(key)) this._serializationIgnoreKeys.push(key);
        }
        return { ...super.toJsonObject(), ...this.serializeAutomatically() };
    }

    override fromJson(json: JsonSerializedData): void {
        super.fromJson(json);
        this.deserializeAutomatically(json);
    }
}
