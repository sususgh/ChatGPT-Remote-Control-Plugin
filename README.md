# 手机控制端 | SuSu Phone Controller

Remote MCP controller for user-authorized real Android devices. ChatGPT (or another compatible MCP client) issues commands; the SuSu Android app executes them locally; SuSu Mobile Relay forwards messages over WSS.

```
ChatGPT / MCP client -- HTTPS MCP --> SuSu Phone Controller
        -- WSS --> SuSu-Mobile-Relay -- WSS --> SuSu-Mobile-Android
```

## Quick start
Requires Node.js 22.13+.

```sh
cp .env.example .env
# Edit .env and set the two secrets
npm install
npm start
```

Exposes GET /health and authenticated Streamable HTTP MCP at POST /mcp (port 8788 by default). Deploy with the included Dockerfile behind HTTPS.

## MCP tools
- create_pairing_code — create a five-minute code through the relay.
- connect_phone — connect after the phone has entered the code and started its foreground service.
- phone_status — inspect the controller channel.
- tap_screen, swipe_screen, click_view, input_text — send supported Android actions.
- disconnect_phone — close the channel.

See [docs/CHATGPT_SETUP.md](docs/CHATGPT_SETUP.md). ChatGPT connects to the deployed HTTPS MCP endpoint; it does not install this source repository as an APK or ZIP.

## Prototype status
This is an initial MCP integration, not yet production-ready. The current relay protocol has not been verified to correlate command responses, and Android screen capture/result reporting is not yet implemented. Do not claim full remote phone operation until end-to-end tests pass.

Security: use HTTPS/WSS, separate high-entropy secrets, short-lived pairing codes, visible foreground notification, and local pause/disconnect controls. Never bypass platform login, CAPTCHA, payment confirmation, or access controls.

No license is granted until a LICENSE file is added.
