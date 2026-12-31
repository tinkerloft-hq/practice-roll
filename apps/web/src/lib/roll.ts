import { partColor } from "./labels";
import type { Player, Range } from "./player.svelte";
import { clock, homeOf, type Note, type Part, type Song, spell } from "./song";

export const ruler = 28;
const blackKeys = new Set([1, 3, 6, 8, 10]);
const fallback = "system-ui, sans-serif";

/** What the roll shows: how many seconds across, and which pitch is at the top. */
export interface View {
  readonly span: number;
  readonly top: number;
  /** The key just tapped, lit until it fades. */
  readonly tapped: number | null;
}

export interface Colors {
  readonly of: (name: string) => string;
  readonly font: string;
}

/** What a part's bars show: the stretch of song across them, and what is playing. */
export interface PartView {
  readonly stretch: Range;
  readonly time: number;
  readonly looping: boolean;
  readonly loop: Range;
  readonly audible: boolean;
}

const readColors = (canvas: HTMLCanvasElement): Colors => {
  const style = getComputedStyle(document.documentElement);
  const known = new Map<string, string>();
  return {
    of: (name) => {
      const value = known.get(name) ?? style.getPropertyValue(name).trim();
      known.set(name, value);
      return value;
    },
    font: getComputedStyle(canvas).fontFamily || fallback,
  };
};

/** Reads the theme now, and again whenever it or the font changes. Returns how to stop. */
export const watchColors = (canvas: HTMLCanvasElement, use: (colors: Colors) => void) => {
  const read = () => use(readColors(canvas));
  const theme = new MutationObserver(read);
  theme.observe(document.documentElement, { attributeFilter: ["class"] });
  read();
  void document.fonts.ready.then(read);
  return () => theme.disconnect();
};

const prepare = (canvas: HTMLCanvasElement) => {
  const ratio = devicePixelRatio || 1;
  const { clientWidth: width, clientHeight: height } = canvas;
  const [w, h] = [Math.round(width * ratio), Math.round(height * ratio)];
  if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
  const ink = canvas.getContext("2d");
  ink?.setTransform(ratio, 0, 0, ratio, 0, 0);
  ink?.clearRect(0, 0, width, height);
  return ink && width > 0 ? { ink, width, height } : null;
};

/** Where times and pitches land on the canvas. The playhead stays put and the music moves past it. */
export const layout = (width: number, height: number, time: number, { span, top }: View) => {
  const narrow = width < 560;
  const keys = narrow ? 46 : 64;
  const row = narrow ? 18 : 19;
  const head = keys + (width - keys) * (narrow ? 0.18 : 0.25);
  const perSecond = (width - keys) / span;
  return {
    narrow,
    keys,
    row,
    head,
    perSecond,
    rows: (height - ruler) / row,
    x: (at: number) => head + (at - time) * perSecond,
    y: (midi: number) => ruler + (top - midi) * row,
    timeAt: (x: number) => time + (x - head) / perSecond,
    midiAt: (y: number) => Math.ceil(top - (y - ruler) / row),
  };
};

/** The top pitch that centres most of the notes around this moment, or of the whole line if it rests. */
export const aim = (notes: ReadonlyArray<Note>, time: number, span: number, rows: number) => {
  const near = notes.filter(([start, end]) => end > time - span / 4 && start < time + span);
  const pitches = (near.length > 0 ? near : notes).map((n) => n[2]).toSorted((a, b) => a - b);
  const at = (part: number) => pitches[Math.floor((pitches.length - 1) * part)] ?? 60;
  return (at(0.04) + at(0.96)) / 2 + rows / 2;
};

const pitchOf = (midi: number) => ((midi % 12) + 12) % 12;

