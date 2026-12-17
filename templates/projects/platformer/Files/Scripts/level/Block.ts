import { ClassMetadata, ClassType, MeshData, MeshRendererBehaviour } from "omega-game-engine";
import { tiledBox } from "../view/tiledBox";
import { Actor } from "./Actor";

/** How tall the layer on top of the ground is, and how far it stands out. */
const CAP = { height: 0.26, rise: 0.01, rim: 0.03 };

/**
 * A solid rectangle of the level. The entity is at its lower left corner, on
 * whole metres. Change `width` and `height` in the inspector and the block
 * follows, with its texture repeated every metre.
 */
export class Block extends Actor {
    static metadata: ClassMetadata = {
        name: "Block", type: ClassType.EntityBehaviour, path: "Platformer/Level",
        description: "A solid rectangle. Set its width and height here, not with the scale, and keep it on whole metres.",
    };

    override readonly _order = 1;
    width = 1;
    height = 1;
    /** How far it comes out to the front, and goes back, from the line the hero runs on. */
    front = 0.5;
    back = 0.5;
    /** How far the model goes on below, where nothing is solid: the earth under the ground. */
    below = 0;
    private _built = "";

    constructor() {
        super("Block");
    }

    override update(elapsed: number): void {
        this.fit();
        super.update(elapsed);
    }

    override reset(fresh: boolean): void {
        super.reset(fresh);
        this.level._grid.fill(Math.round(this._home.x), Math.round(this._home.y), this.width, this.height, "solid");
    }

    override get span(): { left: number; right: number } {
        return { left: this._home.x, right: this._home.x + this.width };
    }

    /** Makes the meshes again when the size changed. The parts are called "Body" and, on the ground, "Cap". */
    private fit(): void {
        const size = [this.width, this.height, this.front, this.back, this.below].join();
        if (size === this._built || !(this.width > 0) || !(this.height > 0)) return;
        const body = this.renderer("Body"), cap = this.renderer("Cap");
        if (!body?.mesh.meshData || (cap && !cap.mesh.meshData)) return; // Their model is still loading.
        this._built = size;
        const { width, height, front, back, below } = this;
        reshape(body, tiledBox([0, -below, -back], [width, height, front]));
        if (cap) reshape(cap, tiledBox([0, height + CAP.rise - CAP.height, -back - CAP.rim], [width, height + CAP.rise, front + CAP.rim]));
    }

    private renderer(part: string): MeshRendererBehaviour | null {
        return this.part(part)?.getBehaviour(MeshRendererBehaviour) ?? null;
    }
}

function reshape(renderer: MeshRendererBehaviour, shape: MeshData): void {
    renderer.mesh.meshData = shape;
    if (renderer.shader?.initialized) renderer.shader.initBuffers(renderer._gl, shape);
}
