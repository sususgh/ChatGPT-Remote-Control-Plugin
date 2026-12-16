import express from "express";
import { WebSocket } from "ws";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";

const PORT = Number(process.env.PORT || 8788);
const RELAY_URL = (process.env.SUSU_RELAY_URL || "https://susu-mobile-relay.2745653191.workers.dev").replace(/\/$/, "");
const CONTROLLER_TOKEN = process.env.SUSU_CONTROLLER_TOKEN || "";
const WINDOWS_RELAY_API_URL = (process.env.WINDOWS_RELAY_API_URL || "").replace(/\/$/, "");
const WINDOWS_CONTROLLER_TOKEN = process.env.WINDOWS_CONTROLLER_TOKEN || "";
const app = express();
app.use(express.json({ limit: "1mb" }));

function authorized(req) {
  const value = req.get("authorization") || "";
  const supplied = value.startsWith("Bearer ") ? value.slice(7) : "";
  if (!CONTROLLER_TOKEN || supplied.length !== CONTROLLER_TOKEN.length) return false;
  return timingSafeEqual(Buffer.from(supplied), Buffer.from(CONTROLLER_TOKEN));
}
app.get("/health", (_req, res) => res.json({
  ok: true,
  service: "chatgpt-remote-control",
  version: "0.3.0",
  androidRelayConfigured: Boolean(RELAY_URL),
  windowsRelayConfigured: Boolean(WINDOWS_RELAY_API_URL && WINDOWS_CONTROLLER_TOKEN)
}));

let active = null;
let pending = new Map();
function connectRelay(code) {
  return new Promise((resolve, reject) => {
    const wsUrl = RELAY_URL.replace(/^https:/, "wss:").replace(/^http:/, "ws:") + "/ws?role=controller&code=" + encodeURIComponent(code);
    const socket = new WebSocket(wsUrl);
    const timer = setTimeout(() => { socket.close(); reject(new Error("Relay connection timed out")); }, 10000);
    socket.once("open", () => {
      clearTimeout(timer);
      active = { socket, code, connectedAt: new Date().toISOString() };
      socket.on("message", raw => {
        let msg; try { msg = JSON.parse(raw.toString()); } catch { return; }
        if (msg.id && pending.has(msg.id)) {
          const waiter = pending.get(msg.id); pending.delete(msg.id); clearTimeout(waiter.timer); waiter.resolve(msg);
        }
      });
      socket.on("close", () => { if (active?.socket === socket) active = null; });
      socket.on("error", () => { if (active?.socket === socket) active = null; });
      resolve(active);
    });
    socket.once("error", err => { clearTimeout(timer); reject(err); });
  });
}
function sendCommand(action, params = {}) {
  if (!active || active.socket.readyState !== WebSocket.OPEN) throw new Error("No phone connected. Enter the six-digit PIN shown by the Android app using connect_phone.");
  const id = randomUUID();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error("Phone command timed out; check the phone foreground service.")); }, 15000);
    pending.set(id, { resolve, reject, timer });
    active.socket.send(JSON.stringify({ type: "command", id, action, ...params }));
  });
}
async function windowsRequest(method, path, payload) {
  if (!WINDOWS_RELAY_API_URL || !WINDOWS_CONTROLLER_TOKEN) {
    throw new Error("Windows relay is not configured. Set WINDOWS_RELAY_API_URL and WINDOWS_CONTROLLER_TOKEN on the MCP server.");
  }
  const response = await fetch(WINDOWS_RELAY_API_URL + path, {
    method,
    headers: { Authorization: "Bearer " + WINDOWS_CONTROLLER_TOKEN, ...(payload ? { "Content-Type": "application/json" } : {}) },
    ...(payload ? { body: JSON.stringify(payload) } : {})
  });
  const body = await response.text();
  let data; try { data = body ? JSON.parse(body) : {}; } catch { data = { raw: body.slice(0, 2000) }; }
  if (!response.ok) throw new Error("Windows relay " + response.status + ": " + JSON.stringify(data));
  return data;
}
function devicePath(deviceId) {
  if (!/^[A-Za-z0-9._-]{1,80}$/.test(deviceId)) throw new Error("Invalid device ID.");
  return "/v1/devices/" + encodeURIComponent(deviceId);
}
function textResult(data) { return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] }; }

