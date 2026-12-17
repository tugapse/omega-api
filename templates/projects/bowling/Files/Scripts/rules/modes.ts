// The three games that can be played on the lane.
import { ArcadeGame } from "./arcade";
import { ScoredGame } from "./match";
import { ClassicGame } from "./scoring";
import { SparesGame } from "./spares";

export type ModeId = "classic" | "obstacles" | "spares";

export interface Mode {
    id: ModeId;
    name: string;
    description: string;
    newGame: () => ScoredGame;
}

export const MODES: Mode[] = [
    {
        id: "classic", name: "Classic",
        description: "Ten frames, with the rules of bowling.",
        newGame: () => new ClassicGame(),
    },
    {
        id: "obstacles", name: "Obstacles",
        description: "Ten rounds. The more pins you knock down, the more stands on your lane, and the more each pin is worth.",
        newGame: () => new ArcadeGame(),
    },
    {
        id: "spares", name: "Spares",
        description: "Ten hard leaves, one ball for each. Clearing one is worth its stars × 10.",
        newGame: () => new SparesGame(),
    },
];

export const modeOf = (id: string): Mode => MODES.find((mode) => mode.id === id) ?? MODES[0];
