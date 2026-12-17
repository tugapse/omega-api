import { MeshRendererBehaviour, RenderLayer } from "omega-game-engine";

/** Draws something after the solid things, so that it lets them be seen. Scenes do not keep this: call it when the scene starts. */
export function seeThrough(renderer: MeshRendererBehaviour): void {
    renderer.renderLayer = RenderLayer.TRANSPARENT;
    renderer.writeToDephBuffer = false;
    renderer.castShadows = false;
}
