export const defaultDancerColor = "#62d9d3";
export const demo = {
  name: "Sample",
  width: 30,
  depth: 20,
  bpm: 120,
  dancers: Array.from({ length: 5 }, (_, i) => ({
    id: `d${i}`,
    name: `Dancer ${i + 1}`,
    color: defaultDancerColor,
  })),
  frames: [
    {
      name: "Opening",
      beat: 0,
      transition: 2,
      notes: "Hold the opening shape.",
      points: [
        [0.5, 0.2],
        [0.35, 0.45],
        [0.65, 0.45],
        [0.2, 0.7],
        [0.8, 0.7],
      ],
    },
    {
      name: "Verse",
      beat: 8,
      transition: 2,
      notes: "Travel into two staggered rows.",
      points: [
        [0.2, 0.3],
        [0.5, 0.3],
        [0.8, 0.3],
        [0.3, 0.7],
        [0.7, 0.7],
      ],
    },
    {
      name: "Chorus",
      beat: 16,
      transition: 2,
      notes: "Open into a wide line.",
      points: [
        [0.1, 0.5],
        [0.3, 0.5],
        [0.5, 0.5],
        [0.7, 0.5],
        [0.9, 0.5],
      ],
    },
    {
      name: "Finale",
      beat: 24,
      notes: "Close toward center.",
      points: [
        [0.5, 0.75],
        [0.35, 0.5],
        [0.65, 0.5],
        [0.2, 0.25],
        [0.8, 0.25],
      ],
    },
  ],
};
export function transitionBeats(a, b) {
  return Math.min(b.beat - a.beat, a.transition ?? 2);
}
export function interpolate(a, b, t) {
  return a.map((p, j) => p.map((v, k) => v + (b[j][k] - v) * t));
}
export function positionsAt(frames, beat) {
  const i = frames.findIndex((f) => f.beat > beat);
  if (i === 0) return frames[0].points;
  if (i === -1) return frames.at(-1).points;
  const a = frames[i - 1],
    b = frames[i],
    duration = transitionBeats(a, b);
  const start = b.beat - duration;
  if (beat <= start || !duration) return a.points;
  return interpolate(a.points, b.points, (beat - start) / duration);
}
export function shapePoints(shape, n) {
  return Array.from({ length: n }, (_, i) => {
    const t = n === 1 ? 0.5 : i / (n - 1),
      a = (i * 2 * Math.PI) / n;
    return shape === "Circle"
      ? [0.5 + 0.35 * Math.cos(a), 0.5 + 0.35 * Math.sin(a)]
      : shape === "V"
        ? [0.1 + 0.8 * t, 0.2 + 0.6 * Math.abs(2 * t - 1)]
        : [0.1 + 0.8 * t, 0.5];
  });
}
export function validProject(p) {
  return (
    p &&
    typeof p.name === "string" &&
    Number.isFinite(p.width) &&
    p.width >= 5 &&
    p.width <= 100 &&
    Number.isFinite(p.depth) &&
    p.depth >= 5 &&
    p.depth <= 100 &&
    Number.isFinite(p.bpm) &&
    p.bpm >= 40 &&
    p.bpm <= 240 &&
    Array.isArray(p.dancers) &&
    p.dancers.length <= 30 &&
    p.dancers.every(
      (d) =>
        typeof d.name === "string" &&
        typeof d.id === "string" &&
        typeof d.color === "string" &&
        /^#[0-9a-f]{6}$/i.test(d.color),
    ) &&
    Array.isArray(p.frames) &&
    p.frames.length > 0 &&
    p.frames.length <= 100 &&
    p.frames.every(
      (f, i) =>
        typeof f.name === "string" &&
        Number.isFinite(f.beat) &&
        f.beat >= 0 &&
        f.beat <= 10000 &&
        (!i || f.beat > p.frames[i - 1].beat) &&
        (f.transition === undefined ||
          (Number.isFinite(f.transition) &&
            f.transition >= 0 &&
            f.transition <= 10000)) &&
        (f.hold === undefined ||
          (Number.isFinite(f.hold) && f.hold >= 0 && f.hold <= 10000)) &&
        Array.isArray(f.points) &&
        f.points.length === p.dancers.length &&
        f.points.every(
          (q) =>
            Array.isArray(q) &&
            q.length === 2 &&
            q.every((v) => Number.isFinite(v) && v >= 0 && v <= 1),
        ),
    )
  );
}

export function dancerNumberColor(color) {
  const rgb = color
    .slice(1)
    .match(/.{2}/g)
    .map((v) => parseInt(v, 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const luminance = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  return luminance > 0.1791287847 ? "#000000" : "#ffffff";
}

export function audioHasEnded(media) {
  return (
    !!media &&
    (media.ended ||
      (Number.isFinite(media.duration) && media.currentTime >= media.duration))
  );
}
export function advanceSequence(beat, dt, bpm, speed, end, offset, media) {
  const step = ((dt * bpm) / 60) * speed;
  if (!media) return Math.min(end, beat + step);
  const audioBeat = (Math.max(0, media.currentTime - offset) * bpm) / 60;
  if (audioHasEnded(media))
    return Math.min(end, Math.max(beat, audioBeat) + step);
  return Math.min(end, audioBeat);
}
