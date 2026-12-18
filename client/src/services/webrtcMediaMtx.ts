
const MEDIAMTX_URL =
  import.meta.env.VITE_MEDIAMTX_URL || 'http://localhost:8889';

function isRTCIceServer(value: unknown): value is RTCIceServer {
  if (typeof value !== 'object' || value === null || !('urls' in value)) {
    return false;
  }

  const { urls } = value;
  const validUrls =
    (typeof urls === 'string' && urls.length > 0) ||
    (Array.isArray(urls) &&
      urls.length > 0 &&
      urls.every((url) => typeof url === 'string' && url.length > 0));
  const validUsername =
    !('username' in value) || typeof value.username === 'string';
  const validCredential =
    !('credential' in value) || typeof value.credential === 'string';

  return validUrls && validUsername && validCredential;
}

function isRTCIceServerArray(value: unknown): value is RTCIceServer[] {
  return Array.isArray(value) && value.every(isRTCIceServer);
}

function getIceServers(): RTCIceServer[] {
  const configuration = import.meta.env.VITE_WEBRTC_ICE_SERVERS;
  if (!configuration) return [];

  const parsed: unknown = JSON.parse(configuration);
  if (!isRTCIceServerArray(parsed)) {
    throw new Error(
      'VITE_WEBRTC_ICE_SERVERS must be a JSON array of ICE server objects.'
    );
  }

  return parsed;
}

const ICE_SERVERS = getIceServers();

async function waitForIceGathering(
  peer: RTCPeerConnection
): Promise<void> {
  if (peer.iceGatheringState === 'complete') return;

  await new Promise<void>((resolve) => {
    const checkState = () => {
      if (peer.iceGatheringState === 'complete') {
        peer.removeEventListener(
          'icegatheringstatechange',
          checkState
        );
        resolve();
      }
    };

    peer.addEventListener(
      'icegatheringstatechange',
      checkState
    );
  });
}

async function connectToMediaMTX(
  peer: RTCPeerConnection,
  endpoint: string
): Promise<void> {
  const offer = await peer.createOffer();
  await peer.setLocalDescription(offer);

  await waitForIceGathering(peer);

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/sdp',
    },
    body: peer.localDescription?.sdp,
  });

  if (!response.ok) {
    throw new Error(
      `MediaMTX connection failed: ${response.status} ${response.statusText}`
    );
  }

  const answer = await response.text();

  await peer.setRemoteDescription({
    type: 'answer',
    sdp: answer,
  });
}

// Teacher: Publish camera and microphone
export async function publishStream(
  stream: MediaStream,
  roomId: string
): Promise<RTCPeerConnection> {
  const peer = new RTCPeerConnection({ iceServers: ICE_SERVERS });

  stream.getTracks().forEach((track) => {
    peer.addTrack(track, stream);
  });

  try {
    await connectToMediaMTX(
      peer,
      `${MEDIAMTX_URL}/${encodeURIComponent(roomId)}/whip`
    );

    return peer;
  } catch (error) {
    peer.close();
    throw error;
  }
}

// Student: Receive teacher's live stream
export async function receiveStream(
  roomId: string,
  onStream: (stream: MediaStream) => void
): Promise<RTCPeerConnection> {
  const peer = new RTCPeerConnection({ iceServers: ICE_SERVERS });

  peer.addTransceiver('video', { direction: 'recvonly' });
  peer.addTransceiver('audio', { direction: 'recvonly' });

  peer.ontrack = (event) => {
    const stream = event.streams[0];

    if (stream) {
      onStream(stream);
    }
  };

  try {
    await connectToMediaMTX(
      peer,
      `${MEDIAMTX_URL}/${encodeURIComponent(roomId)}/whep`
    );

    return peer;
  } catch (error) {
    peer.close();
    throw error;
  }
}
