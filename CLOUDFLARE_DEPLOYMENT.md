# Public deployment plan

## Important architecture note

This project currently uses an Express + Socket.IO Node.js backend. Cloudflare Pages static hosting alone cannot run this backend. To publish the current code without rewriting the real-time server, use:

- Cloudflare Pages for the public frontend.
- A Node.js host that supports WebSockets (for example, Render) for `server.js`.

The frontend and backend are configured to be hosted separately. A full Cloudflare-only deployment would require migrating the Socket.IO server to Workers/Durable Objects; that migration is not included in this package.

## 1. Publish the backend

Deploy this repository as a Node.js web service on a host that supports WebSockets.

- Build command: `npm install`
- Start command: `npm start`
- Environment: Node.js 20+
- Set `CLIENT_ORIGIN` to your Cloudflare Pages URL after creating the Pages project.
- Optional TURN variables: `TURN_URLS`, `TURN_USERNAME`, `TURN_CREDENTIAL`.

The backend serves the frontend too, so it can be tested by itself at its public HTTPS URL.

## 2. Publish the frontend on Cloudflare Pages

For a Pages project connected to this GitHub repository:

- Framework preset: None
- Build command: leave empty
- Build output directory: `public`

After the Pages URL is created, edit `public/config.js` in GitHub and set:

```js
window.WT_SERVER_URL = "https://YOUR-BACKEND-HOST";
```

Commit the change. Cloudflare Pages will redeploy automatically.

## 3. Update backend CORS

Set the backend environment variable `CLIENT_ORIGIN` to the exact Cloudflare Pages origin, for example:

`https://watch-together-example.pages.dev`

If you later add a custom domain, include its origin as well, comma-separated.

## Known limitations before public launch

- Rooms are stored in server memory and disappear when the backend restarts or the room becomes empty.
- The current server limits a room to 10 participants.
- Voice chat uses WebRTC and needs TURN credentials for reliable connections across restrictive networks.
- The browser's built-in noise suppression is not equivalent to Discord/Krisp AI isolation.
- Third-party websites may block embedding or playback; DRM and access restrictions are not bypassed.
- Public repository contents are visible to everyone. Never commit passwords, API keys, TURN credentials, or private user data.
