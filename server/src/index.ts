
import express from 'express';
import http from 'http';
import cors from 'cors';
import { Server } from 'socket.io';

const app = express();

app.use(cors());
app.use(express.json());

const httpServer = http.createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: 'http://localhost:5173',
    methods: ['GET', 'POST'],
  },
});

// Data interfaces

interface ChatMessage {
  id: string;
  sender: string;
  role: 'TEACHER' | 'STUDENT';
  text: string;
  timestamp: string;
}

interface DoubtItem {
  id: string;
  author: string;
  question: string;
  upvotes: number;
  resolved: boolean;
  pinnedAnswer?: string;
}

// Health check API

app.get('/', (_req, res) => {
  res.json({ message: 'LeedfinLive backend is running!' });
});

// Socket.io connection

io.on('connection', (socket) => {
  console.log(`[Socket.io] Client connected: ${socket.id}`);

  // Join classroom
  socket.on('join-room', ({ roomId, userName, role }) => {
    socket.join(roomId);

    io.to(roomId).emit('room:user-joined', {
      socketId: socket.id,
      userName,
      role,
    });

    console.log(`${userName} joined room ${roomId}`);
  });

  // Live class status
  socket.on('class:status', ({ roomId, isLive }) => {
    io.to(roomId).emit('class:status', { isLive });
  });

  // Chat messages
  socket.on(
    'chat:message',
    ({ roomId, message }: {
      roomId: string;
      message: ChatMessage;
    }) => {
      io.to(roomId).emit('chat:message', message);
    }
  );

  // Create doubt
  socket.on(
    'doubt:created',
    ({ roomId, doubt }: {
      roomId: string;
      doubt: DoubtItem;
    }) => {
      io.to(roomId).emit('doubt:created', doubt);
    }
  );

  // Upvote doubt
  socket.on(
    'doubt:upvote',
    ({ roomId, doubtId }: {
      roomId: string;
      doubtId: string;
    }) => {
      io.to(roomId).emit('doubt:upvote', { doubtId });
    }
  );

  // Resolve doubt
  socket.on(
    'doubt:resolved',
    ({ roomId, doubtId, pinnedAnswer }: {
      roomId: string;
      doubtId: string;
      pinnedAnswer?: string;
    }) => {
      io.to(roomId).emit('doubt:resolved', {
        doubtId,
        pinnedAnswer,
      });
    }
  );

  // Student raises hand
  socket.on('hand:raise', ({ roomId, userName }) => {
    io.to(roomId).emit('hand:raised', {
      userId: socket.id,
      userName,
    });
  });

  // Student lowers hand
  socket.on('hand:lower', ({ roomId }) => {
    io.to(roomId).emit('hand:lowered', {
      userId: socket.id,
    });
  });

  // Disconnect
  socket.on('disconnect', () => {
    console.log(`[Socket.io] Client disconnected: ${socket.id}`);
  });
});

// Start backend server

const PORT = 4000;

httpServer.listen(PORT, () => {
  console.log(`LeedfinLive backend running on http://localhost:${PORT}`);
});
