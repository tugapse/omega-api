import { MeshRendererBehaviour, RenderLayer } from "omega-game-engine";

/** Drawing something after the solid things, so they show through it. */
export class SeeThrough {
    /** Scenes do not keep this: call it when the scene starts. */
    static apply(renderer: MeshRendererBehaviour): void {
        renderer.renderLayer = RenderLayer.TRANSPARENT;
        renderer.writeToDepthBuffer = false;
        renderer.castShadows = false;
    }
}
