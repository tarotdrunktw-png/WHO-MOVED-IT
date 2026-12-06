import { describe, expect, it } from 'vitest';
import { GAME, maxManipulators } from '../../packages/shared-protocol/src/constants';
describe('confirmed constraints', () => {
  it('requires 1.5 seconds and a fixed arrow', () => { expect(GAME.dwellMs).toBe(1500); expect(GAME.arrowRotationDegrees).toBe(0); });
  it('allows only confirmed control cells', () => { expect(GAME.answerControls).toEqual(['重述','續言','止語']); });
  it('limits manipulator counts', () => { expect([4,5,6].map(maxManipulators)).toEqual([1,1,2]); expect(() => maxManipulators(7)).toThrow(); });
  it('preserves name and discussion limits', () => { expect(GAME.nameMaxGraphemes).toBe(16); expect(GAME.discussionMs).toBe(360000); });
});
