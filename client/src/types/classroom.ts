
export type UserRole = 'TEACHER' | 'STUDENT';

export interface ChatMessage {
  id: string;
  sender: string;
  role: UserRole;
  text: string;
  timestamp: string;
}

export interface DoubtItem {
  id: string;
  author: string;
  question: string;
  upvotes: number;
  resolved: boolean;
  pinnedAnswer?: string;
}

export interface RaisedHand {
  userId: string;
  userName: string;
}