export const drawRoll = (
  canvas: HTMLCanvasElement,
  player: Player,
  view: View,
  { of, font }: Colors,
) => {
  const surface = prepare(canvas);
  if (!surface) return;
  const { ink, width, height } = surface;
  const { heard: song, time, looping, loop, selected } = player;
  const { narrow, keys, row, head, perSecond, rows, x, y } = layout(width, height, time, view);
  const high = Math.floor(view.top) + 1;
  const low = Math.floor(view.top - rows) - 1;
  const scale = song.scale?.notes ?? [];
  const home = song.scale ? homeOf(song.home, song.scale) : -1;
  const name = (midi: number) => spell(pitchOf(midi), scale);
  const [background, foreground, border] = [of("--background"), of("--foreground"), of("--border")];
  const small = `600 11.5px ${font}`;
  const step = [1, 2, 5, 10].find((s) => s * perSecond >= 56) ?? 10;
  const times: number[] = [];
  const last = Math.min(song.duration, time + (width - head) / perSecond);
  for (
    let at = Math.max(0, Math.floor((time - (head - keys) / perSecond) / step) * step);
    at <= last;
    at += step
  )
    times.push(at);

  ink.save();
  ink.beginPath();
  ink.rect(keys, ruler, width - keys, height - ruler);
  ink.clip();
  for (let midi = high; midi >= low; midi--) {
    const pitch = pitchOf(midi);
    if (scale.length > 0 ? !scale.includes(pitch) : !blackKeys.has(pitch)) continue;
    ink.fillStyle = of(pitch === home ? "--lane-home" : "--lane");
    ink.fillRect(keys, y(midi) + 0.5, width - keys, row - 1);
  }
  ink.fillStyle = border;
  for (const at of times) ink.fillRect(Math.round(x(at)), ruler, 1, height);

  const bars = (id: string, front: boolean) => {
    const color = of(partColor(id));
    for (const [start, end, midi, , faint] of player.tracks.get(id) ?? []) {
      if (faint && !front) continue;
      const left = x(start);
      const length = Math.max(4, x(end) - left - 1.5);
      if (left > width || left + length < keys) continue;
      ink.globalAlpha = front ? (faint ? 0.45 : 1) : 0.26;
      ink.fillStyle = color;
      ink.beginPath();
      ink.roundRect(left, y(midi) + 1.5, length, row - 3, 4);
      ink.fill();
      if (!front) continue;
      ink.globalAlpha = 1;
      if (start <= time && end > time) {
        ink.strokeStyle = foreground;
        ink.lineWidth = 2;
        ink.stroke();
      }
      const from = Math.max(left, keys);
      if (faint || left + length - from < 25) continue;
      ink.fillStyle = background;
      ink.font = small;
      ink.textBaseline = "middle";
      ink.fillText(name(midi), from + 6, y(midi) + row / 2 + 0.5);
    }
    ink.globalAlpha = 1;
  };
  for (const id of player.tracks.keys()) if (id !== selected && player.audible(id)) bars(id, false);
  if (selected) bars(selected, true);

  const dim = (from: number, to: number) => {
    const left = Math.max(keys, from);
    if (to > left) ink.fillRect(left, ruler, to - left, height);
  };
  ink.fillStyle = background;
  ink.globalAlpha = 0.6;
  dim(keys, x(looping ? loop[0] : 0));
  dim(x(looping ? loop[1] : song.duration), width);
  ink.restore();

  ink.save();
  ink.beginPath();
  ink.rect(keys, 0, width - keys, height);
  ink.clip();
  ink.fillStyle = of("--muted");
  ink.fillRect(keys, 0, width - keys, ruler);
  if (looping) {
    ink.fillStyle = of("--primary");
    ink.globalAlpha = 0.18;
    ink.fillRect(x(loop[0]), 0, x(loop[1]) - x(loop[0]), ruler);
    ink.globalAlpha = 1;
    for (const edge of loop) {
      ink.beginPath();
      ink.roundRect(x(edge) - 3, 3, 6, ruler - 6, 3);
      ink.fill();
    }
  }
  ink.font = `500 12px ${font}`;
  ink.textBaseline = "middle";
  for (const at of times) {
    ink.fillStyle = border;
    ink.fillRect(Math.round(x(at)), ruler - 7, 1, 7);
    ink.fillStyle = of("--muted-foreground");
    ink.fillText(clock(at), x(at) + 6, ruler / 2);
  }
  ink.fillStyle = foreground;
  ink.fillRect(head - 1, ruler, 2, height);
  ink.beginPath();
  ink.moveTo(head - 7, ruler - 9);
  ink.lineTo(head + 7, ruler - 9);
  ink.lineTo(head, ruler + 2);
  ink.fill();
  ink.restore();

  const lit = new Map<number, string>();
  if (selected)
    for (const [start, end, midi] of player.tracks.get(selected) ?? [])
      if (start <= time && end > time) lit.set(midi, of(partColor(selected)));
  if (view.tapped !== null) lit.set(view.tapped, of("--primary"));
  const black = Math.round(keys * 0.62);
  ink.save();
  ink.beginPath();
  ink.rect(0, ruler, keys, height - ruler);
  ink.clip();
  ink.fillStyle = of("--key-white");
  ink.fillRect(0, ruler, keys, height);
  ink.font = small;
  ink.textAlign = "right";
  ink.textBaseline = "middle";
  for (let midi = high; midi >= low; midi--) {
    const pitch = pitchOf(midi);
    const isBlack = blackKeys.has(pitch);
    const light = lit.get(midi);
    if (light && !isBlack) {
      ink.fillStyle = light;
      ink.fillRect(0, y(midi), keys, row);
    }
    ink.fillStyle = of("--key-line");
    if (pitch === 4 || pitch === 11) ink.fillRect(0, Math.round(y(midi)), keys, 1);
    if (isBlack) {
      ink.fillRect(black, Math.round(y(midi) + row / 2), keys, 1);
      ink.fillStyle = light ?? of("--key-black");
      ink.beginPath();
      ink.roundRect(-4, y(midi) + 1, black + 4, row - 2, 4);
      ink.fill();
    }
    if (scale.length > 0 ? !scale.includes(pitch) : pitch !== 0) continue;
    const octave = pitch === (home < 0 ? 0 : home) && !narrow ? Math.floor(midi / 12) - 1 : "";
    ink.fillStyle = light ? background : of(isBlack ? "--key-text-black" : "--key-text");
    ink.fillText(`${name(midi)}${octave}`, isBlack ? black - 5 : keys - 7, y(midi) + row / 2 + 0.5);
  }
  ink.restore();
  ink.fillStyle = border;
  ink.fillRect(keys - 1, 0, 1, height);
  ink.fillRect(0, ruler - 1, width, 1);
};

