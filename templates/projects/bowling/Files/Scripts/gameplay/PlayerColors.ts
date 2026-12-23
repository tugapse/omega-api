import { ClassMetadata, ClassType, Color, ScriptBehaviour } from "omega-game-engine";

/** The colour of each player: their shirt and their name on the screen. */
export class PlayerColors extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "PlayerColors", type: ClassType.EntityBehaviour, path: "Bowling",
        description: "The colour each player wears.",
    };

    player1 = new Color(0.85, 0.28, 0.17, 1);
    player2 = new Color(0.12, 0.62, 0.6, 1);
    player3 = new Color(0.88, 0.65, 0.15, 1);
    player4 = new Color(0.48, 0.3, 0.77, 1);

    of(player: number): number[] {
        const { r, g, b } = [this.player1, this.player2, this.player3, this.player4][player % 4];
        return [r, g, b];
    }

    css(player: number): string {
        return `rgb(${this.of(player).map((c) => Math.round(c * 255)).join(", ")})`;
    }
}
