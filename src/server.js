import express from "express";
import { WebSocket } from "ws";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";

const PORT = Number(process.env.PORT || 8788);
const RELAY_URL = (process.env.SUSU_RELAY_URL || "https://susu-mobile-relay.2745653191.workers.dev").replace(/\/$/, "");
const RELAY_ADMIN_SECRET = process.env.SUSU_RELAY_ADMIN_SECRET || "";
const CONTROLLER_TOKEN = process.env.SUSU_CONTROLLER_TOKEN || "";
const app = express();
app.use(express.json({ limit: "1mb" }));

function authorized(req) {
  const value = req.get("authorization") || "";
  const supplied = value.startsWith("Bearer ") ? value.slice(7) : "";
  if (!CONTROLLER_TOKEN || supplied.length !== CONTROLLER_TOKEN.length) return false;
  return timingSafeEqual(Buffer.from(supplied), Buffer.from(CONTROLLER_TOKEN));
}
app.get("/health", (_req, res) => res.json({ ok: true, service: "susu-phone-controller", version: "0.2.0" }));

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
  if (!active || active.socket.readyState !== WebSocket.OPEN) throw new Error("No phone connected. Create a pairing code, enter it in the Android app, start its foreground service, then call connect_phone.");
  const id = randomUUID();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error("Phone command timed out; check the phone foreground service.")); }, 15000);
    pending.set(id, { resolve, reject, timer });
    active.socket.send(JSON.stringify({ type: "command", id, action, ...params }));
  });
}
function textResult(data) { return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] }; }

function buildServer() {
  const server = new McpServer({ name: "SuSu Phone Controller", version: "0.2.0" });
  server.tool("create_pairing_code", "Create a short-lived six-digit pairing code. Enter it in the SuSu Android app; it expires in five minutes.", {}, async () => {
    if (!RELAY_ADMIN_SECRET) throw new Error("SUSU_RELAY_ADMIN_SECRET is not configured on the server.");
    const response = await fetch(RELAY_URL + "/api/pair/create", { method: "POST", headers: { "X-Pairing-Admin": RELAY_ADMIN_SECRET } });
    if (!response.ok) throw new Error("Relay refused pairing-code creation: HTTP " + response.status);
    return textResult(await response.json());
  });
  server.tool("connect_phone", "Connect to the phone after it has entered the six-digit pairing code and started the visible foreground service.", { code: z.string().regex(/^\d{6}$/) }, async ({ code }) => {
    await connectRelay(code);
    return textResult({ connected: true, connectedAt: active.connectedAt });
  });
  server.tool("phone_status", "Report whether the paired Android phone has an active remote-control channel.", {}, async () => textResult({ connected: !!active && active.socket.readyState === WebSocket.OPEN, connectedAt: active?.connectedAt ?? null }));
  server.tool("tap_screen", "Tap a coordinate on the connected phone screen. Use coordinates from a user-provided or otherwise available screen image; this prototype does not yet expose screen capture.", { x: z.number().int().nonnegative(), y: z.number().int().nonnegative() }, async ({ x, y }) => textResult(await sendCommand("tap", { x, y })));
  server.tool("swipe_screen", "Swipe on the connected phone screen.", { x1: z.number().int().nonnegative(), y1: z.number().int().nonnegative(), x2: z.number().int().nonnegative(), y2: z.number().int().nonnegative(), durationMs: z.number().int().min(100).max(2000).default(350) }, async args => textResult(await sendCommand("swipe", args)));
  server.tool("click_view", "Click an Android accessibility node by its resource view ID.", { viewId: z.string().min(1).max(256) }, async ({ viewId }) => textResult(await sendCommand("click", { viewId })));
  server.tool("input_text", "Type ordinary non-password text into the currently focused accessible field. Password fields are rejected by the Android app.", { value: z.string().max(2000), viewId: z.string().max(256).optional() }, async args => textResult(await sendCommand("text", args)));
  server.tool("disconnect_phone", "Close the remote-control channel to the paired phone.", {}, async () => {
    if (active) { active.socket.close(1000, "Disconnected by user"); active = null; }
    return textResult({ disconnected: true });
  });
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
app.listen(PORT, "0.0.0.0", () => console.log(`SuSu Phone Controller MCP listening on :${PORT}`));
