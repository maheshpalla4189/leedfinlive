# Legacy: Deploying MediaMTX on Render

This guide is retained for the previous Render setup. For the Fly.io deployment, use [FLY.md](./FLY.md).

Render's public web services expose HTTP, not MediaMTX's UDP ICE listener. This setup serves WHIP/WHEP signaling over Render's HTTPS endpoint and relays media through an external TURN service.

## Deploy

1. Push this repository to GitHub and create a Render Blueprint from `render.yaml`.
2. Provide the TURN server URL, username, and password when Render prompts for the `MTX_WEBRTCICESERVERS2_0_*` values. Use a TURN provider that supports a TCP/TLS endpoint reachable from Render and viewers.
3. Choose a paid, always-on Render instance for live sessions. Free web services can spin down when idle.
4. In the frontend's Render service, set `VITE_MEDIAMTX_URL` to `https://<mediamtx-service>.onrender.com`.
5. Also set `VITE_WEBRTC_ICE_SERVERS` to a JSON array containing the same TURN endpoint and credentials, then redeploy the frontend. The `VITE_` value is included in browser code; use short-lived TURN credentials and do not use a long-lived provider secret there.

Example frontend value (replace with temporary credentials from your TURN provider):

```text
[{"urls":"turns:turn.example.com:443?transport=tcp","username":"temporary-user","credential":"temporary-password"}]
```

The MediaMTX endpoint is public. The current app does not authenticate WHIP publishing or WHEP reading, so anyone who can reach the endpoint can attempt to publish or read streams. Add application-level authorization before using this for sensitive or paid sessions.
