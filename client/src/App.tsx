import {
  publishStream,
  receiveStream,
} from './services/webrtcMediaMtx';
import { useEffect, useRef, useState } from 'react';
import { socket } from './services/socket';
import {
  Video,
  VideoOff,
  MessageCircle,
  Users,
  Hand,
  Send,
  CircleHelp,
  ThumbsUp,
  CheckCircle,
  GraduationCap,
  Radio,
} from 'lucide-react';

import {
  useAppDispatch,
  useAppSelector,
} from './store/store';

import {
  setRole,
  setLiveStatus,
  addChatMessage,
  addDoubt,
  upvoteDoubt,
  resolveDoubt,
  updateRaisedHand,
} from './store/classroomSlice';

import type { ChatMessage, DoubtItem } from './types/classroom';

function App() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
const receivePeerRef = useRef<RTCPeerConnection | null>(null);
const [localStream, setLocalStream] = useState<MediaStream | null>(null);
const [mediaError, setMediaError] = useState('');
const [isScreenSharing, setIsScreenSharing] = useState(false);
const screenStreamRef = useRef<MediaStream | null>(null);
const publishPeerRef = useRef<RTCPeerConnection | null>(null);

const startCamera = async () => {
  try {
    setMediaError('');

    const stream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: true,
    });

    if (videoRef.current) {
      videoRef.current.srcObject = stream;
    }

    // Publish teacher's camera and microphone to MediaMTX
    console.log('Starting MediaMTX publishing...');
console.log('Room ID:', roomId);

const peer = await publishStream(stream, roomId);

console.log('MediaMTX publishing successful!');

publishPeerRef.current = peer;
setLocalStream(stream);

  } catch (error) {
    console.error('Camera publishing failed:', error);

    setMediaError(
      error instanceof Error
        ? error.message
        : 'Unable to start camera.'
    );
  }
};

const stopCamera = () => {
  // Close MediaMTX publishing connection
  publishPeerRef.current?.close();
  publishPeerRef.current = null;

  // Stop screen sharing
  screenStreamRef.current?.getTracks().forEach((track) => {
    track.stop();
  });

  screenStreamRef.current = null;
  setIsScreenSharing(false);

  // Stop camera and microphone
  localStream?.getTracks().forEach((track) => {
    track.stop();
  });

  // Clear video preview
  if (videoRef.current) {
    videoRef.current.srcObject = null;
  }

  setLocalStream(null);
};


  const dispatch = useAppDispatch();

  const {
    role,
    roomId,
    userName,
    isLive,
    messages,
    doubts,
    raisedHands,
  } = useAppSelector((state) => state.classroom);

  const [message, setMessage] = useState('');
  const [question, setQuestion] = useState('');
  const stopScreenShare = async () => {
  try {
    const cameraTrack = localStream?.getVideoTracks()[0];

    if (cameraTrack && publishPeerRef.current) {
      const videoSender = publishPeerRef.current
        .getSenders()
        .find((sender) => sender.track?.kind === 'video');

      if (videoSender) {
        await videoSender.replaceTrack(cameraTrack);
      }
    }

    screenStreamRef.current?.getTracks().forEach((track) => {
      track.stop();
    });

    screenStreamRef.current = null;
    if (videoRef.current && localStream) {
  videoRef.current.srcObject = localStream;
}
    setIsScreenSharing(false);

  } catch (error) {
    console.error('Error stopping screen share:', error);
    setMediaError('Unable to stop screen sharing.');
  }
};
const startScreenShare = async () => {
  try {
    if (!publishPeerRef.current || !localStream) {
      setMediaError('Please start your camera before sharing your screen.');
      return;
    }

    setMediaError('');

    // Ask the teacher to select a screen or window
    const screenStream = await navigator.mediaDevices.getDisplayMedia({
      video: true,
      audio: false,
    });

    const screenTrack = screenStream.getVideoTracks()[0];

    // Find the existing video sender
    const videoSender = publishPeerRef.current
      .getSenders()
      .find((sender) => sender.track?.kind === 'video');

    if (!videoSender) {
      throw new Error('Video connection not found.');
    }

    // Replace camera video with screen video
    await videoSender.replaceTrack(screenTrack);

    screenStreamRef.current = screenStream;
    if (videoRef.current) {
  videoRef.current.srcObject = screenStream;
}
    setIsScreenSharing(true);

    // Handle browser's built-in Stop Sharing button
    screenTrack.onended = () => {
      stopScreenShare();
    };

  } catch (error) {
    console.error('Screen sharing failed:', error);

    setMediaError(
      error instanceof Error
        ? error.message
        : 'Unable to share screen.'
    );
  }
};
  const isTeacher = role === 'TEACHER';
  const startReceiving = async () => {
  if (receivePeerRef.current) return;

  try {
    setMediaError('');

    console.log('Waiting to receive teacher stream...');

    const peer = await receiveStream(roomId, (stream) => {
      console.log('Teacher stream received!');

      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = stream;

        remoteVideoRef.current.play().catch((error) => {
          console.error('Video playback failed:', error);
        });
      }
    });

    receivePeerRef.current = peer;

    console.log('Student connected to MediaMTX successfully!');
  } catch (error) {
    console.error('Unable to receive teacher stream:', error);
  }
};


