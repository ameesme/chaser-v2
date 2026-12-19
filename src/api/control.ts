import type { ProgramDefinition, RuntimeConfig } from "../config/types.js";
import type { ProgramStore } from "../core/program-store.js";
import type { Sequencer } from "../core/sequencer.js";
import type { ClientEvent } from "../ws/protocol.js";

type ControlPayload = {
  stepIndex?: unknown;
  enabled?: unknown;
  spm?: unknown;
  programId?: unknown;
  fixtureId?: unknown;
  featureId?: unknown;
  value?: unknown;
};

function isChannelValue(value: unknown): boolean {
  return typeof value === "number" && value >= 0 && value <= 255;
}

function validateFixture(type: string, payload: ControlPayload, config: RuntimeConfig): string | null {
  const fixture = config.environments
    .flatMap((environment) => environment.fixtures)
    .find((item) => item.id === payload.fixtureId);
  if (!fixture) return `Unknown fixture: ${payload.fixtureId}`;
  if (type === "layerAClearFixture") return null;

  const features = config.fixtures.find((item) => item.id === fixture.fixtureTypeId)?.features ?? [];
  const feature = features.find((item) => item.id === payload.featureId);
  if (!feature) {
    return `Unknown feature: ${payload.featureId}. Available: ${features.map((item) => item.id).join(", ")}`;
  }
  if (type === "layerAClearFeature") return null;

  const values: unknown[] = Array.isArray(payload.value) ? payload.value : [payload.value];
  if (values.length === feature.channels.length && values.every(isChannelValue)) return null;
  return `value must hold ${feature.channels.length} number(s) between 0 and 255`;
}

export function validateControl(
  body: unknown,
  deps: { config: RuntimeConfig; programStore: ProgramStore; activeProgram: ProgramDefinition | undefined },
): string | null {
  const event = (body ?? {}) as { type?: unknown; payload?: ControlPayload };
  const payload = event.payload ?? {};
  switch (event.type) {
    case "play":
    case "pause":
    case "next":
    case "previous":
      return null;
    case "seek": {
      // The sequencer appends empty steps to the program when seeking past its end.
      const steps = deps.activeProgram?.steps.length ?? 0;
      const index = payload.stepIndex;
      if (typeof index === "number" && Number.isInteger(index) && index >= 0 && index < steps) return null;
      return `stepIndex must be an integer from 0 to ${steps - 1}`;
    }
    case "blackout":
    case "loop":
      return typeof payload.enabled === "boolean" ? null : "enabled must be a boolean";
    case "tempo":
      if (typeof payload.spm === "number" && payload.spm >= 1 && payload.spm <= 500) return null;
      return "spm must be between 1 and 500";
    case "program":
      if (typeof payload.programId === "string" && deps.programStore.get(payload.programId)) return null;
      return `Unknown program: ${payload.programId}`;
    case "layerASet":
    case "layerAClearFeature":
    case "layerAClearFixture":
      return validateFixture(event.type, payload, deps.config);
    default:
      return `Unknown control type: ${event.type}`;
  }
}

export function applyControl(
  event: ClientEvent,
  sequencer: Sequencer,
  applyProgram: (programId: string) => void,
): void {
  switch (event.type) {
    case "play":
      sequencer.play();
      break;
    case "pause":
      sequencer.pause();
      break;
    case "next":
      sequencer.nextStep();
      break;
    case "previous":
      sequencer.previousStep();
      break;
    case "seek":
      sequencer.setStep(event.payload.stepIndex);
      break;
    case "blackout":
      sequencer.setBlackout(event.payload.enabled);
      break;
    case "tempo":
      sequencer.setSpm(event.payload.spm);
      break;
    case "loop":
      sequencer.setLoop(event.payload.enabled);
      break;
    case "program":
      applyProgram(event.payload.programId);
      break;
    case "layerASet":
      sequencer.setLayerAValue(event.payload.fixtureId, event.payload.featureId, event.payload.value);
      break;
    case "layerAClearFeature":
      sequencer.clearLayerAFeature(event.payload.fixtureId, event.payload.featureId);
      break;
    case "layerAClearFixture":
      sequencer.clearLayerAFixture(event.payload.fixtureId);
      break;
  }
}
