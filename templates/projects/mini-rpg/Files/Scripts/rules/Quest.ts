import { Inventory } from "./Inventory";

/** How far the quest has got. */
export type QuestStage = "unknown" | "gathering" | "rewarded" | "done";

/** Lines a character says, and what saying them did. */
export interface Talk {
    lines: string[];
    /** The elder took the mushrooms and gave the key. */
    gaveKey?: boolean;
}

/**
 * The elder's errand: bring him mushrooms from the forest, get the key of the
 * old garden, open its chest. What he says follows the stage and what the hero
 * carries. Pure.
 */
export class Quest {
    stage: QuestStage = "unknown";

    constructor(readonly mushroomsWanted = 3) { }

    /** The line of the quest the HUD shows, or "" before it starts. */
    goal(inventory: Inventory): string {
        switch (this.stage) {
            case "unknown": return "";
            case "gathering": return inventory.mushrooms >= this.mushroomsWanted
                ? "Bring the mushrooms to the Elder"
                : `Find mushrooms in the forest: ${inventory.mushrooms} / ${this.mushroomsWanted}`;
            case "rewarded": return "Open the chest in the old garden";
            case "done": return "Quest complete!";
        }
    }

    /** Talking to the elder: what he says, and what changes. */
    talkToElder(inventory: Inventory): Talk {
        switch (this.stage) {
            case "unknown":
                this.stage = "gathering";
                return {
                    lines: [
                        "Ah, a traveller! Welcome to our little village.",
                        `My old bones ache, and only the red mushrooms of the forest help. Could you bring me ${this.mushroomsWanted}?`,
                        "Cross the bridge to the east. Mind the slimes: Space swings your sword.",
                    ],
                };
            case "gathering":
                if (inventory.mushrooms < this.mushroomsWanted) {
                    const left = this.mushroomsWanted - inventory.mushrooms;
                    return { lines: [`${left} more mushroom${left === 1 ? "" : "s"}, please. They grow among the trees across the river.`] };
                }
                inventory.take("mushroom", this.mushroomsWanted);
                inventory.add("key");
                this.stage = "rewarded";
                return {
                    gaveKey: true,
                    lines: [
                        "Wonderful, they are perfect! I feel younger already.",
                        "Take this key. It opens the gate of the old garden, south of the square. What is in the chest is yours.",
                    ],
                };
            case "rewarded":
                return { lines: ["The garden is south of the square, behind the fence. The key opens its gate."] };
            case "done":
                return { lines: ["Thank you, friend. The village is lucky to have you."] };
        }
    }

    /** The chest was opened. */
    finish(): void {
        this.stage = "done";
    }
}
