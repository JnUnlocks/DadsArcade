// Use the existing decoded track and music bus. No extra fetch, timer or clock.
export function previewTrack(ctx: AudioContext, output: AudioNode, buffer: AudioBuffer,
  start: number, done: () => void): () => void {
  const src = ctx.createBufferSource();
  const level = ctx.createGain();
  const offset = Math.min(start, Math.max(0, buffer.duration - 10));
  const duration = Math.min(10, buffer.duration - offset);
  const now = ctx.currentTime;
  level.gain.setValueAtTime(0, now);
  level.gain.linearRampToValueAtTime(0.8, now + duration * 0.025);
  level.gain.setValueAtTime(0.8, now + duration * 0.92);
  level.gain.linearRampToValueAtTime(0, now + duration);
  src.buffer = buffer;
  src.connect(level).connect(output);
  const cleanup = () => {
    src.onended = null;
    src.disconnect();
    level.disconnect();
    done();
  };
  src.onended = cleanup;
  src.start(now, offset, duration);
  return () => {
    src.stop();
    cleanup();
  };
}
