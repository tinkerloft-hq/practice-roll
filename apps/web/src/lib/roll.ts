import type { Loop, Player } from "./player.svelte";
import { partColor } from "./labels";
import { clock, homeOf, spell } from "./song";

export const gutter = 42;
const foot = 20;

const variable = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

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

export const inOrder = ([a, b]: Loop): Loop => (a <= b ? [a, b] : [b, a]);

const isLead = (id: string) => (/wind|plucked/.test(id) ? 1 : 0);

export const drawRoll = (canvas: HTMLCanvasElement, player: Player) => {
  const surface = prepare(canvas);
  if (!surface) return;
  const { ink, width, height } = surface;
  const { song, view, span, mode } = player;
  const foreground = variable("--foreground");
  const muted = variable("--muted-foreground");
  const border = variable("--border");

  const parts = [...player.shown]
    .toSorted((a, b) => isLead(a) - isLead(b))
    .map((id) => ({ color: variable(partColor(id)), notes: player.notes.get(id)?.[mode] ?? [] }));
  let [low, high] = [127, 0];
  for (const { notes } of parts)
    for (const [, , midi] of notes) {
      low = Math.min(low, midi);
      high = Math.max(high, midi);
    }
  if (low > high) [low, high] = [45, 76];
  low--;
  high++;

  const lane = (height - foot) / (high - low + 1);
  const x = (time: number) => gutter + ((time - view) / span) * (width - gutter);
  const y = (midi: number) => (high - midi) * lane;
  const scale = song.scale?.notes ?? [];
  const home = song.scale ? homeOf(song.home, song.scale) : -1;
  ink.font = `500 12px ${getComputedStyle(canvas).fontFamily}`;
  ink.textBaseline = "middle";

  let labelled = Number.POSITIVE_INFINITY;
  for (let midi = low; midi <= high; midi++) {
    const pitch = midi % 12;
    if (!scale.includes(pitch)) continue;
    ink.fillStyle = variable(pitch === home ? "--lane-home" : "--lane");
    ink.fillRect(gutter, y(midi) + 0.5, width - gutter, lane - 1);
    if (labelled - y(midi) < 13) continue;
    ink.fillStyle = pitch === home ? foreground : muted;
    ink.fillText(`${spell(pitch, scale)}${Math.floor(midi / 12) - 1}`, 0, y(midi) + lane / 2);
    labelled = y(midi);
  }

  const step = [1, 2, 5, 10].find((s) => (s / span) * (width - gutter) >= 44) ?? 10;
  ink.textAlign = "center";
  for (let time = Math.ceil(view / step) * step; time <= view + span; time += step) {
    ink.fillStyle = border;
    ink.fillRect(x(time), 0, 1, height - foot);
    if (x(time) >= width - 14) continue;
    ink.fillStyle = muted;
    ink.fillText(clock(time), Math.max(x(time), gutter + 8), height - 8);
  }
  ink.textAlign = "left";

  ink.save();
  ink.beginPath();
  ink.rect(gutter, 0, width - gutter, height - foot);
  ink.clip();
  for (const { color, notes } of parts) {
    ink.fillStyle = color;
    for (const [start, end, midi, , faint] of notes) {
      if (end < view || start > view + span) continue;
      ink.globalAlpha = faint ? 0.35 : 1;
      ink.beginPath();
      const length = Math.max(3, x(end) - x(start) - 1);
      ink.roundRect(x(start), y(midi) + 1, length, Math.max(3, lane - 2), 2);
      ink.fill();
    }
  }
  ink.globalAlpha = 1;
  const range = player.drag ? inOrder(player.drag) : player.loop;
  if (range) {
    ink.fillStyle = variable("--background");
    ink.globalAlpha = 0.6;
    ink.fillRect(gutter, 0, x(range[0]) - gutter, height);
    ink.fillRect(x(range[1]), 0, width, height);
    ink.globalAlpha = 1;
  }
  ink.fillStyle = foreground;
  ink.fillRect(x(player.time) - 1, 0, 2, height - foot);
  ink.restore();
};

export const drawOverview = (canvas: HTMLCanvasElement, player: Player) => {
  const surface = prepare(canvas);
  if (!surface) return;
  const { ink, width, height } = surface;
  const { song, loop } = player;
  const x = (time: number) => (time / song.duration) * width;
  ink.fillStyle = variable("--accent");
  for (const { start, seconds } of song.sections) ink.fillRect(x(start), 0, x(seconds), height);
  if (loop) {
    ink.fillStyle = variable("--primary");
    ink.fillRect(x(loop[0]), height - 4, x(loop[1] - loop[0]), 4);
  }
  ink.strokeStyle = variable("--muted-foreground");
  ink.strokeRect(x(player.view) + 0.5, 0.5, Math.max(4, x(player.span)) - 1, height - 1);
  ink.fillStyle = variable("--foreground");
  ink.fillRect(x(player.time) - 1, 0, 2, height);
};
