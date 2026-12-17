import { MEDALS } from "../rules/medals";
import { element } from "./Dom";

/** The disc of a medal, or an empty one. */
export function medal(parent: HTMLElement, value: number): void {
    element("i", { class: `medal m${value}`, parent, attributes: { role: "img", "aria-label": MEDALS[value] || "no medal" } });
}
