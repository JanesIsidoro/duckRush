# Duck Rush 🦆

3D multiplayer river race. One shared screen hosts the race; players join from their phones, customize their duck (color, hat, neckwear, accessory) and steer it downstream, dodging rocks, waterfalls and each other on the way to the lake finish line.

## Stack
- TypeScript monorepo (`shared`, `server`, `client` workspaces)
- Three.js + Vite (client)
- Node + WebSocket (server)

## Running locally
```bash
npm install
npm run dev:server   # :8080 (ws path /ws)
npm run dev:client
```

## Build & start
```bash
npm run build
npm start
```

Deploy config for Render is in `render.yaml`.
