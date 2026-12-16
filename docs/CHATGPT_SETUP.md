# ChatGPT setup — 手机控制端

## What this repository provides

A hosted, stateless Streamable HTTP MCP endpoint at `POST /mcp`. It is not a ZIP that ChatGPT installs locally. Deploy this service to a public HTTPS host, configure bearer authentication, then add its MCP URL in a ChatGPT workspace that supports custom MCP connectors.

## Deploy

1. Deploy this repository with the included Dockerfile to a Node.js host.
2. Configure `SUSU_RELAY_URL` to the deployed SuSu Mobile Relay Worker.
3. Configure `SUSU_RELAY_ADMIN_SECRET` to exactly match the Worker secret `PAIRING_ADMIN_SECRET`.
4. Set `SUSU_CONTROLLER_TOKEN` to a separate, high-entropy secret. Never use the pairing code as this token.
5. Expose HTTPS and verify `GET /health`.

## Connect from ChatGPT

In a ChatGPT workspace that exposes custom MCP connectors, add the deployed MCP server URL ending in `/mcp`, choose bearer-token authentication if offered, and supply `SUSU_CONTROLLER_TOKEN`. Availability and UI labels depend on the ChatGPT plan and workspace policy. If the account does not expose custom MCP connectors, use the same endpoint from a compatible MCP client until access is available.

## Pair a phone

1. Install and open SuSu Mobile on the real Android phone.
2. Enable its Accessibility Service manually and start its visible foreground service.
3. In ChatGPT, call `create_pairing_code`.
4. Enter the returned six-digit code in the Android app within five minutes.
5. Call `connect_phone` with that code.
6. Use the exposed tools. Disconnect when finished.

## Tools currently implemented

- `create_pairing_code`
- `connect_phone`
- `phone_status`
- `tap_screen`
- `swipe_screen`
- `click_view`
- `input_text`
- `disconnect_phone`

## Current prototype limitations

The current relay forwards command messages but does not yet provide a complete device registry, screen-frame retrieval, command-result correlation, or a persistent multi-device session. Consequently, this MCP adapter is an initial integration and must be tested against the matching Android protocol before being described as production-ready. Screen capture, app launch, file transfer, and automatic visual navigation are not exposed yet. Do not use it for password entry, payment confirmation, CAPTCHA solving, or bypassing access controls.
