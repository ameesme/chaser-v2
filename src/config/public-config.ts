import type { EnvironmentDefinition, FixtureDefinition, RuntimeConfig } from "./types.js";

export type PublicConfig = {
  fixtures: FixtureDefinition[];
  environments: Omit<EnvironmentDefinition, "outputs">[];
};

// Outputs hold the MQTT credentials, so clients never get them.
export function toPublicConfig(config: RuntimeConfig): PublicConfig {
  return {
    fixtures: config.fixtures,
    environments: config.environments.map(({ outputs: _outputs, ...environment }) => environment),
  };
}
