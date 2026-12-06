// Confirmed constraints only; no unresolved balancing parameters here.
export const GAME = Object.freeze({ minPlayers: 4, maxPlayers: 6, nameMaxGraphemes: 16, dwellMs: 1500, discussionMs: 360000, arrowRotationDegrees: 0, answerControls: Object.freeze(['重述', '續言', '止語'] as const) });
export function maxManipulators(players: number): number {
  if (!Number.isInteger(players) || players < GAME.minPlayers || players > GAME.maxPlayers) throw new RangeError('Unsupported player count');
  return players === 6 ? 2 : 1;
}
