# 手机控制端 | SuSu Phone Controller

A remote MCP controller for user-authorized Android devices. The Android phone generates its own six-digit, five-minute PIN; ChatGPT connects with that PIN through the MCP server; the existing SuSu Mobile Relay carries the WSS control channel.

## Current connection flow

1. Open SuSu Mobile on the phone and enable its Accessibility Service.
2. Tap **生成 PIN 并连接**. The phone requests a one-time PIN from the deployed Relay and connects as the device.
3. In a ChatGPT workspace that supports custom MCP connectors, connect to the hosted MCP endpoint and call `connect_phone` with the PIN shown on the phone.
4. Call `phone_status`, then use the supported device-control tools.
5. Call `disconnect_phone` when finished.

## Repository contents

- `src/server.js`: Node.js Streamable HTTP MCP server.
- `Dockerfile`: container build definition.
- `.env.example`: runtime configuration template.
- `docs/CHATGPT_SETUP.md`: ChatGPT MCP connection instructions.

## Important deployment status

The SuSu Mobile Relay Worker is hosted on Cloudflare and now includes the phone-generated PIN endpoint. The MCP server in this repository is a separate Node.js service and is not yet hosted. A repository ZIP is source code, not an installable ChatGPT connector. To connect ChatGPT, the MCP service must be deployed to a public HTTPS endpoint and added through ChatGPT's supported custom-connector settings.

## MCP tools

- `connect_phone(code)` — connect using the PIN displayed by the phone.
- `phone_status` — report the current controller WebSocket state.
- `tap_screen`, `swipe_screen`, `click_view`, `input_text` — send supported Android actions.
- `disconnect_phone` — close the current controller channel.

## Known prototype limitations

- Screen-frame capture and return to ChatGPT are not implemented yet.
- The current Android app executes supported accessibility commands, but the complete end-to-end command/acknowledgement loop still needs real-device validation.
- App launch, file transfer, and full visual navigation are not yet exposed.
- ChatGPT custom MCP connector availability depends on the account/workspace and client.

## Security

Use HTTPS for MCP, WSS for relay, a separate high-entropy bearer token, short-lived one-time pairing PINs, visible Android foreground notification, and local pause/disconnect controls. Never bypass login, CAPTCHA, payment confirmation, or access controls.
