import { describe, expect, it } from 'vitest';
import { scrollOverflowState } from './scrollOverflow';

describe('scrollOverflowState', () => {
  it('reports more content below when the list is taller than the viewport', () => {
    expect(scrollOverflowState(0, 400, 900)).toEqual({
      canScrollUp: false,
      canScrollDown: true,
    });
  });

  it('reports more content above after the list has been scrolled', () => {
    expect(scrollOverflowState(120, 400, 900)).toEqual({
      canScrollUp: true,
      canScrollDown: true,
    });
  });

  it('hides both hints when the list fits or has reached the end', () => {
    expect(scrollOverflowState(0, 400, 400)).toEqual({
      canScrollUp: false,
      canScrollDown: false,
    });
    expect(scrollOverflowState(500, 400, 900)).toEqual({
      canScrollUp: true,
      canScrollDown: false,
    });
  });
});
