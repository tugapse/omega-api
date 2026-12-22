export interface ElementOptions {
    class?: string;
    text?: string;
    parent?: ParentNode;
    style?: string;
    attributes?: Record<string, string>;
    onClick?: () => void;
}

/** Makes one element. The HUD keeps it and changes only what changed. */
export function element<K extends keyof HTMLElementTagNameMap>(tag: K, options: ElementOptions = {}): HTMLElementTagNameMap[K] {
    const made = document.createElement(tag);
    if (options.class) made.className = options.class;
    if (options.text !== undefined) made.textContent = options.text;
    if (options.style) made.style.cssText = options.style;
    for (const [name, value] of Object.entries(options.attributes ?? {})) made.setAttribute(name, value);
    if (options.onClick) made.addEventListener("click", options.onClick);
    options.parent?.append(made);
    return made;
}

/** Writes a text only when it differs, so the browser has nothing to redo. */
export function write(target: HTMLElement, text: string): void {
    if (target.textContent !== text) target.textContent = text;
}