/** A row of bars, taller where it is louder. `paint` sets the ink for the bar at each place. */
const loudness = (
  ink: CanvasRenderingContext2D,
  shape: ReadonlyArray<number> = [],
  width: number,
  height: number,
  paint: (left: number) => void,
) => {
  const bar = Math.max(3, width / Math.max(1, shape.length));
  for (let left = 0; left < width; left += bar) {
    const at = Math.floor((left / width) * shape.length);
    const until = Math.max(at + 1, Math.floor(((left + bar) / width) * shape.length));
    const tall = Math.max(2, Math.max(0, ...shape.slice(at, until)) * (height - 8));
    paint(left);
    ink.beginPath();
    ink.roundRect(left, (height - tall) / 2, bar - 1.2, tall, 1);
    ink.fill();
  }
};

/** One part as loudness bars, with the loop and the playhead across it. */
export const drawPart = (
  canvas: HTMLCanvasElement,
  { stretch: [from, to], time, looping, loop, audible }: PartView,
  { id, shape }: Part,
  { of }: Colors,
) => {
  const surface = prepare(canvas);
  if (!surface) return;
  const { ink, width, height } = surface;
  const x = (at: number) => ((at - from) / (to - from)) * width;
  if (looping) {
    ink.fillStyle = of("--primary");
    ink.globalAlpha = 0.14;
    ink.fillRect(x(loop[0]), 0, x(loop[1]) - x(loop[0]), height);
  }
  ink.fillStyle = of(partColor(id));
  loudness(ink, shape, width, height, (left) => {
    ink.globalAlpha = audible ? (left < x(time) ? 1 : 0.5) : 0.18;
  });
  ink.globalAlpha = 1;
  if (looping) {
    ink.fillStyle = of("--primary");
    for (const edge of loop) ink.fillRect(x(edge) - 1.5, 0, 3, height);
  }
  ink.fillStyle = of("--foreground");
  ink.fillRect(Math.min(width - 2, Math.max(0, x(time) - 1)), 0, 2, height);
};

