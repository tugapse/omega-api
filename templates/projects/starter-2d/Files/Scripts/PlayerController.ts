import { ClassMetadata, ClassType, EntityBehaviour, JsonSerializedData, Keybord, PhysicsWorld, RigidBodyBehaviour, SpriteAnimatorBehaviour, SpriteRendererBehaviour } from "omega-game-engine";

// The keyboard keeps keys in lower case.
const LEFT = ["arrowleft", "a"];
const RIGHT = ["arrowright", "d"];
const JUMP = [" ", "arrowup", "w"];

const held = (keys: string[]) => keys.some((key) => Keybord.keyDown[key] === true);

/**
 * Runs and jumps: arrows or A / D to run, Space, Up or W to jump. Moves the
 * entity's rigid body, turns its sprite to face the way it runs, and plays
 * its animator's "idle", "run" and "jump" clips.
 */
export class PlayerController extends EntityBehaviour {
    static metadata: ClassMetadata = {
        name: "PlayerController", type: ClassType.EntityBehaviour, path: "Starter",
        description: "Runs and jumps with the keyboard, on a rigid body.",
    };

    /** Running speed, in units a second. */
    speed = 6;
    /** Upward speed of a jump, in units a second. */
    jumpSpeed = 11;
    /** From the entity's position down to its feet, in units. */
    feet = 0.5;

    private _body: RigidBodyBehaviour | null = null;
    private _jumpHeld = false;

    constructor() {
        super();
        this._className = "PlayerController";
    }

    override update(elapsed: number): void {
        super.update(elapsed);
        // The editor updates scenes it shows too: play only while the game runs.
        if (!this.parent?.scene?.isRunning) return;
        const body = this._body ??= this.parent.getBehaviour(RigidBodyBehaviour) ?? null;
        if (!body) return;

        const run = (held(RIGHT) ? 1 : 0) - (held(LEFT) ? 1 : 0);
        const jump = held(JUMP);
        const grounded = this.onGround();
        const velocity = body.getLinearVelocity();
        let up = velocity[1];
        if (jump && !this._jumpHeld && grounded) up = this.jumpSpeed;
        this._jumpHeld = jump;
        body.setLinearVelocity([run * this.speed, up, 0]);

        const sprite = this.parent.getBehaviour(SpriteRendererBehaviour);
        if (sprite && run !== 0) sprite.flipX = run < 0;
        this.parent.getBehaviour(SpriteAnimatorBehaviour)?.play(!grounded ? "jump" : run !== 0 ? "run" : "idle");
    }

    /** Something solid just under the feet (looked for at both sides and the middle, from just below its own collider). */
    private onGround(): boolean {
        const world = PhysicsWorld.main;
        if (!world) return false;
        const p = this.parent.transform.worldPosition;
        for (const dx of [-0.3, 0, 0.3]) {
            const hit = world.raycast([p[0] + dx, p[1] - this.feet - 0.02, p[2]], [0, -1, 0], 0.1);
            if (hit && hit.entity !== this.parent) return true;
        }
        return false;
    }

    // Public fields are saved with the scene; fields that start with "_" are not.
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
