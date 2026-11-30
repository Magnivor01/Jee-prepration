export function float32ToPcm16Base64(input: Float32Array): string {
  const pcm16 = new Int16Array(input.length);
  for (let i = 0; i < input.length; i++) {
    const sample = Math.max(-1, Math.min(1, input[i]));
    pcm16[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
  }
  const bytes = new Uint8Array(pcm16.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function computeRmsLevel(input: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < input.length; i++) {
    sum += input[i] * input[i];
  }
  const rms = Math.sqrt(sum / Math.max(1, input.length));
  return Math.min(1, rms * 4.5);
}

export function pcm16Base64ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const byteLength = binary.length;
  const bytes = new Uint8Array(byteLength);
  for (let i = 0; i < byteLength; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const sampleCount = Math.floor(byteLength / 2);
  const output = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    output[i] = view.getInt16(i * 2, true) / 32768;
  }
  return output;
}

export interface GaplessAudioPlayer {
  enqueueBase64Pcm: (base64: string) => void;
  stopAll: () => void;
  close: () => Promise<void>;
}

export function createGaplessPlayer(sampleRate = 24000): GaplessAudioPlayer {
  const ctx = new AudioContext({ sampleRate });
  let nextStartTime = 0;
  const activeSources = new Set<AudioBufferSourceNode>();

  return {
    enqueueBase64Pcm(base64: string) {
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const samples = pcm16Base64ToFloat32(base64);
      if (samples.length === 0) return;

      const buffer = ctx.createBuffer(1, samples.length, sampleRate);
      buffer.copyToChannel(new Float32Array(samples), 0);

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);

      const now = ctx.currentTime;
      const startTime = Math.max(now + 0.015, nextStartTime);
      source.start(startTime);
      nextStartTime = startTime + buffer.duration;

      activeSources.add(source);
      source.onended = () => {
        activeSources.delete(source);
      };
    },

    stopAll() {
      for (const source of activeSources) {
        try {
          source.stop();
        } catch {
          // Ignore already stopped sources
        }
      }
      activeSources.clear();
      nextStartTime = ctx.currentTime;
    },

    async close() {
      for (const source of activeSources) {
        try {
          source.stop();
        } catch {
          // Ignore
        }
      }
      activeSources.clear();
      if (ctx.state !== 'closed') {
        await ctx.close();
      }
    },
  };
}
