# ChatGPT setup — 手机控制端

The Android phone generates its own six-digit one-time PIN. The MCP controller never creates the PIN.

## Connect
1. Install and open SuSu Mobile on the real Android phone.
2. Enable its Accessibility Service manually.
3. Tap **生成 PIN 并连接** on the phone. The app requests a five-minute PIN from the existing SuSu Mobile Relay, displays it, and starts its visible foreground service.
4. In ChatGPT, call `connect_phone` with that six-digit PIN.
5. Call `phone_status` to verify the controller channel.
6. Use the remote-control tools and disconnect when finished.

## MCP endpoint
Deploy this service as an HTTPS Streamable HTTP MCP endpoint at `POST /mcp`. Configure a long random `SUSU_CONTROLLER_TOKEN` and use bearer authentication. The relay URL defaults to the existing SuSu Mobile Relay Worker.

## Tools
- `connect_phone(code)` — connect using the PIN displayed by the phone.
- `phone_status` — report controller WebSocket state.
- `tap_screen`, `swipe_screen`, `click_view`, `input_text` — send supported Android actions.
- `disconnect_phone` — close the current controller session.

## Important deployment limitation
The relay is already a deployed Cloudflare Worker, but this MCP service is a separate HTTPS endpoint and still needs hosting unless it is ported into the Worker. ChatGPT custom MCP connector availability depends on the ChatGPT plan and workspace. This source repository is not directly uploaded as a ZIP plugin.

## Prototype limitations
The current Android prototype has no screen-capture response tool yet. Relay messages can be forwarded, but end-to-end command acknowledgement must be verified against the device implementation. Do not describe this as production-ready until real-device tests pass. Do not use for password entry, payment confirmation, CAPTCHA solving, or bypassing access controls.
