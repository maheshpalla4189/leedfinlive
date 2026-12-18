# Deploying MediaMTX on Fly.io

Fly Proxy terminates HTTPS for WHIP/WHEP signaling. MediaMTX receives WebRTC media directly over UDP on port 8189.

Use the repository-root `fly.toml` for Fly app deployment. `mediamtx/mediamtx.yml` is MediaMTX's YAML runtime configuration and must not be passed to Fly's `--config` option.

## Requirements

- A Fly.io account with billing enabled. Fly requires a paid dedicated IPv4 address for public UDP; public shared IPv4 and IPv6 do not carry UDP.
- Keep the app to one Machine. Fly does not load-balance UDP per flow.
- Configure the client with a STUN server so browsers behind NAT can provide reachable ICE candidates. Some restrictive networks may also require a TURN service.

## Deploy

Run these commands from the repository root in PowerShell:

1. Install `flyctl`, sign in with `fly auth login`, and make sure `app` in `fly.toml` is a globally unique name.
2. Create the Fly app from the existing configuration:

   ```powershell
   fly launch --no-deploy --copy-config --config fly.toml
   ```

3. Allocate the dedicated IPv4 required for UDP. This is a billed address:

   ```powershell
   fly ips allocate-v4 --app leedfinlive-mediamtx
   fly ips list --app leedfinlive-mediamtx
   ```

4. Set the IPv4 from the output as MediaMTX's advertised ICE host:

   ```powershell
   fly secrets set MTX_WEBRTCADDITIONALHOSTS=YOUR_DEDICATED_IPV4 --app leedfinlive-mediamtx
   ```

5. Deploy one Machine:

   ```powershell
   fly deploy --ha=false --app leedfinlive-mediamtx
   ```

6. Check startup:

   ```powershell
   fly status --app leedfinlive-mediamtx
   fly logs --app leedfinlive-mediamtx
   ```

The app's HTTPS signaling URL is `https://leedfinlive-mediamtx.fly.dev`. If you chose a different app name, use that name instead.

## Frontend

On the frontend's hosting service, set `VITE_MEDIAMTX_URL` to the HTTPS app URL and `VITE_WEBRTC_ICE_SERVERS` to a JSON ICE-server array, for example:

```text
VITE_MEDIAMTX_URL=https://leedfinlive-mediamtx.fly.dev
VITE_WEBRTC_ICE_SERVERS='[{"urls":"stun:stun.l.google.com:19302"}]'
```

Rebuild/redeploy the frontend after changing these Vite variables. TURN can be added to the ICE-server array for networks that block direct UDP; TURN credentials in `VITE_` variables are visible to users, so avoid long-lived secrets.

The current app does not authenticate WHIP publishing or WHEP reading. Anyone who can reach the endpoint can attempt to publish or read streams; add application-level authorization before using it for sensitive or paid sessions.
