import { element } from "./Dom";

/** A card to pick: a title, a note, and what else it wants to show. */
export interface Pick {
    title: string;
    note: string;
    /** Why it cannot be picked yet. */
    closed?: string;
    /** A colour beside the title. */
    color?: string;
    chosen: boolean;
    onPick: () => void;
    extra?: (parent: HTMLElement) => void;
}

/** Fills a grid with cards. */
export function showPicks(grid: HTMLElement, picks: Pick[]): void {
    grid.replaceChildren(...picks.map((pick) => {
        const card = element("button", { class: pick.chosen ? "on" : "", onClick: pick.onPick }), title = element("b", { parent: card });
        card.disabled = !!pick.closed;
        if (pick.color) element("i", { class: "swatch", style: `background:${pick.color}`, parent: title });
        title.append(pick.title);
        element("small", { text: pick.closed ?? pick.note, parent: card });
        pick.extra?.(card);
        return card;
    }));
}
