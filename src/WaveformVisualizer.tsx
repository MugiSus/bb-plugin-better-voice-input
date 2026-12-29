import { useEffect, useRef } from "react";
import { observeSharedResize } from "@/lib/shared-resize-observer";
import { cn } from "@/lib/utils";

interface WaveformVisualizerProps {
  stream: MediaStream | null;
  active: boolean;
  className?: string;
}

const BAR_WIDTH = 3;
const BAR_GAP = 2;
const BAR_PITCH = BAR_WIDTH + BAR_GAP;
const LEVEL_RATE_HZ = 60;
const WAVE_SPEED_PX_PER_SECOND = 128;
const SAMPLES_PER_PX = LEVEL_RATE_HZ / WAVE_SPEED_PX_PER_SECOND;
const NOISE_FLOOR = 0.006;
const AMPLITUDE_GAIN = 8;
const AMPLITUDE_GAMMA = 0.6;
const IDLE_AMPLITUDE = 0.06;

function startWaveform(
  canvas: HTMLCanvasElement,
  waveform: { samples: number[]; phase: number; offsetPx: number },
  stream: MediaStream | null,
  active: boolean,
): (() => void) | undefined {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  let color = "currentColor";
  let cssWidth = 0;
  let cssHeight = 0;
  let sampleCount = 1;
  let midY = 0;
  let maxHalf = 0;
  let fadeWidth = 1;
  const bars = waveform.samples;

  const measure = () => {
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    cssWidth = rect.width;
    cssHeight = rect.height;
    canvas.width = Math.max(1, Math.round(cssWidth * dpr));
    canvas.height = Math.max(1, Math.round(cssHeight * dpr));
    if (!cssWidth || !cssHeight) return;
    ctx.setTransform(
      canvas.width / cssWidth,
      0,
      0,
      canvas.height / cssHeight,
      0,
      0,
    );
    color = getComputedStyle(canvas).color || color;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineCap = "round";
    ctx.lineWidth = BAR_WIDTH;
    midY = cssHeight / 2;
    maxHalf = Math.max(0, (cssHeight * 0.95 - BAR_WIDTH) / 2);
    fadeWidth = Math.min(cssWidth, Math.max(2.5 * BAR_PITCH, cssWidth * 0.15));
    sampleCount = Math.ceil((cssWidth + BAR_WIDTH) * SAMPLES_PER_PX) + 3;
    if (bars.length > sampleCount) bars.splice(0, bars.length - sampleCount);
  };

  const draw = () => {
    if (cssWidth < BAR_WIDTH || !cssHeight) return;
    ctx.clearRect(0, 0, cssWidth, cssHeight);
    const rightmost = bars.length - 1 + waveform.phase;
    // Each bar enters from outside the right edge and keeps its sampled height.
    for (
      let distance = waveform.offsetPx;
      distance < cssWidth + BAR_WIDTH;
      distance += BAR_PITCH
    ) {
      const cx = cssWidth + BAR_WIDTH / 2 - distance;
      const position = rightmost - distance * SAMPLES_PER_PX;
      const index = Math.floor(position);
      const phase = position - index;
      const oldest = 0.5 * (1 - phase) ** 2;
      const middle = 0.5 + phase - phase * phase;
      const newest = 0.5 * phase * phase;
      const amp =
        oldest * (bars[index - 2] ?? 0) +
        middle * (bars[index - 1] ?? 0) +
        newest * (bars[index] ?? 0);
      const half = amp * maxHalf;
      const t = Math.min(1, (cx + BAR_WIDTH / 2) / fadeWidth);
      ctx.globalAlpha = t * t * (3 - 2 * t) * Math.min(1, 0.5 + half);
      ctx.beginPath();
      if (half === 0) {
        ctx.arc(cx, midY, BAR_WIDTH / 2, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.moveTo(cx, midY - half);
      ctx.lineTo(cx, midY + half);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };

  const observeResize = (onResize: () => void): (() => void) | null => {
    if (typeof ResizeObserver === "undefined") return null;
    return observeSharedResize(canvas, {
      read: () => undefined,
      write: onResize,
    });
  };

  const redrawOnResize = () => {
    measure();
    draw();
  };

  measure();

  const audioTrack = stream?.getAudioTracks()[0] ?? null;
  const canAnimate =
    active && audioTrack !== null && typeof window.AudioContext !== "undefined";

  if (!canAnimate || audioTrack === null) {
    if (bars.length === 0) {
      bars.push(...Array<number>(sampleCount).fill(IDLE_AMPLITUDE));
    }
    draw();
    const unobserve = observeResize(redrawOnResize);
    return () => unobserve?.();
  }

  const audioCtx = new AudioContext();
  void audioCtx.resume();
  const analysisTrack = audioTrack.clone();
  const source = audioCtx.createMediaStreamSource(
    new MediaStream([analysisTrack]),
  );
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 1024;
  source.connect(analyser);

  const timeData = new Float32Array(analyser.fftSize);
  let lastSample: number | undefined;
  let rafId = 0;

  const tick = (now: number) => {
    rafId = requestAnimationFrame(tick);
    if (audioCtx.state === "suspended") void audioCtx.resume();
    const position = (now * LEVEL_RATE_HZ) / 1000;
    const sample = Math.floor(position);
    if (sample !== lastSample) {
      analyser.getFloatTimeDomainData(timeData);
      let sumSquares = 0;
      for (const value of timeData) sumSquares += value * value;
      const rms = Math.sqrt(sumSquares / timeData.length);
      const boosted = Math.max(0, rms - NOISE_FLOOR) * AMPLITUDE_GAIN;
      const amp = Math.min(1, boosted ** AMPLITUDE_GAMMA);
      const elapsed = lastSample === undefined ? 1 : sample - lastSample;
      if (elapsed >= sampleCount) {
        bars.length = 0;
      } else if (elapsed > 1) {
        const previous = bars.at(-1) ?? amp;
        for (let i = 1; i < elapsed; i++) {
          bars.push(previous + (amp - previous) * (i / elapsed));
        }
      }
      bars.push(amp);
      if (bars.length > sampleCount)
        bars.splice(0, bars.length - sampleCount);
      lastSample = sample;
    }
    waveform.phase = position - sample;
    waveform.offsetPx = ((now * WAVE_SPEED_PX_PER_SECOND) / 1000) % BAR_PITCH;
    draw();
  };

  const unobserve = observeResize(redrawOnResize);
  rafId = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(rafId);
    unobserve?.();
    source.disconnect();
    analyser.disconnect();
    analysisTrack.stop();
    void audioCtx.close();
  };
}

export function WaveformVisualizer({
  stream,
  active,
  className,
}: WaveformVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const waveform = useRef({
    samples: [] as number[],
    phase: 0,
    offsetPx: BAR_WIDTH,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    return startWaveform(canvas, waveform.current, stream, active);
  }, [stream, active]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={cn("block h-full w-full text-foreground", className)}
    />
  );
}
