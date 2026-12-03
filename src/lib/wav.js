// Turns raw microphone samples into a 16-bit mono WAV file.
// Phones record AAC or Opus by default, so the app makes WAV itself.

export const TARGET_RATE = 16000; // good for speech and for transcription services

/** Joins recorded chunks into one Float32Array. */
export function mergeChunks(chunks) {
  const length = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Float32Array(length);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

/** Lowers the sample rate by averaging, which also softens high-pitched noise. */
export function downsample(samples, fromRate, toRate = TARGET_RATE) {
  if (toRate > fromRate) throw new Error('Cannot upsample');
  if (toRate === fromRate) return samples;
  const ratio = fromRate / toRate;
  const outLength = Math.floor(samples.length / ratio);
  const out = new Float32Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(Math.floor((i + 1) * ratio), samples.length);
    let sum = 0;
    for (let j = start; j < end; j++) sum += samples[j];
    out[i] = end > start ? sum / (end - start) : 0;
  }
  return out;
}

/** Builds a WAV (RIFF, PCM 16-bit, mono) as an ArrayBuffer. */
export function encodeWav(samples, sampleRate = TARGET_RATE) {
  const bytesPerSample = 2;
  const dataSize = samples.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  const text = (offset, s) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  text(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true); // fmt chunk size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * bytesPerSample, true); // byte rate
  view.setUint16(32, bytesPerSample, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  text(36, 'data');
  view.setUint32(40, dataSize, true);
  let offset = 44;
  for (let i = 0; i < samples.length; i++, offset += 2) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return buffer;
}

/** Length in seconds of a WAV made by encodeWav. */
export function wavDuration(buffer) {
  const view = new DataView(buffer);
  const rate = view.getUint32(24, true);
  const dataSize = view.getUint32(40, true);
  return dataSize / (rate * 2);
}
