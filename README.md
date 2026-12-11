# ChatGPT Remote Control Plugin

Cross-platform ChatGPT and DSH plugin integrations for the **ChatGPT Remote Control** system.

This repository contains the plugin-side adapters and user-facing pairing flows. It is intentionally separate from the Windows companion agent and relay/MCP services.

## Related project

- Windows agent, relay and MCP gateway: https://github.com/sususgh/ChatGPT-Remote-Control

## Planned components

| Component | Purpose | Status |
|---|---|---|
| DSH Desktop adapter | Register computer-control tools in DSH Desktop | Planned |
| DSH Web adapter | Provide the same device and session workflows in DSH Web | Planned |
| ChatGPT integration package | Connect ChatGPT to the deployed MCP gateway | Integration contract defined in the main repository; live E2E pending |
| QR + manual pairing UI | Reusable camera-scanning and six-digit-code UI module; host/relay wiring pending | Partial |
| Shared protocol client | Typed requests, authentication handling, timeouts and error mapping | Planned |

## Security principles

- Pairing codes are short-lived and single-use; they are never long-term credentials.
- Scanning a QR code only submits a pairing request. It does **not** grant computer access.
- The Windows user must explicitly approve each pairing request locally.
- Never commit access tokens, device credentials, relay secrets, or private deployment URLs.
- Use HTTPS for browser-based pairing and authenticated MCP transport.
- Keep permissions explicit, revocable, and least-privilege.
- Preserve local pause, disconnect, revoke, and emergency-stop controls.

## Development status

**Initial repository scaffold.** No production-ready plugin adapter, QR scanner, or end-to-end connection is claimed yet. Each integration will be implemented and tested against the actual DSH host and the main repository's current MCP contract.

## Planned layout

```text
src/
  shared/       Shared protocol types and client
  dsh/          DSH Desktop/Web adapter
  chatgpt/      ChatGPT integration assets and handoff
  pairing/      QR and manual pairing flow
docs/
  ARCHITECTURE.md
  SECURITY.md
  DEVELOPMENT.md
tests/
```

## License

No license has been granted yet. Until a LICENSE file is added, all rights are reserved by the copyright holder.
