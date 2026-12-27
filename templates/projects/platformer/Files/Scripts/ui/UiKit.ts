import {
    Resources, Scene, SceneEntity, UiBehaviour, UiButton, UiCanvas, UiFactory, UiInteraction, UiLayout, UiPanel, UiRect, UiText,
} from "omega-game-engine";
import { Looks } from "./Looks";

/** A change to an element's rectangle. */
export type RectEdit = (rect: UiRect) => void;

/** As big as what is in it. */
export const fit: RectEdit = (rect) => {
    rect.fitWidth = true;
    rect.fitHeight = true;
};

/** An equal part of its row, as high as what is in it. */
export const share: RectEdit = (rect) => {
    rect.size.x = 0;
    rect.grow = 1;
    rect.fitHeight = true;
};

/** The same space at both sides, and above and below. */
export const sides = (across: number, down = across) => ({ left: across, top: down, right: across, bottom: down });

/** The height of the screen the interface was drawn for, and how far it shrinks and grows from there. */
const HEIGHT = 640, SMALLEST = 0.85, BIGGEST = 1.7;

/**
 * Short ways of making interface entities, over the engine's `UiFactory`.
 * Every element is an entity with a `UiRect` and the behaviours that draw it
 * (`UiPanel`, `UiText`…) or lay out its children (`UiLayout`).
 */
export class UiKit {
    private readonly canvases: SceneEntity[] = [];
    private readonly screen = Resources.for().gl!.canvas as HTMLCanvasElement;

    constructor(private readonly scene: Scene) { }

    static rectOf(entity: SceneEntity): UiRect {
        return entity.getBehaviour(UiRect)!;
    }

    static panelOf(entity: SceneEntity): UiPanel {
        return entity.getBehaviour(UiPanel)!;
    }

    /** CSS pixels per unit: everything grows with the screen, but never too small to read. */
    private get scale(): number {
        return Math.min(BIGGEST, Math.max(SMALLEST, this.screen.clientHeight / HEIGHT));
    }

    /** The size of the screen in units. */
    get width(): number {
        return this.screen.clientWidth / this.scale;
    }

    get height(): number {
        return this.screen.clientHeight / this.scale;
    }

    /** A layer of the interface. `modal`: while it is shown, the game gets no input. */
    canvas(name: string, order: number, modal = false): SceneEntity {
        const entity = UiFactory.canvas(Resources.for().gl!, name), canvas = entity.getBehaviour(UiCanvas)!;
        Object.assign(canvas, { order, modal, match: 1 });
        this.scene.addEntity(entity);
        this.canvases.push(entity);
        return entity;
    }

    /** Fits the layers to the screen; call it every frame. */
    fitScreen(): void {
        for (const entity of this.canvases) entity.getBehaviour(UiCanvas)!.reference = { x: this.width, y: this.height };
    }

    add(parent: SceneEntity, name: string, edit: RectEdit | null, ...behaviours: UiBehaviour[]): SceneEntity {
        const entity = UiFactory.entity(name, [0, 0], ...behaviours);
        edit?.(UiKit.rectOf(entity));
        return UiFactory.addTo(this.scene, [entity], parent);
    }

    text(parent: SceneEntity, text: string, look: Partial<UiText>, edit: RectEdit = fit): UiText {
        const made = Object.assign(new UiText(), look, { text });
        this.add(parent, "Text", edit, made);
        return made;
    }

    /** Its children one after the other: a column, or a row. */
    stack(parent: SceneEntity, name: string, look: Partial<UiLayout>, edit: RectEdit = fit, ...behaviours: UiBehaviour[]): SceneEntity {
        const layout = Object.assign(new UiLayout(), { padding: sides(0), align: "center", justify: "center" }, look);
        return this.add(parent, name, edit, ...behaviours, layout);
    }

    /** A small dark box with its content in a row: a number of the game. */
    chip(parent: SceneEntity, name: string): SceneEntity {
        return this.stack(parent, name, { direction: "row", gap: 6, padding: sides(11, 5) }, fit, Looks.glass(14));
    }

    /** A button with a word on it. */
    button(parent: SceneEntity, label: string, onClick: () => void, edit: RectEdit = fit, size = 15): SceneEntity {
        const button = new UiButton();
        button.onClick.subscribe(onClick);
        const entity = this.stack(parent, label, { direction: "row", padding: sides(8, 10) }, edit, Looks.glass(12, Looks.INK.line, 0.4), button);
        this.text(entity, label, Looks.body(size, Looks.INK.fg, { weight: 700 }));
        return entity;
    }

    /** The one button of a screen that goes on. */
    mainButton(parent: SceneEntity, label: string, onClick: () => void): SceneEntity {
        const entity = this.button(parent, label, onClick, fit, 20), { teal, cyan, dark } = Looks.INK;
        Object.assign(UiKit.panelOf(entity), { color: Looks.color(teal), endColor: Looks.color(cyan), gradient: "horizontal", border: 0, radius: 14 });
        Object.assign(UiKit.labelOf(entity), { color: Looks.color(dark), weight: 800 });
        return entity;
    }

    /** A round button over the level. */
    roundButton(parent: SceneEntity, label: string, size: number, onClick: () => void): SceneEntity {
        const { cyan } = Looks.INK, button = new UiButton();
        button.onClick.subscribe(onClick);
        const entity = this.stack(parent, label, {}, (rect) => { rect.size = { x: size, y: size }; }, Looks.glass(size / 2, cyan), button);
        this.text(entity, label, Looks.body(size * 0.42, cyan, { weight: 800 }));
        return entity;
    }

    /** Puts the keys and the controller on a button, or takes them off (null). */
    static focus(button: SceneEntity | null): void {
        UiInteraction.focus(button?.getBehaviour(UiButton) ?? null);
    }

    /** The text of a button made by the kit. */
    static labelOf(button: SceneEntity): UiText {
        for (const child of button.transform.children) {
            const text = child.parentEntity?.getBehaviour(UiText);
            if (text) return text;
        }
        throw new Error(`${button.name} has no text`);
    }

    /** Lights a button that is a choice, or puts it out. */
    static light(button: SceneEntity, on: boolean, ink: string): void {
        UiKit.panelOf(button).borderColor = Looks.color(on ? ink : Looks.INK.line);
        UiKit.labelOf(button).color = Looks.color(on ? ink : Looks.INK.muted);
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
