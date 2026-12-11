# Pairing UX: QR and Manual Match Codes

## Required experience

The plugin must support three pairing actions:

1. **Scan a Windows QR code** — open the fixed HTTPS pairing page and request camera permission only after the user taps Scan.
2. **Enter a Windows match code** — accept the six-digit code shown in the Windows companion and redeem it through the relay.
3. **Show a plugin QR code** — request a short-lived controller-side code and display a QR handoff plus the six-digit code. The Windows companion can scan this QR or the user can type the code into Windows.

Both directions use the same relay pairing state machine. A QR scan or code entry only creates a pending request. It never grants access by itself.

## ChatGPT-specific behavior

Do not assume a third-party ChatGPT plugin can directly invoke a built-in ChatGPT camera scanner. The supported baseline is to open the trusted HTTPS pairing page in a browser, scan there, then return to the ChatGPT workflow. Keep manual code entry available.

OpenAI's current custom MCP documentation describes adding a custom MCP server from the ChatGPT Plugins experience and says custom MCP connections are web-only. It does not document a general QR scanner inside ChatGPT settings. A future native scan shortcut may be added only if the host exposes and documents such a capability.

The QR handoff must not be described as installing the plugin, logging in to ChatGPT, or selecting an already logged-in desktop. It only transfers a short-lived pairing request.

## Windows UI

Show these together:
- QR code
- six-digit manual match code
- expiry countdown
- refresh/cancel action
- pending request identity
- explicit Approve and Reject actions

## Plugin UI

Show:
- **Scan QR code**
- **Enter code manually**
- **Show my QR code**
- six-digit code and expiry countdown when the plugin is initiating pairing
- pending, approved, rejected, expired, and error states

## QR payload

Use a versioned payload with a fixed allowlisted HTTPS handoff origin, one-time six-digit code, and non-secret nonce. Never place device/controller/MCP credentials or reusable tokens in a QR code. Reject unknown versions, untrusted origins, malformed codes, expired codes, and replayed codes.

## Acceptance criteria

- Both pairing directions work by QR handoff and by manual six-digit code.
- Codes expire after the relay TTL (preview default 300 seconds) and can be redeemed only once.
- Invalid attempts are rate-limited.
- The Windows user must approve locally before a paired state is returned.
- Camera denial/unavailability falls back to manual entry.
- Tests cover malformed, expired, replayed, wrong-origin, and rejected pairing requests.
- ChatGPT web and DSH Desktop/Web integration tests are recorded separately; do not claim native ChatGPT mobile scanning unless it is actually supported and tested.

## Status

Specification only. The plugin repository currently has no scanner UI or pairing UI implementation.
