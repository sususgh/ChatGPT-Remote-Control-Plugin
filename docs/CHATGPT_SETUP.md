# ChatGPT setup — ChatGPT Remote Control

This MCP server exposes Android phone tools and Windows computer tools through one connection. It does not install or run either device agent.

## Connect the plugin

1. Deploy this Node.js service to a public HTTPS endpoint. The MCP endpoint is `https://YOUR-HOST/mcp`.
2. Configure `SUSU_CONTROLLER_TOKEN` as a long random bearer token.
3. Configure the Android Relay URL. For Windows tools, also configure `WINDOWS_RELAY_API_URL` and `WINDOWS_CONTROLLER_TOKEN`.
4. In ChatGPT on the web, add or edit the custom MCP server connection, use the HTTPS `/mcp` URL, configure bearer authentication, and scan/refresh the tools.
5. Keep the existing app identity where the ChatGPT workspace allows editing the existing connection; refresh its tool list after deployment.

## Pair an Android phone

1. Install and open SuSu Mobile on the real Android phone.
2. Enable the SuSu Mobile Accessibility Service manually.
3. Tap **生成 PIN 并连接** on the phone. The phone requests and displays its own six-digit PIN, valid for five minutes, and starts its visible foreground service.
4. In ChatGPT, invoke `connect_phone` and enter the six-digit PIN in the tool's `code` field.
5. Invoke `phone_status` to verify the controller channel.
6. Use `tap_screen`, `swipe_screen`, `click_view`, or `input_text`; call `disconnect_phone` when finished.

## Pair a Windows computer

1. Start the Windows companion agent with its relay credentials.
2. Invoke `computer_generate_pairing_code` in ChatGPT.
3. Enter the returned six-digit code in the Windows companion app and approve the pairing locally.
4. Invoke `computer_pair_device` with that code if required by the pairing flow, then check `computer_pairing_status` and `computer_list_devices`.
5. Start a session with `computer_start_session`, inspect with `computer_get_screenshot`, and use the mouse/keyboard tools.
6. Stop the session with `computer_stop_session`; revoke a device with `computer_unpair_device`.

## Important UI distinction

MCP tool parameters are requested when ChatGPT invokes a tool. This release adds the six-digit `code` parameter to the phone and computer pairing tools; it does not create a permanently visible PIN text box on the plugin's app-details screen. A persistent embedded pairing form requires a separate Apps SDK UI resource and must be implemented and tested as a ChatGPT app interface.

## Current limitations

- Android screen capture/visual feedback is not implemented in the phone tool set yet.
- Windows relay and Android relay are separate backends with separate credentials; this MCP server presents their tools in one ChatGPT connection but does not merge their device registries.
- Windows relay must be deployed and reachable at `WINDOWS_RELAY_API_URL`; Android Relay is a separate Cloudflare Worker.
- Complete phone command acknowledgement and Windows/Android end-to-end sessions require real-device tests.
- ChatGPT custom MCP server creation/management is currently web-only and depends on account/workspace permissions.
- Keep visible local approval, local stop controls, and user consent enabled. Do not use the system to bypass logins, CAPTCHA, payments, or security controls.
