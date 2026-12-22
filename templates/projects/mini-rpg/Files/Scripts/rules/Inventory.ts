/** What can be picked up. */
export type ItemKind = "coin" | "mushroom" | "heart" | "key";

/** What the hero carries. Hearts are not kept: they heal at once. Pure. */
export class Inventory {
    coins = 0;
    mushrooms = 0;
    keys = 0;

    add(kind: ItemKind, amount = 1): void {
        if (kind === "coin") this.coins += amount;
        else if (kind === "mushroom") this.mushrooms += amount;
        else if (kind === "key") this.keys += amount;
    }

    /** Takes some away, if there are that many. */
    take(kind: "mushroom" | "key" | "coin", amount = 1): boolean {
        const field = kind === "coin" ? "coins" : kind === "mushroom" ? "mushrooms" : "keys";
        if (this[field] < amount) return false;
        this[field] -= amount;
        return true;
    }
}
