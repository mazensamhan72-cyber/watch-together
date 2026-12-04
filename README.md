# Watch Together

Bilingual synchronized watch-room prototype with YouTube/direct video playback, room codes, Socket.IO synchronization, text chat, and WebRTC voice chat.

## Run locally (Windows)

1. Install Node.js 20 or newer.
2. Open PowerShell in this folder.
3. Run `npm.cmd install`.
4. Run `npm.cmd start`.
5. Open `http://localhost:3000`.

Keep the terminal open while using the app.

## Voice behavior

- Incoming friends' audio is set to 50% while a supported video is playing.
- It returns to 100% when paused, ended, or no movie is playing.
- Browser-native echo cancellation, noise suppression, and automatic gain control are requested for microphone capture. Quality depends on the browser, operating system, and microphone.

## Deployment

Read `CLOUDFLARE_DEPLOYMENT.md` before publishing. The current backend is Express + Socket.IO and needs a Node.js host that supports WebSockets. Cloudflare Pages can host the frontend, but Pages alone does not run this backend.

## Security

This repository is intended to be public. Do not add secrets, API keys, TURN credentials, `.env` files, or private user data.
