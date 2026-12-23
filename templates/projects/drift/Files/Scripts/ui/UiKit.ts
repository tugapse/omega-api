import {
    Resources, Scene, SceneEntity, UiBehaviour, UiButton, UiCanvas, UiFactory, UiLayout, UiPanel, UiRect, UiText,
} from "omega-game-engine";
import { Looks } from "./Looks";

/** A change to an element's rectangle. */
export type RectEdit = (rect: UiRect) => void;

/** As big as what is in it. */
export const fit: RectEdit = (rect) => {
    rect.fitWidth = true;
    rect.fitHeight = true;
};

/** The same space on every side, or across and down. */
export const sides = (across: number, down = across) => ({ left: across, top: down, right: across, bottom: down });

/**
 * Short ways of making interface entities, over the engine's `UiFactory`.
 * Every element is an entity with a `UiRect` and the behaviours that draw it
 * (`UiPanel`, `UiText`…) or lay out its children (`UiLayout`).
 */
export class UiKit {
    private readonly canvases: SceneEntity[] = [];

    constructor(private readonly scene: Scene) { }

    static rectOf(entity: SceneEntity): UiRect {
        return entity.getBehaviour(UiRect)!;
    }

    static textOf(entity: SceneEntity): UiText {
        return entity.getBehaviour(UiText)!;
    }

    static panelOf(entity: SceneEntity): UiPanel {
        return entity.getBehaviour(UiPanel)!;
    }

    /** A layer of the interface over the game. A unit is a CSS pixel, so texts stay readable on a phone. */
    canvas(name: string, order: number, modal = false): SceneEntity {
        const entity = UiFactory.canvas(Resources.for().gl!, name), canvas = entity.getBehaviour(UiCanvas)!;
        canvas.order = order;
        canvas.modal = modal;
        // Made for a 960 × 640 screen, and grown or shrunk with the screen's height.
        canvas.scaling = "scale";
        canvas.reference = { x: 960, y: 640 };
        canvas.match = 1;
        this.scene.addEntity(entity);
        this.canvases.push(entity);
        return entity;
    }

    add(parent: SceneEntity, name: string, edit: RectEdit | null, ...behaviours: UiBehaviour[]): SceneEntity {
        const entity = UiFactory.entity(name, [0, 0], ...behaviours);
        edit?.(UiKit.rectOf(entity));
        return UiFactory.addTo(this.scene, [entity], parent);
    }

    text(parent: SceneEntity, text: string, look: Partial<UiText>, edit: RectEdit = fit): SceneEntity {
        return this.add(parent, "Text", edit, Object.assign(new UiText(), look, { text }));
    }

    /** Its children one after the other: a column, or a row. */
    stack(parent: SceneEntity, name: string, look: Partial<UiLayout>, edit: RectEdit = fit, ...behaviours: UiBehaviour[]): SceneEntity {
        const layout = Object.assign(new UiLayout(), { padding: sides(0), align: "center", justify: "center" }, look);
        return this.add(parent, name, edit, ...behaviours, layout);
    }

    /** A small dark box with its content in a row: a number of the race. */
    chip(parent: SceneEntity, name: string): SceneEntity {
        const glass = Object.assign(new UiPanel(), Looks.glass(13));
        return this.stack(parent, name, { direction: "row", gap: 7, padding: sides(11, 4) }, fit, glass);
    }

    /** The dark box of a menu, its content in a column. */
    box(parent: SceneEntity, name: string, edit: RectEdit): SceneEntity {
        const glass = Object.assign(new UiPanel(), Looks.glass(18), { color: Looks.color(Looks.INK.dark, 0.9) });
        return this.stack(parent, name, { gap: 10, padding: sides(24, 20), align: "stretch" }, edit, glass);
    }

    /** A veil over the whole game. */
    veil(parent: SceneEntity, alpha: number): SceneEntity {
        const panel = Object.assign(new UiPanel(), { radius: 0, color: Looks.color("#05030c", alpha) });
        return this.add(parent, "Veil", (rect) => rect.anchorTo("stretch"), panel);
    }

    /** A button with a word on it; the main one of a screen is filled. */
    button(parent: SceneEntity, label: string, onClick: () => void, main = false): SceneEntity {
        const ink = Looks.INK;
        const panel = Object.assign(new UiPanel(), {
            color: Looks.color(main ? ink.orange : ink.dark, main ? 1 : 0.6), radius: 12, border: 1,
            borderColor: Looks.color(main ? ink.orange : ink.line),
        });
        const button = new UiButton();
        button.onClick.subscribe(onClick);
        const entity = this.stack(parent, label, { direction: "row", padding: sides(18, 10) }, fit, panel, button);
        this.text(entity, label, Looks.display(16, main ? ink.dark : ink.fg));
        return entity;
    }

    /** The text of a button made by the kit. */
    static labelOf(button: SceneEntity): UiText {
        for (const child of button.transform.children) {
            const text = child.parentEntity?.getBehaviour(UiText);
            if (text) return text;
        }
        throw new Error(`${button.name} has no text`);
    }

    /** Takes away everything under an element. */
    clear(parent: SceneEntity): void {
        for (const child of [...parent.transform.children]) if (child.parentEntity) this.remove(child.parentEntity);
    }

    /** Takes every canvas made here out of the scene. */
    removeAll(): void {
        for (const canvas of this.canvases.splice(0)) this.remove(canvas);
    }

    private remove(entity: SceneEntity): void {
        this.clear(entity);
        // Leaving the scene does not take it out of its parent: the layout would still see it.
        entity.transform.setParent(null);
        this.scene.removeEntity(entity);
    }
}
