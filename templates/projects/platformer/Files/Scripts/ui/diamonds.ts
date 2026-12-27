/** The big coins as diamonds, the found ones filled. */
export function diamonds(found: readonly boolean[]): string {
    return found.map((taken) => (taken ? "◆" : "◇")).join(" ");
}
