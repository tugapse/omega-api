import { GameBehaviour } from "../core/GameBehaviour";
import { HudLayer } from "./HudLayer";

/** A behaviour that draws a HUD over the game view, and takes it away when the game stops. */
export abstract class HudBehaviour extends GameBehaviour {
    private _layer: HudLayer | null = null;

    /** The HUD's CSS. */
    protected abstract readonly _style: string;

    /** Builds the HUD, once, when every behaviour has started. */
    protected abstract build(layer: HudLayer): void;

    protected get layer(): HudLayer | null {
        return this._layer;
    }

    protected override onReady(): void {
        this._layer = new HudLayer(this._style);
        this.own(() => {
            this._layer?.remove();
            this._layer = null;
        });
        this.build(this._layer);
    }

    protected override onUpdate(_dt: number): void {
        this._layer?.place();
    }
}
