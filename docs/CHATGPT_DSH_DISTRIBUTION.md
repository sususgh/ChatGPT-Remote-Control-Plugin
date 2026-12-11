# ChatGPT and DSH Distribution Requirements

## Important distinction

A Windows installer, an npm package, a DSH plugin bundle, and a ChatGPT connector are different deliverables. Do not describe a Windows EXE/MSI or a ZIP archive as directly uploadable into ChatGPT as a plugin.

## DSH distribution (primary installable package)

- Publish the DSH adapter as a versioned npm package under the `@sususgh` scope after validating the actual DSH plugin SDK and manifest contract.
- Include a DSH-compatible manifest, tool registration, configuration validation, setup/uninstall instructions, and compatibility tests.
- Provide a downloadable ZIP only if the DSH host supports importing plugin bundles; verify the exact supported format and size limit before promising upload support.
- Support DSH Desktop and DSH Web with a shared protocol client and host-specific adapters.
- Keep secrets out of the package. Users configure their own gateway URL and credentials in the host's secure settings.

## ChatGPT distribution

ChatGPT integration must use a supported remote integration mechanism, such as a hosted MCP server/connector or a supported GPT Action configuration, according to the current ChatGPT product and account capabilities.

Deliverables may include:
- Hosted, HTTPS-accessible MCP gateway endpoint and authentication setup.
- MCP tool schemas and server instructions.
- Connector setup documentation and configuration metadata.
- If using GPT Actions instead, an OpenAPI schema and authentication configuration.

A Windows EXE/MSI and an npm/ZIP plugin package are not themselves uploadable as ChatGPT plugins. The ChatGPT host invokes the remote service; it does not install or run the Windows desktop binary inside ChatGPT.

## Required acceptance tests

1. Install the DSH package in a supported DSH Desktop environment.
2. Install/enable the DSH Web adapter in the supported DSH Web environment.
3. Validate all tool schemas and host registration.
4. Configure the ChatGPT integration using a supported ChatGPT setup flow.
5. Verify authentication, device listing, pairing, local approval, session start/stop, and permission enforcement end to end.
6. Verify package version, checksums, release notes, and rollback instructions.
7. Document the actual upload/import route and limitations for each host; never claim compatibility based on package creation alone.
