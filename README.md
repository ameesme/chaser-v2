# chaser-v2

Real-time lighting sequencer with:
- browser-based piano-roll editor + room visualizer
- ArtNet output
- MQTT output
- JSON-backed programs, fixtures, and environments

## Run

```bash
pnpm install
pnpm run dev
```

Server starts on `http://localhost:3000`.

## Debug logging

Debug logging is off by default. In Home Assistant, open **Chaser DMX → Configuration**,
set `debug` to `true`, save and restart the add-on. Reproduce the issue and check
its **Log** tab. For a standalone run, use `CHASER_DEBUG=1 pnpm run dev`.

Look for `startup-debug` first: it shows the loaded fixture and program counts,
and each environment's enabled and disabled outputs. Further traces cover the
sequencer, WebSocket events, MQTT and Art-Net/DMX frames. Frame traces can be
verbose; turn `debug` back off and restart after troubleshooting. Review logs
for local device identifiers and network details before sharing them.

## Scripts

- `pnpm run dev`: run server with watch mode
- `pnpm run check`: type-check
- `pnpm run build`: build to `dist/`
- `pnpm test`: build and smoke-test the debug option with outputs disabled
- `pnpm run artnet:test -- <args>`: send targeted ArtNet test patterns
- `pnpm run artnet:probe -- <args>`: probe panel/channel mapping

## Data Model

- `data/fixtures.json`: fixture type definitions
- `data/environments.json`: fixture placements, outputs, render FPS
- `data/programs.json`: sequencer programs and steps

## API

- `GET /health`
- `GET /api/config`: fixtures and environments, without output settings
- `GET /api/state`: playhead state and current values
- `POST /api/control`: send one control message, returns the new state
- `GET /api/programs`
- `POST /api/programs`
- `PUT /api/programs/:id`
- `DELETE /api/programs/:id`

`POST /api/control` takes the same messages as the WebSocket:

```json
{ "type": "tempo", "payload": { "spm": 90 } }
```

### Controlling Chaser from an agent

With [ha-mcp](https://github.com/homeassistant-ai/ha-mcp), an agent can call this
API through Home Assistant Ingress, so no port has to be opened. It looks up the
add-on slug with `ha_get_app`, then calls `ha_manage_app`:

```json
{
  "slug": "<prefix>_chaser_dmx",
  "path": "/api/control",
  "method": "POST",
  "body": { "type": "program", "payload": { "programId": "<id>" } }
}
```

Read `/api/config` and `/api/programs` first for the IDs. `program` only selects
a program, send `play` to start it. When ha-mcp runs as an add-on itself, it
needs its `ha_mcp_tools` component to reach Ingress.

Other MCP servers can use the MQTT entities: fixture lights, tempo, blackout,
pause, play from start and a button per program.

## WebSocket Protocol

Client -> server:
- `play`
- `pause`
- `next`
- `previous`
- `seek` with `{ stepIndex }`
- `blackout` with `{ enabled }`
- `tempo` with `{ spm }`
- `loop` with `{ enabled }`
- `program` with `{ programId }`
- `layerASet` with `{ fixtureId, featureId, value }`: static value, shown while paused
- `layerAClearFeature` with `{ fixtureId, featureId }`
- `layerAClearFixture` with `{ fixtureId }`

Server -> client:
- `programs` with full program list
- `config` with fixtures + environments, without output settings
- `frame` with rendered values + playhead state

## Project Layout

- `src/index.ts`: app bootstrap and wiring
- `src/api/routes.ts`: HTTP routes
- `src/api/control.ts`: control messages, shared by HTTP and WebSocket
- `src/core/*`: sequencer, render packet, renderer, program store
- `src/outputs/*`: simulator, ArtNet, MQTT outputs
- `src/tools/artnet-test.ts`: ArtNet debug/probe CLI
- `src/ws/*`: websocket hub and protocol
- `public/*`: web editor/simulator UI
