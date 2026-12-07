import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { newDocument } from '../lib/document';
import { usePlayback } from './usePlayback';

const {variables, duration} = newDocument();

interface Props {
  waiting: boolean;
  failed: boolean;
}

function render(autoplay: boolean, initialProps: Props = {waiting: false, failed: false}) {
  return renderHook(({waiting, failed}: Props) =>
    usePlayback(duration, variables, {autoplay, waiting, failed, onLoop: vi.fn(), onRewind: vi.fn()}),
  {initialProps});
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
    const {result} = render(true);
    expect(result.current.isPlaying).toBe(true);
    playASecond();
    expect(result.current.playhead.time).toBeGreaterThan(0.5);
  });

  it("stays paused at the start without autoplay", () => {
    const {result} = render(false);
    expect(result.current.isPlaying).toBe(false);
    playASecond();
    expect(result.current.playhead.time).toBe(0);
  });

  it("holds the playhead at the start while waiting, then plays from there", () => {
    const {result, rerender} = render(true, {waiting: true, failed: false});
    playASecond();
    expect(result.current.isPlaying).toBe(true);
    expect(result.current.playhead.time).toBe(0);
    rerender({waiting: false, failed: false});
    playASecond();
    expect(result.current.playhead.time).toBeGreaterThan(0.5);
  });

  it("stops at the start when the animation couldn't be opened", () => {
    const {result, rerender} = render(true, {waiting: true, failed: false});
    rerender({waiting: false, failed: true});
    expect(result.current.isPlaying).toBe(false);
    playASecond();
    expect(result.current.playhead.time).toBe(0);
  });

  it("plays again when pressed after a failed open", () => {
    const {result} = render(true, {waiting: false, failed: true});
    expect(result.current.isPlaying).toBe(false);
    act(() => result.current.setIsPlaying(true));
    playASecond();
    expect(result.current.playhead.time).toBeGreaterThan(0.5);
  });
});
