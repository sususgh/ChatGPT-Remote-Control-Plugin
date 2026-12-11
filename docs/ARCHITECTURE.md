# Plugin Architecture

## System boundary

The plugin repository is the client/integration layer. It does not contain the Windows desktop agent or relay server.

```text
ChatGPT host / DSH Desktop / DSH Web
              |
              | host-specific adapter
              v
       Shared plugin client
              |
              | authenticated HTTPS / MCP
              v
      Main repository MCP gateway
              |
              v
       Relay service (WSS)
              |
              v
       Windows companion agent
```

Main repository: https://github.com/sususgh/ChatGPT-Remote-Control

## Integration packages

### DSH Desktop and DSH Web

Implement host-specific adapters over one shared client so both surfaces expose consistent tool names, schemas, device state, permission profiles, and error handling. Verify the actual host SDK contract before registering tools. Do not assume desktop and web have identical camera, filesystem, or browser capabilities.

### ChatGPT

ChatGPT connects to the deployed MCP gateway using a supported connector configuration. This repository may hold integration metadata and handoff assets, but creating source files here does not create or publish a ChatGPT connector or deploy the gateway.

### QR pairing

The Windows companion obtains a short-lived, single-use pairing challenge from the relay and renders a QR code. The QR contains only an allowlisted HTTPS pairing URL, a short-lived code, protocol version, and non-secret nonce.

The scanner validates the origin and schema, then submits the pairing request. A successful scan is not authorization: the Windows user must approve the request locally before a paired device can control the PC. A manual code-entry fallback must remain available.

## Trust boundaries

- Never place long-lived credentials or bearer tokens in a QR payload.
- Never accept arbitrary URLs embedded in a QR code.
- Never treat scan/redeem success as local user approval.
- Never bypass local permission enforcement, pause, revoke, or emergency stop.
- Do not expose local Windows agent ports to the public internet.
- Do not log pairing codes, tokens, screen contents, or camera frames.

## Implementation order

1. Confirm the MCP gateway endpoints and request/response schemas in the main repository.
2. Confirm DSH SDK tool-registration and lifecycle contracts.
3. Implement and test a shared typed client.
4. Implement DSH Desktop and Web adapters.
5. Implement the HTTPS QR scanner handoff and manual fallback.
6. Connect ChatGPT through the supported MCP connector configuration.
7. Run end-to-end tests against a deployed relay and a real Windows machine.