useEffect(() => {
  if (isTeacher || !isLive) return;

  let cancelled = false;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;

  const connect = async () => {
    if (cancelled || receivePeerRef.current) return;

    try {
      setMediaError('');
      console.log('Trying to receive teacher stream...');

      const peer = await receiveStream(roomId, (stream) => {
        if (!cancelled && remoteVideoRef.current) {
          console.log('Teacher stream received!');

          remoteVideoRef.current.srcObject = stream;

          remoteVideoRef.current.play().catch((error) => {
            console.error('Video playback failed:', error);
          });
        }
      });

      if (cancelled) {
        peer.close();
        return;
      }

      receivePeerRef.current = peer;
      console.log('Student connected to MediaMTX successfully!');
    } catch (error) {
      if (cancelled) return;

      console.warn('Teacher stream not available. Retrying in 3 seconds...', error);

      retryTimer = setTimeout(connect, 3000);
    }
  };

  void connect();

  return () => {
    cancelled = true;

    if (retryTimer) {
      clearTimeout(retryTimer);
    }

    receivePeerRef.current?.close();
    receivePeerRef.current = null;

    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }
  };
}, [isTeacher, isLive, roomId]);
  useEffect(() => {
  if (!socket.connected) {
    socket.connect();
  }

  const joinRoom = () => {
    socket.emit('join-room', {
      roomId,
      userName,
      role,
    });
  };

  socket.on('connect', joinRoom);

  if (socket.connected) {
    joinRoom();
  }

  return () => {
    socket.off('connect', joinRoom);
  };
}, [dispatch, roomId, userName, role]);

  useEffect(() => {
  const handleChatMessage = (message: ChatMessage) => {
    dispatch(addChatMessage(message));
  };

  const handleDoubtAdded = (doubt: DoubtItem) => {
    dispatch(addDoubt(doubt));
  };

  const handleHandRaised = ({
    userId,
    userName,
  }: {
    userId: string;
    userName: string;
  }) => {
    dispatch(
      updateRaisedHand({
        userId,
        userName,
        raised: true,
      })
    );
  };

  const handleHandLowered = ({
    userId,
  }: {
    userId: string;
  }) => {
    dispatch(
      updateRaisedHand({
        userId,
        userName: '',
        raised: false,
      })
    );
  };

  socket.on('chat:message', handleChatMessage);
  socket.on('doubt:created', handleDoubtAdded);
  socket.on('hand:raised', handleHandRaised);
  socket.on('hand:lowered', handleHandLowered);
  const handleClassStatus = ({ isLive }: { isLive: boolean }) => {
  dispatch(setLiveStatus(isLive));
};

socket.on('class:status', handleClassStatus);

  return () => {
    socket.off('chat:message', handleChatMessage);
    socket.off('doubt:created', handleDoubtAdded);
    socket.off('hand:raised', handleHandRaised);
    socket.off('hand:lowered', handleHandLowered);
    socket.off('class:status', handleClassStatus);
  };
}, [dispatch]);

  const handleSendMessage = (e: React.FormEvent) => {
  e.preventDefault();

  if (!message.trim()) return;

  if (!socket.connected) {
    alert('Server connection not available. Please try again.');
    return;
  }

  const newMessage: ChatMessage = {
    id: crypto.randomUUID(),
    sender: userName,
    role,
    text: message.trim(),
    timestamp: new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    }),
  };

  socket.emit('chat:message', {
    roomId,
    message: newMessage,
  });

  setMessage('');
};

  
const handleAskDoubt = (e: React.FormEvent) => {
  e.preventDefault();

  if (!question.trim()) return;

  if (!socket.connected) {
    alert('Server connection not available. Please try again.');
    return;
  }

  const newDoubt: DoubtItem = {
    id: crypto.randomUUID(),
    author: userName,
    question: question.trim(),
    upvotes: 0,
    resolved: false,
  };

  socket.emit('doubt:created', {
    roomId,
    doubt: newDoubt,
  });

  setQuestion('');
};


  const handleRaiseHand = () => {
  if (!socket.connected) {
    alert('Server connection not available. Please try again.');
    return;
  }

  const isRaised = raisedHands.some(
    (hand) => hand.userId === socket.id
  );

  if (isRaised) {
    socket.emit('hand:lower', { roomId });
  } else {
    socket.emit('hand:raise', { roomId, userName });
  }
};

  return (
    <div className="min-h-screen bg-slate-950 text-white">

      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-600 p-2">
            <GraduationCap size={25} />
          </div>

          <div>
            <h1 className="text-xl font-bold">
              Leedfin<span className="text-blue-400">Live</span>
            </h1>
            <p className="text-xs text-slate-400">
              Interactive Learning Platform
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-sm text-slate-400">Role:</span>

          <select
            value={role}
            onChange={(e) =>
              dispatch(setRole(e.target.value as 'TEACHER' | 'STUDENT'))
            }
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm outline-none"
          >
            <option value="TEACHER">Teacher</option>
            <option value="STUDENT">Student</option>
          </select>

          <div className="hidden rounded-lg bg-slate-900 px-3 py-2 text-sm sm:block">
            {userName}
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="mx-auto max-w-[1600px] p-5">

        {/* Class information */}
        <section className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold">
              Live Classroom
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Room ID: {roomId}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {isLive ? (
              <span className="flex items-center gap-2 rounded-full bg-red-500/15 px-4 py-2 text-sm text-red-400">
                <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                LIVE
              </span>
            ) : (
              <span className="rounded-full bg-slate-800 px-4 py-2 text-sm text-slate-400">
                Not Live
              </span>
            )}

            {isTeacher && (
              <button
                onClick={() => {
  const nextStatus = !isLive;

  dispatch(setLiveStatus(nextStatus));

  socket.emit('class:status', {
    roomId,
    isLive: nextStatus,
  });
}}
                className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold ${
                  isLive
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-blue-600 hover:bg-blue-700'
                }`}
              >
                {isLive ? <VideoOff size={18} /> : <Video size={18} />}
                {isLive ? 'End Class' : 'Start Class'}
              </button>
            )}
          </div>
        </section>

        {/* Dashboard grid */}
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">

          {/* Video section */}
          <section className="space-y-5 xl:col-span-2">

            
<div className="relative flex aspect-video min-h-[300px] items-center justify-center overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">

  {/* Live camera video */}
  {isTeacher ? (
  <video
    ref={videoRef}
    autoPlay
    muted
    playsInline
    className="w-full h-full object-cover"
  />
) : (
  <video
    ref={remoteVideoRef}
    autoPlay
    playsInline
    className="w-full h-full object-cover"
  />
)}

  {/* Camera disabled message */}
  {isTeacher && !localStream && (
  <div className="p-5 text-center">
      <VideoOff
        size={48}
        className="mx-auto mb-4 text-slate-600"
      />

      <h3 className="text-lg font-semibold">
        Camera is turned off
      </h3>

      <p className="mt-2 text-sm text-slate-500">
        Enable your camera and microphone to start.
      </p>
    </div>
  )}

  {/* User name */}
  <div className="absolute bottom-4 left-4 rounded-lg bg-black/70 px-3 py-2 text-sm">
    {userName}
  </div>

{/* Camera controls */}

{isTeacher && (
  <div className="absolute bottom-4 right-4 flex gap-2">

    {!localStream ? (
      <button
        onClick={startCamera}
        className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold"
      >
        Enable Camera & Mic
      </button>
    ) : (
      <button
        onClick={stopCamera}
        className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold"
      >
        Turn Off Camera & Mic
      </button>
    )}

    <button
      onClick={isScreenSharing ? stopScreenShare : startScreenShare}
      disabled={!localStream}
      className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
    >
      {isScreenSharing ? 'Stop Sharing' : 'Share Screen'}
    </button>

  </div>
)}


  {/* Error message */}
  {mediaError && (
    <p className="absolute left-4 top-4 max-w-[80%] rounded-lg bg-red-900 p-3 text-sm text-white">
      {mediaError}
    </p>
  )}
</div>


            {/* Participants and raised hands */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

              <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
                <div className="mb-3 flex items-center gap-2 text-slate-300">
                  <Users size={20} />
                  <h3 className="font-semibold">Participants</h3>
                </div>
                <p className="text-3xl font-bold">1</p>
                <p className="mt-1 text-xs text-slate-500">
                  Current local prototype user
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
                <div className="mb-3 flex items-center gap-2 text-slate-300">
                  <Hand size={20} />
                  <h3 className="font-semibold">Raised Hands</h3>
                </div>
                <p className="text-3xl font-bold">
                  {raisedHands.length}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Students requesting attention
                </p>
              </div>
            </div>

            {/* Raise hand */}
            {!isTeacher && (
              <button
                onClick={handleRaiseHand}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3 font-semibold text-slate-950 hover:bg-amber-400"
              >
                <Hand size={20} />
                {raisedHands.some(
                  (hand) => hand.userId === userName
                )
                  ? 'Lower Hand'
                  : 'Raise Hand'}
              </button>
            )}

            {/* Raised hands list */}
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
              <h3 className="mb-3 font-semibold">Raised Hand Requests</h3>

              {raisedHands.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No raised hands yet.
                </p>
              ) : (
                raisedHands.map((hand) => (
                  <div
                    key={hand.userId}
                    className="mb-2 flex items-center justify-between rounded-lg bg-slate-800 p-3"
                  >
                    <span>{hand.userName}</span>
                    {isTeacher && (
                      <button
                        onClick={() =>
                          dispatch(
                            updateRaisedHand({
                              userId: hand.userId,
                              userName: hand.userName,
                              raised: false,
                            })
                          )
                        }
                        className="text-sm text-amber-400 hover:text-amber-300"
                      >
                        Lower hand
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Right side panels */}
          <aside className="space-y-5">

            {/* Chat */}
            <section className="flex h-[430px] flex-col rounded-xl border border-slate-800 bg-slate-900">
              <div className="flex items-center gap-2 border-b border-slate-800 p-4">
                <MessageCircle size={20} className="text-blue-400" />
                <h3 className="font-semibold">Live Chat</h3>
                <span className="ml-auto text-xs text-slate-500">
                  {messages.length} messages
                </span>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                {messages.length === 0 ? (
                  <p className="mt-10 text-center text-sm text-slate-500">
                    No messages yet. Start the conversation!
                  </p>
                ) : (
                  messages.map((msg) => (
                    <div key={msg.id} className="rounded-lg bg-slate-800 p-3">
                      <div className="mb-1 flex justify-between gap-2">
                        <span className="text-sm font-semibold text-blue-300">
                          {msg.sender}
                        </span>
                        <span className="text-xs text-slate-500">
                          {msg.timestamp}
                        </span>
                      </div>
                      <p className="break-words text-sm text-slate-300">
                        {msg.text}
                      </p>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={handleSendMessage}
                className="flex gap-2 border-t border-slate-800 p-3"
              >
                <input
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Type a message..."
                  className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm outline-none focus:border-blue-500"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 p-3 hover:bg-blue-700"
                >
                  <Send size={18} />
                </button>
              </form>
            </section>

            {/* Doubts */}
            <section className="rounded-xl border border-slate-800 bg-slate-900">
              <div className="flex items-center gap-2 border-b border-slate-800 p-4">
                <CircleHelp size={20} className="text-amber-400" />
                <h3 className="font-semibold">Student Doubts</h3>
              </div>

              {!isTeacher && (
                <form
                  onSubmit={handleAskDoubt}
                  className="space-y-2 border-b border-slate-800 p-4"
                >
                  <textarea
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="Ask your question..."
                    rows={3}
                    className="w-full resize-none rounded-lg border border-slate-700 bg-slate-800 p-3 text-sm outline-none focus:border-blue-500"
                  />
                  <button
                    type="submit"
                    className="w-full rounded-lg bg-blue-600 py-2 text-sm font-semibold hover:bg-blue-700"
                  >
                    Submit Doubt
                  </button>
                </form>
              )}

              <div className="max-h-[400px] space-y-3 overflow-y-auto p-4">
                {doubts.length === 0 ? (
                  <p className="py-5 text-center text-sm text-slate-500">
                    No doubts submitted yet.
                  </p>
                ) : (
                  doubts.map((doubt) => (
                    <div
                      key={doubt.id}
                      className="rounded-lg bg-slate-800 p-3"
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-blue-300">
                          {doubt.author}
                        </span>
                        {doubt.resolved && (
                          <span className="flex items-center gap-1 text-xs text-green-400">
                            <CheckCircle size={14} />
                            Resolved
                          </span>
                        )}
                      </div>

                      <p className="text-sm text-slate-200">
                        {doubt.question}
                      </p>

                      {doubt.pinnedAnswer && (
                        <p className="mt-2 rounded bg-slate-900 p-2 text-xs text-green-300">
                          Answer: {doubt.pinnedAnswer}
                        </p>
                      )}

                      <div className="mt-3 flex items-center justify-between">
                        <button
                          onClick={() => dispatch(upvoteDoubt(doubt.id))}
                          className="flex items-center gap-1 text-xs text-slate-400 hover:text-blue-400"
                        >
                          <ThumbsUp size={15} />
                          {doubt.upvotes}
                        </button>

                        {isTeacher && !doubt.resolved && (
                          <button
                            onClick={() =>
                              dispatch(resolveDoubt({
                                doubtId: doubt.id,
                                pinnedAnswer: 'Marked as resolved by teacher.',
                              }))
                            }
                            className="text-xs text-green-400 hover:text-green-300"
                          >
                            Mark Resolved
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
}

export default App;
