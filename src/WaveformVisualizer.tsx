import { useEffect, useRef, type RefObject } from "react";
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
const SAMPLE_INTERVAL_MS = 1000 / 60;
const SAMPLES_PER_BAR = 2;
const NOISE_FLOOR = 0.006;
const AMPLITUDE_GAIN = 8;
const AMPLITUDE_GAMMA = 0.6;
const IDLE_AMPLITUDE = 0.06;

function startWaveform(
  canvas: HTMLCanvasElement,
  barsRef: RefObject<number[]>,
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
  let barCount = 1;
  let fadeBars = 1;
  let phase = 0;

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
    barCount = Math.max(1, Math.floor((cssWidth + BAR_GAP) / BAR_PITCH));
    fadeBars = Math.min(barCount, Math.max(2.5, barCount * 0.15));
    sampleCount = barCount * SAMPLES_PER_BAR;
    if (barsRef.current.length > sampleCount) {
      barsRef.current = barsRef.current.slice(-sampleCount);
    }
  };

  const draw = () => {
    if (cssWidth < BAR_WIDTH || !cssHeight) return;
    ctx.clearRect(0, 0, cssWidth, cssHeight);
    const bars = barsRef.current;
    for (let i = 0; i * SAMPLES_PER_BAR < bars.length; i++) {
      const index = bars.length - 1 - i * SAMPLES_PER_BAR;
      const amp = bars[index];
      const previous = bars[index - 1] ?? amp;
      const cx = cssWidth - BAR_WIDTH / 2 - i * BAR_PITCH;
      const half = (previous + (amp - previous) * phase) * maxHalf;
      const t = Math.min(1, (barCount - i) / fadeBars);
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
    if (barsRef.current.length === 0) {
      barsRef.current = Array.from(
        { length: sampleCount },
        () => IDLE_AMPLITUDE,
      );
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
    const position = now / SAMPLE_INTERVAL_MS;
    const sample = Math.floor(position);
    if (sample !== lastSample) {
      analyser.getFloatTimeDomainData(timeData);
      let sumSquares = 0;
      for (const value of timeData) sumSquares += value * value;
      const rms = Math.sqrt(sumSquares / timeData.length);
      const boosted = Math.max(0, rms - NOISE_FLOOR) * AMPLITUDE_GAIN;
      const amp = Math.min(1, boosted ** AMPLITUDE_GAMMA);
      const bars = barsRef.current;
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
    phase = position - sample;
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
  const barsRef = useRef<number[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    return startWaveform(canvas, barsRef, stream, active);
  }, [stream, active]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={cn("block h-full w-full text-foreground", className)}
    />
  );
}
