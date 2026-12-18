import type { BowlingGame } from "../gameplay/BowlingGame";
import { AimStage } from "./AimStage";
import { ApproachStage } from "./ApproachStage";
import { MenuStage } from "./MenuStage";
import { OverStage } from "./OverStage";
import { ReplayStage } from "./ReplayStage";
import { ResultStage } from "./ResultStage";
import { RollStage } from "./RollStage";
import { SettleStage } from "./SettleStage";
import { Stage, StageName } from "./Stage";
import { SweepStage } from "./SweepStage";
import { Turn } from "./Turn";

/** The stages of a turn, in the order they happen. */
export function createStages(game: BowlingGame): Map<StageName, Stage> {
    const turn = new Turn();
    const stages = [
        new MenuStage(game), new AimStage(game, turn), new ApproachStage(game, turn), new RollStage(game, turn),
        new SettleStage(game, turn), new ResultStage(game, turn), new ReplayStage(game), new SweepStage(game, turn), new OverStage(game),
    ];
    return new Map(stages.map((stage) => [stage.name, stage]));
}
