import { ClassMetadata, ClassType, EntityBehaviour, JsonSerializedData, Keybord, PhysicsWorld, RaycastHit, RigidBodyBehaviour, SpriteAnimatorBehaviour, SpriteRendererBehaviour } from "omega-game-engine";

// The keyboard keeps keys in lower case.
const LEFT = ["arrowleft", "a"];
const RIGHT = ["arrowright", "d"];
const JUMP = [" ", "arrowup", "w"];

/** Surfaces whose normal points up at least this much are floor (slopes up to 60°); steeper ones are walls. */
const FLOOR_NORMAL = 0.5;

const held = (keys: string[]) => keys.some((key) => Keybord.keyDown[key] === true);

/**
 * Runs and jumps: arrows or A / D to run, Space, Up or W to jump. Moves the
 * entity's rigid body (best with a capsule collider), turns its sprite to
 * face the way it runs, and plays its animator's "idle", "run" and "jump"
 * clips. It does not push into walls, so it slides down them; slopes up to
 * 60° are floor it can run up.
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
    /** From the entity's position down to the bottom of its collider, in units. */
    feet = 0.5;
    /** From the entity's position to the side of its collider, in units. */
    halfWidth = 0.4;
    /** Falling below this height puts it back where it started. */
    fallLimit = -15;

    private _body: RigidBodyBehaviour | null = null;
    private _jumpHeld = false;
    private _start: [number, number, number] | null = null;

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
        const position = this.parent.transform.worldPosition;
        this._start ??= [position[0], position[1], position[2]];
        if (position[1] < this.fallLimit) {
            body.teleport(this._start);
            body.setLinearVelocity([0, 0, 0]);
            return;
        }

        const input = (held(RIGHT) ? 1 : 0) - (held(LEFT) ? 1 : 0);
        const jump = held(JUMP);
        const grounded = this.onGround();
        // Pushing into a wall would hold the body against it: let it fall instead.
        const run = input !== 0 && this.wallAhead(input) ? 0 : input;
        const velocity = body.getLinearVelocity();
        let up = velocity[1];
        if (jump && !this._jumpHeld && grounded) up = this.jumpSpeed;
        this._jumpHeld = jump;
        body.setLinearVelocity([run * this.speed, up, 0]);

        const sprite = this.parent.getBehaviour(SpriteRendererBehaviour);
        if (sprite && input !== 0) sprite.flipX = input < 0;
        this.parent.getBehaviour(SpriteAnimatorBehaviour)?.play(!grounded ? "jump" : run !== 0 ? "run" : "idle");
    }

    /** Floor under the feet: rays down from the middle and both sides of the body, through the body itself. */
    private onGround(): boolean {
        for (const dx of [-0.6, 0, 0.6]) {
            const hit = this.probe(dx * this.halfWidth, 0, 0, -1, this.feet + 0.15);
            if (hit && hit.normal[1] >= FLOOR_NORMAL) return true;
        }
        return false;
    }

    /** A wall (not a slope) right beside the body, on the side it would run to. */
    private wallAhead(side: number): boolean {
        for (const dy of [-0.5, 0, 0.5]) {
            const hit = this.probe(0, dy * this.feet, side, 0, this.halfWidth + 0.06);
            if (hit && hit.normal[1] < FLOOR_NORMAL) return true;
        }
        return false;
    }

    /** A ray from a point of the body (its position moved by dx, dy) that passes through the body itself. */
    private probe(dx: number, dy: number, dirX: number, dirY: number, distance: number): RaycastHit | null {
        const world = PhysicsWorld.main;
        if (!world) return null;
        const p = this.parent.transform.worldPosition;
        return world.raycast([p[0] + dx, p[1] + dy, p[2]], [dirX, dirY, 0], distance, true, this.parent);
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