function buildServer() {
  const server = new McpServer({ name: "ChatGPT Remote Control", version: "0.3.0" });

  // Android phone pairing and control. The phone generates its own six-digit, five-minute PIN.
  server.tool("connect_phone", "Connect to the Android phone by entering the six-digit one-time PIN displayed in SuSu Mobile on the phone.", { code: z.string().regex(/^\d{6}$/, "Enter the six-digit PIN displayed on the phone.") }, async ({ code }) => {
    await connectRelay(code);
    return textResult({ device: "android", connected: true, connectedAt: active.connectedAt });
  });
  server.tool("phone_status", "Check whether the paired Android phone has an active remote-control channel.", {}, async () => textResult({ device: "android", connected: !!active && active.socket.readyState === WebSocket.OPEN, connectedAt: active?.connectedAt ?? null }));
  server.tool("tap_screen", "Tap a coordinate on the connected Android phone. Screen capture is not yet exposed by this prototype.", { x: z.number().int().nonnegative(), y: z.number().int().nonnegative() }, async ({ x, y }) => textResult(await sendCommand("tap", { x, y })));
  server.tool("swipe_screen", "Swipe on the connected Android phone screen.", { x1: z.number().int().nonnegative(), y1: z.number().int().nonnegative(), x2: z.number().int().nonnegative(), y2: z.number().int().nonnegative(), durationMs: z.number().int().min(100).max(2000).default(350) }, async args => textResult(await sendCommand("swipe", args)));
  server.tool("click_view", "Click an Android accessibility node by its resource view ID.", { viewId: z.string().min(1).max(256) }, async ({ viewId }) => textResult(await sendCommand("click", { viewId })));
  server.tool("input_text", "Type ordinary non-password text into the currently focused Android field. Password fields are rejected by the Android app.", { value: z.string().max(2000), viewId: z.string().max(256).optional() }, async args => textResult(await sendCommand("text", args)));
  server.tool("disconnect_phone", "Close the remote-control channel to the paired Android phone.", {}, async () => {
    if (active) { active.socket.close(1000, "Disconnected by user"); active = null; }
    return textResult({ device: "android", disconnected: true });
  });

  // Windows computer pairing and control, routed to the existing Windows relay API.
  server.tool("computer_list_devices", "List Windows computers currently connected to the authorized relay.", {}, async () => textResult(await windowsRequest("GET", "/v1/devices")));
  server.tool("computer_generate_pairing_code", "Generate a six-digit, five-minute one-time pairing code. Enter this code in the Windows companion app and approve the pairing locally.", {}, async () => textResult(await windowsRequest("POST", "/v1/pairing/controller-code")));
  server.tool("computer_pair_device", "Redeem the six-digit one-time code displayed by the Windows companion app. The user must approve on Windows.", { code: z.string().regex(/^\d{6}$/) }, async ({ code }) => textResult(await windowsRequest("POST", "/v1/pairing/redeem", { code })));
  server.tool("computer_pairing_status", "Check whether the Windows user approved or rejected a pairing request.", { requestId: z.string().min(1).max(128) }, async ({ requestId }) => textResult(await windowsRequest("GET", "/v1/pairing/status/" + encodeURIComponent(requestId))));
  server.tool("computer_list_paired_devices", "List paired Windows devices.", {}, async () => textResult(await windowsRequest("GET", "/v1/paired-devices")));
  server.tool("computer_unpair_device", "Revoke a paired Windows device.", { deviceId: z.string().min(1).max(80) }, async ({ deviceId }) => textResult(await windowsRequest("DELETE", devicePath(deviceId) + "/revoke")));
  server.tool("computer_start_session", "Start a remote-control session on a paired Windows computer.", { deviceId: z.string().min(1).max(80) }, async ({ deviceId }) => textResult(await windowsRequest("POST", devicePath(deviceId) + "/session/start")));
  server.tool("computer_get_screenshot", "Capture the screen of a paired Windows computer with an active session.", { deviceId: z.string().min(1).max(80) }, async ({ deviceId }) => textResult(await windowsRequest("GET", devicePath(deviceId) + "/screenshot")));
  server.tool("computer_mouse_move", "Move the mouse pointer on the Windows desktop.", { deviceId: z.string().min(1).max(80), x: z.number().int().nonnegative(), y: z.number().int().nonnegative() }, async ({ deviceId, x, y }) => textResult(await windowsRequest("POST", devicePath(deviceId) + "/action", { type: "mouse_move", x, y })));
  server.tool("computer_mouse_click", "Click the Windows desktop.", { deviceId: z.string().min(1).max(80), x: z.number().int().nonnegative().optional(), y: z.number().int().nonnegative().optional(), button: z.enum(["left", "right", "middle"]).default("left"), clicks: z.number().int().min(1).max(2).default(1) }, async ({ deviceId, ...action }) => textResult(await windowsRequest("POST", devicePath(deviceId) + "/action", { type: "mouse_click", ...action })));
  server.tool("computer_mouse_scroll", "Scroll the active Windows desktop view.", { deviceId: z.string().min(1).max(80), amount: z.number().int().min(-10).max(10).refine(v => v !== 0) }, async ({ deviceId, amount }) => textResult(await windowsRequest("POST", devicePath(deviceId) + "/action", { type: "mouse_scroll", amount })));
  server.tool("computer_keyboard_press", "Press a named key on the Windows computer.", { deviceId: z.string().min(1).max(80), key: z.string().min(1).max(100) }, async ({ deviceId, key }) => textResult(await windowsRequest("POST", devicePath(deviceId) + "/action", { type: "key_press", key })));
  server.tool("computer_keyboard_hotkey", "Send a keyboard shortcut to the Windows computer, such as CTRL+S.", { deviceId: z.string().min(1).max(80), keys: z.string().min(1).max(100) }, async ({ deviceId, keys }) => textResult(await windowsRequest("POST", devicePath(deviceId) + "/action", { type: "hotkey", key: keys })));
  server.tool("computer_type_text", "Type ordinary text into the focused Windows application.", { deviceId: z.string().min(1).max(80), text: z.string().max(2000) }, async ({ deviceId, text }) => textResult(await windowsRequest("POST", devicePath(deviceId) + "/action", { type: "type_text", text })));
  server.tool("computer_stop_session", "Stop remote control on a Windows computer and release input state.", { deviceId: z.string().min(1).max(80) }, async ({ deviceId }) => textResult(await windowsRequest("POST", devicePath(deviceId) + "/session/stop")));
  return server;
}

app.post("/mcp", async (req, res) => {
  if (!authorized(req)) return res.status(401).json({ error: "unauthorized" });
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  const server = buildServer();
  res.on("close", () => { void transport.close(); void server.close(); });
  try { await server.connect(transport); await transport.handleRequest(req, res, req.body); }
  catch (error) { if (!res.headersSent) res.status(500).json({ error: error instanceof Error ? error.message : "MCP request failed" }); }
});
app.get("/mcp", (_req, res) => res.status(405).set("Allow", "POST").send("Use POST for MCP requests."));
app.delete("/mcp", (_req, res) => res.status(405).send("Stateless MCP endpoint."));
app.listen(PORT, "0.0.0.0", () => console.log(`ChatGPT Remote Control MCP listening on :${PORT}`));
