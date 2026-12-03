// Voice note (WAV) and selfie video recorders, built on the browser's media APIs.

import { mergeChunks, downsample, encodeWav, TARGET_RATE } from './lib/wav.js';

export const MAX_SECONDS = 60; // notes aim for ~30 s; stop at 60 s so files stay small

/** Records the microphone and returns a 16 kHz mono WAV Blob. */
export class VoiceRecorder {
  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
    });
    const Ctx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new Ctx();
    await this.ctx.resume();
    this.source = this.ctx.createMediaStreamSource(this.stream);
    // ScriptProcessor is old but works on every phone browser, including iOS Safari.
    this.node = this.ctx.createScriptProcessor(4096, 1, 1);
    this.chunks = [];
    this.node.onaudioprocess = (e) => this.chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
    this.source.connect(this.node);
    this.node.connect(this.ctx.destination);
    this.startedAt = Date.now();
  }

  elapsed() {
    return this.startedAt ? (Date.now() - this.startedAt) / 1000 : 0;
  }

  /** Level from 0 to 1 of the latest chunk, for a simple meter. */
  level() {
    const last = this.chunks?.[this.chunks.length - 1];
    if (!last) return 0;
    let peak = 0;
    for (let i = 0; i < last.length; i += 16) peak = Math.max(peak, Math.abs(last[i]));
    return Math.min(1, peak * 1.5);
  }

  async stop() {
    this.node?.disconnect();
    this.source?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    const rate = this.ctx?.sampleRate ?? TARGET_RATE;
    await this.ctx?.close();
    const samples = downsample(mergeChunks(this.chunks ?? []), rate, TARGET_RATE);
    this.startedAt = 0;
    return new Blob([encodeWav(samples, TARGET_RATE)], { type: 'audio/wav' });
  }

  cancel() {
    this.node?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.ctx?.close().catch(() => {});
    this.startedAt = 0;
  }
}

/** Picks MP4 when the browser can record it (iPhone, newer Chrome), otherwise WebM. */
export function pickVideoType() {
  const options = ['video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
  if (typeof MediaRecorder === 'undefined') return '';
  return options.find((t) => MediaRecorder.isTypeSupported(t)) ?? '';
}

/** Records a short front-camera video for the ID check. */
export class VideoRecorder {
  async preview(videoEl) {
    this.stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      audio: true,
    });
    videoEl.srcObject = this.stream;
    videoEl.muted = true;
    await videoEl.play().catch(() => {});
  }

  start() {
    const mimeType = pickVideoType();
    this.recorder = new MediaRecorder(this.stream, {
      ...(mimeType ? { mimeType } : {}),
      videoBitsPerSecond: 600_000,
    });
    this.parts = [];
    this.recorder.ondataavailable = (e) => e.data.size && this.parts.push(e.data);
    this.recorder.start(1000);
    this.startedAt = Date.now();
  }

  elapsed() {
    return this.startedAt ? (Date.now() - this.startedAt) / 1000 : 0;
  }

  stop() {
    return new Promise((resolve) => {
      this.recorder.onstop = () => {
        const type = (this.recorder.mimeType || 'video/webm').split(';')[0];
        this.release();
        resolve(new Blob(this.parts, { type }));
      };
      this.recorder.stop();
    });
  }

  release() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.startedAt = 0;
  }
}
