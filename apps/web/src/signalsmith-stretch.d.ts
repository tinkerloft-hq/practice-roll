declare module "signalsmith-stretch" {
  interface Stretch extends AudioWorkletNode {
    schedule(change: { active?: boolean; semitones?: number; output?: number }): Promise<unknown>;
    stop(when?: number): Promise<unknown>;
    latency(): Promise<number>;
  }
  const createStretch: (context: BaseAudioContext) => Promise<Stretch>;
  export default createStretch;
}
