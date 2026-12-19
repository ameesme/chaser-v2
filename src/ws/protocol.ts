import type { PublicConfig } from "../config/public-config.js";
import type { ProgramDefinition } from "../config/types.js";
import type { SequencerFrame } from "../core/sequencer.js";

export type ServerEvent =
  | { type: "programs"; payload: ProgramDefinition[] }
  | { type: "config"; payload: PublicConfig }
  | { type: "frame"; payload: SequencerFrame };

export type ClientEvent =
  | { type: "play" }
  | { type: "pause" }
  | { type: "next" }
  | { type: "previous" }
  | { type: "seek"; payload: { stepIndex: number } }
  | { type: "blackout"; payload: { enabled: boolean } }
  | { type: "tempo"; payload: { spm: number } }
  | { type: "loop"; payload: { enabled: boolean } }
  | { type: "program"; payload: { programId: string } }
  | { type: "layerASet"; payload: { fixtureId: string; featureId: string; value: number | number[] } }
  | { type: "layerAClearFeature"; payload: { fixtureId: string; featureId: string } }
  | { type: "layerAClearFixture"; payload: { fixtureId: string } };