/** The whole song as loudness bars, with the close splits and the loop marked on it. */
export const drawOverview = (canvas: HTMLCanvasElement, player: Player, { of }: Colors) => {
  const surface = prepare(canvas);
  if (!surface) return;
  const { ink, width, height } = surface;
  const { song, looping, loop, time } = player;
  const x = (at: number) => (at / song.duration) * width;
  const mark = ([from, to]: Range, color: string) => {
    ink.fillStyle = of(color);
    ink.beginPath();
    ink.roundRect(x(from), 0, Math.max(3, x(to) - x(from)), height, 5);
    ink.fill();
  };
  for (const { start, seconds } of song.sections) mark([start, start + seconds], "--accent");
  loudness(ink, song.shape, width, height, (left) => {
    const here = (left / width) * song.duration;
    const inside = song.sections.some((s) => here >= s.start && here < s.start + s.seconds);
    ink.fillStyle = of(inside || here < time ? "--primary" : "--muted-foreground");
    ink.globalAlpha = here < time ? 0.9 : inside ? 0.5 : 0.3;
  });
  ink.globalAlpha = 1;
  if (looping) {
    ink.fillStyle = of("--primary");
    ink.beginPath();
    ink.roundRect(x(loop[0]), height - 3, Math.max(3, x(loop[1]) - x(loop[0])), 3, 1.5);
    ink.fill();
  }
  ink.fillStyle = of("--foreground");
  ink.fillRect(Math.min(width - 2, Math.max(0, x(time) - 1)), 0, 2, height);
};

/**
 * Forty seconds of notes from the middle of a song, for its card. The whole song would be a blur.
 * Songs split on this computer have no notes, so they show how loud the song is instead.
 */
export const drawPreview = (
  canvas: HTMLCanvasElement,
  { duration, shape }: Song,
  tracks: ReadonlyArray<readonly [id: string, notes: ReadonlyArray<Note>]>,
  { of }: Colors,
) => {
  const surface = prepare(canvas);
  if (!surface) return;
  const { ink, width, height } = surface;
  const seconds = Math.min(40, duration);
  const from = (duration - seconds) * 0.4;
  const shown = tracks.map(
    ([id, notes]) => [id, notes.filter((n) => n[1] > from && n[0] < from + seconds)] as const,
  );
  const pitches = shown.flatMap(([, notes]) => notes.map((n) => n[2])).toSorted((a, b) => a - b);
  if (pitches.length === 0) {
    ink.fillStyle = of("--primary");
    loudness(ink, shape, width, height, () => (ink.globalAlpha = 0.7));
    return;
  }
  const low = pitches[Math.floor(pitches.length * 0.01)] ?? 40;
  const high = pitches[Math.floor(pitches.length * 0.99)] ?? 80;
  const row = height / (high - low + 3);
  for (const [id, notes] of shown) {
    ink.fillStyle = of(partColor(id));
    for (const [start, end, midi] of notes) {
      const left = ((start - from) / seconds) * width;
      const length = Math.max(1.5, ((end - start) / seconds) * width - 1);
      ink.beginPath();
      ink.roundRect(left, (high + 1 - midi) * row, length, Math.max(2, row - 0.5), 1);
      ink.fill();
    }
  }
};
