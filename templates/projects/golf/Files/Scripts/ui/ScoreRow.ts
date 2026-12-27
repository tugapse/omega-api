import { ClassMetadata, ClassType, Color, entity, header, SceneEntity, ScriptBehaviour, tooltip, UiPanel, UiRect, UiText } from "omega-game-engine";
import { part, partsIn } from "./parts";

/** One place of the table. `grade`: 1 when it went well, -1 when it went badly. */
export interface ScoreCell {
    text: string;
    grade?: number;
}

/** How wide the columns are. */
export interface ScoreColumns {
    name: number;
    turn: number;
    total: number;
}

/** The most of its column that a number can be: two digits fit. */
const SIZE_PART = 0.66;

/** The room before a name for the player's dot. */
const DOT = 14;

/** A row of the scorecard: a name, one number for each turn, and a total. */
export class ScoreRow extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "ScoreRow", type: ClassType.EntityBehaviour, path: "Golf/UI",
        description: "A row of the scorecard.",
    };

    @entity(UiText) playerName: SceneEntity | null = null;

    @tooltip("Holds one text for each turn.")
    @entity turns: SceneEntity | null = null;

    @entity(UiText) total: SceneEntity | null = null;

    @tooltip("A dot in the colour of the player. The rows of the holes and the pars have none.")
    @entity(UiPanel) dot: SceneEntity | null = null;

    @header("Numbers")
    size = 14;
    plain = new Color(0.965, 0.945, 1);
    good = new Color(0.616, 1, 0.247);
    bad = new Color(1, 0.541, 0.122);

    set color([r, g, b]: number[]) {
        part(this.dot, UiPanel).color = new Color(r, g, b);
    }

    fill(name: string, turns: ScoreCell[], total: string): void {
        part(this.playerName, UiText).text = name;
        part(this.total, UiText).text = total;
        partsIn(this.turns!, UiText).forEach((text, i) => {
            const cell = turns[i];
            text.parent.active = !!cell;
            if (!cell) return;
            text.text = cell.text;
            text.color = this.colorOf(cell.grade ?? 0);
            text.weight = (cell.grade ?? 0) > 0 ? 700 : 400;
        });
    }

    fit({ name, turn, total }: ScoreColumns): void {
        // The name is at the right of a box, and the dot at its left.
        this.playerName!.transform.parent!.parentEntity!.getBehaviour(UiRect)!.size.x = name;
        part(this.playerName, UiRect).size.x = name - DOT;
        part(this.total, UiRect).size.x = total;
        for (const text of partsIn(this.turns!, UiText)) {
            text.size = Math.min(this.size, turn * SIZE_PART);
            text.parent.getBehaviour(UiRect)!.size.x = turn;
        }
    }

    private colorOf(grade: number): Color {
        if (!grade) return this.plain;
        return grade > 0 ? this.good : this.bad;
    }
}
