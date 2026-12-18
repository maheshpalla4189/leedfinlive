
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type {
  ChatMessage,
  DoubtItem,
  RaisedHand,
  UserRole,
} from '../types/classroom';

interface ClassroomState {
  role: UserRole;
  roomId: string;
  userName: string;
  isLive: boolean;
  messages: ChatMessage[];
  doubts: DoubtItem[];
  raisedHands: RaisedHand[];
}

const initialState: ClassroomState = {
  role: 'TEACHER',
  roomId: 'cs-401-webrtc',
  userName: 'Mahesh Palla',
  isLive: false,
  messages: [],
  doubts: [],
  raisedHands: [],
};

const classroomSlice = createSlice({
  name: 'classroom',
  initialState,
  reducers: {
    setRole(state, action: PayloadAction<UserRole>) {
      state.role = action.payload;
      state.userName =
        action.payload === 'TEACHER'
          ? 'Mahesh Palla'
          : 'Student1';
    },

    setRoomId(state, action: PayloadAction<string>) {
      state.roomId = action.payload;
    },

    setLiveStatus(state, action: PayloadAction<boolean>) {
      state.isLive = action.payload;
    },

    addChatMessage(state, action: PayloadAction<ChatMessage>) {
      state.messages.push(action.payload);
    },

    addDoubt(state, action: PayloadAction<DoubtItem>) {
      state.doubts.unshift(action.payload);
    },

    upvoteDoubt(state, action: PayloadAction<string>) {
      const target = state.doubts.find(
        (doubt) => doubt.id === action.payload
      );
      if (target) target.upvotes += 1;
    },

    resolveDoubt(
      state,
      action: PayloadAction<{
        doubtId: string;
        pinnedAnswer?: string;
      }>
    ) {
      const target = state.doubts.find(
        (doubt) => doubt.id === action.payload.doubtId
      );

      if (target) {
        target.resolved = true;
        if (action.payload.pinnedAnswer) {
          target.pinnedAnswer = action.payload.pinnedAnswer;
        }
      }
    },

    updateRaisedHand(
      state,
      action: PayloadAction<{
        userId: string;
        userName: string;
        raised: boolean;
      }>
    ) {
      state.raisedHands = state.raisedHands.filter(
        (hand) => hand.userId !== action.payload.userId
      );

      if (action.payload.raised) {
        state.raisedHands.push({
          userId: action.payload.userId,
          userName: action.payload.userName,
        });
      }
    },
  },
});

export const {
  setRole,
  setRoomId,
  setLiveStatus,
  addChatMessage,
  addDoubt,
  upvoteDoubt,
  resolveDoubt,
  updateRaisedHand,
} = classroomSlice.actions;

export default classroomSlice.reducer;
