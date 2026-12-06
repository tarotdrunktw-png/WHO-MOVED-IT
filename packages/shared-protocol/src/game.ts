export type Phase = 'LOBBY' | 'QUESTION' | 'ANSWER' | 'DISCUSSION' | 'VOTE' | 'FINAL_JUDGEMENT' | 'RESULT';
export type Faction = 'SEEKER' | 'MANIPULATOR';
export type Fate = 'ACTIVE' | 'BANISHED' | 'SACRIFICED';
export type Outcome = 'SEEKERS_WIN' | 'MANIPULATORS_WIN' | 'ALL_LOSE' | 'SPIRIT_WIN' | 'EXTINCTION' | 'ABORTED';
export interface PlayerPublic { id: string; name: string; status: 'ACTIVE' | 'MISSING'; }
export interface PrivatePlayer { id: string; faction: Faction; fate: Fate; }
export interface QuestionRecord { playerId: string; question: string; answer: string[]; }
export interface PublicGame { phase: Phase; round: number; players: PlayerPublic[]; questionerId: string | null; history: QuestionRecord[]; currentQuestion: string | null; answer: string[]; readyIds: string[]; discussionDeadline: number | null; outcome: Outcome | null; ritual?: { attempted:boolean; failed:boolean; atmosphere: 'quiet' | 'uneasy' | 'ominous' }; }
// Explicit test/room configuration, not finalized balance values.
export interface MatchRules { manipulatorWeights: readonly number[]; sacrificeProbability: number; maxRounds: number; mode: 'UNKNOWN' | 'CLASSIC'; }
export interface FinalVerdict { activeManipulatorIds: readonly string[]; }
