import type { GolfGame } from "../gameplay/GolfGame";
import { AimStage } from "./AimStage";
import { IntroStage } from "./IntroStage";
import { FlightStage, ResultStage, SwingStage } from "./playStages";
import { CardStage, MenuStage, OverStage } from "./quietStages";
import { Stage, StageName } from "./Stage";

/** The stages of the game, in the order they happen. */
export function createStages(game: GolfGame): Map<StageName, Stage> {
    const types = [MenuStage, IntroStage, AimStage, SwingStage, FlightStage, ResultStage, CardStage, OverStage];
    return new Map(types.map((Type) => new Type(game)).map((stage) => [stage.name, stage]));
}
