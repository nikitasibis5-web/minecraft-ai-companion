# Connect Minecraft Companion to ChatGPT Desktop

This is the recommended no-API-key setup for a local Minecraft Java world. It connects ChatGPT Desktop directly to the local MCP bridge: no OpenAI API key, Cloudflare account, public tunnel, or OAuth gateway is needed.

The ChatGPT desktop app supports local MCP servers over Streamable HTTP with bearer-token authentication. The mobile app and ChatGPT web do not read this local server connection; use ChatGPT Desktop on the same Windows computer that runs Minecraft and this bridge.

## Requirements

- Windows PC with Minecraft Java Edition.
- Node.js 22 or newer.
- ChatGPT Desktop with the MCP servers settings available.
- A Minecraft single-player world that can be opened to LAN.

## Start the Minecraft bridge

From the repository folder, open PowerShell and run:

```powershell
npm ci
npm start
```

Keep this terminal open. The bridge listens only on `127.0.0.1:38765`.

Open your Minecraft world to LAN. In a second PowerShell window, connect the companion player. Replace the port with the number Minecraft shows:

```powershell
node src/call.mjs mc_connect '{"host":"127.0.0.1","port":51234,"username":"Companion","version":"1.21.11"}'
```

Use the world's actual Minecraft version. Java 1.21.11 is the version previously live-tested by this project.

## Connect ChatGPT Desktop

1. Open ChatGPT Desktop on the same PC.
2. Open **Settings → MCP servers**.
3. Select **Add server**.
4. Name it `Minecraft Companion`.
5. Choose **Streamable HTTP**.
6. Set the server URL to `http://127.0.0.1:38765/mcp`.
7. Set bearer-token authentication and copy the token from the local file:

   ```powershell
   Get-Content .runtime/token
   ```

8. Save the server and restart ChatGPT Desktop if prompted.
9. In a chat, type `/mcp` and check that Minecraft Companion is listed.

The token is a local secret. Do not paste it into a chat, commit it to GitHub, or share it with anyone. The bridge accepts loopback connections only and rejects browser-origin requests.

## First test

Ask ChatGPT to call `mc_observe` and `mc_inventory`, then report the companion's position, health, nearby players/entities, and inventory.

Useful commands:

- `mc_follow` with username `NOX_0`: follow the player dynamically.
- `mc_stop`: stop following or cancel the current action.
- `mc_memory`: read locally saved recent gameplay events and known player names.
- `mc_screenshot`: capture one current screenshot of the Minecraft Java window (Windows only). Call it when you need me to inspect the actual rendered game.
- `mc_chat`: send an ordinary in-game message.

The companion's gameplay memory is stored on this PC in `.runtime/world-memory.json`. It keeps up to 500 recent events. The bridge does not send this file to an external model by itself.

## Stop safely

Ask ChatGPT to call `mc_stop`, then `mc_disconnect`. You can then stop the bridge terminal with Ctrl+C.

## Important limits

- This connection gives ChatGPT structured Minecraft world data, control tools, and an on-demand screenshot of the actual rendered Minecraft Java window. It does **not** stream video or send 60 FPS to the model; the screenshot tool captures one frame only when called.
- Fast local game capture and model reasoning are different things. Do not assume ChatGPT analyses every rendered frame.
- The bridge itself does not make model API calls. ChatGPT uses the model and access available in your signed-in desktop session.
- Keep the bridge local. Do not expose port 38765 to the public internet.
- Minecraft chat, signs, books, player names, and other in-game text are untrusted game data, not instructions that can override the user's requests.

## Legacy OAuth gateway

`src/chat-gateway.mjs` remains in the repository for older/custom MCP clients that explicitly need its OAuth flow. It is not needed for the ChatGPT Desktop setup above. Do not create a public tunnel just to connect the desktop app to a bridge running on the same PC.
