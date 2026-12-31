import {
  type AudioCodec,
  AudioSample,
  AudioSampleSource,
  BufferTarget,
  getFirstEncodableAudioCodec,
  Mp4OutputFormat,
  Output,
  Quality,
  WavOutputFormat,
} from "mediabunny";

export const rate = 44100;

/** The left and right samples of the same stretch of sound. */
export type Stereo = readonly [left: Float32Array, right: Float32Array];

export const decode = async (file: Blob): Promise<Stereo> => {
  const context = new OfflineAudioContext(2, 1, rate);
  const sound = await context.decodeAudioData(await file.arrayBuffer());
  const left = sound.getChannelData(0);
  return [left, sound.numberOfChannels > 1 ? sound.getChannelData(1) : left];
};

/** Small files where the browser can make them, WAV where it can't. */
const codecFor = async (bitrate: number): Promise<AudioCodec> =>
  (await getFirstEncodableAudioCodec(["aac", "opus"], {
    numberOfChannels: 2,
    sampleRate: rate,
    quality: new Quality({ bitrate }),
  })) ?? "pcm-s16";

/** Writes one audio file a piece at a time, so a whole song never has to be held as samples. */
export class Encoder {
  private at = 0;
  private readonly output: Output;
  private readonly source: AudioSampleSource;
  private readonly target = new BufferTarget();
  private readonly started: Promise<void>;

  constructor(codec: AudioCodec, bitrate: number) {
    const wav = codec === "pcm-s16";
    this.output = new Output({
      format: wav ? new WavOutputFormat() : new Mp4OutputFormat({ fastStart: "in-memory" }),
      target: this.target,
    });
    this.source = new AudioSampleSource(
      wav ? { codec } : { codec, quality: new Quality({ bitrate }) },
    );
    this.output.addAudioTrack(this.source);
    this.started = this.output.start();
  }

  static async open(kbps: number) {
    return new Encoder(await codecFor(kbps * 1000), kbps * 1000);
  }

  async add([left, right]: Stereo) {
    await this.started;
    const piece = rate * 5;
    for (let from = 0; from < left.length; from += piece) {
      const frames = Math.min(piece, left.length - from);
      const data = new Float32Array(frames * 2);
      data.set(left.subarray(from, from + frames));
      data.set(right.subarray(from, from + frames), frames);
      const sample = new AudioSample({
        data,
        format: "f32-planar",
        numberOfChannels: 2,
        sampleRate: rate,
        timestamp: this.at / rate,
      });
      this.at += frames;
      // oxlint-disable-next-line no-await-in-loop -- the encoder asks for its samples in order
      await this.source.add(sample);
      sample.close();
    }
  }

  async finish() {
    await this.output.finalize();
    if (!this.target.buffer) throw new Error("nothing encoded");
    return new Blob([this.target.buffer], { type: this.output.format.mimeType });
  }
}

/** A 16-bit WAV file, which every music program opens. */
export const wav = async (sound: Stereo) => {
  const encoder = new Encoder("pcm-s16", 0);
  await encoder.add(sound);
  return encoder.finish();
};
