import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { newDocument } from '../lib/document';
import { usePlayback } from './usePlayback';

const {variables, duration} = newDocument();

function render(autoplay: boolean, loading: boolean) {
  return renderHook(({loading}) => usePlayback(duration, variables, {autoplay, loading, onLoop: vi.fn(), onRewind: vi.fn()}),
    {initialProps: {loading}});
}

// Runs a second of animation frames.
function playASecond() {
  act(() => {
    vi.advanceTimersByTime(1000);
  });
}

describe("usePlayback", () => {
  beforeEach(() => vi.useFakeTimers({toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"]}));
  afterEach(() => vi.useRealTimers());

  it("plays as the page opens, with autoplay", () => {
    const {result} = render(true, false);
    expect(result.current.isPlaying).toBe(true);
    playASecond();
    expect(result.current.playhead.time).toBeGreaterThan(0.5);
  });

  it("stays paused at the start without autoplay", () => {
    const {result} = render(false, false);
    expect(result.current.isPlaying).toBe(false);
    playASecond();
    expect(result.current.playhead.time).toBe(0);
  });

  it("holds the playhead at the start until the animation has opened", () => {
    const {result, rerender} = render(true, true);
    playASecond();
    expect(result.current.isPlaying).toBe(true);
    expect(result.current.playhead.time).toBe(0);
    rerender({loading: false});
    playASecond();
    expect(result.current.playhead.time).toBeGreaterThan(0.5);
  });
});
