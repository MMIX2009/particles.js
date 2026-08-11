"use client";

import { useEffect, useRef, useState } from "react";

interface Props {
  src: string;
  aspectRatio: string;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds)) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

const SKIP_SECONDS = 5;

export default function VideoPlayer({ src, aspectRatio }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const onTime = () => setCurrent(video.currentTime);
    const onLoaded = () => setDuration(video.duration || 0);
    const onEnded = () => setPlaying(false);
    video.addEventListener("timeupdate", onTime);
    video.addEventListener("loadedmetadata", onLoaded);
    video.addEventListener("ended", onEnded);
    return () => {
      video.removeEventListener("timeupdate", onTime);
      video.removeEventListener("loadedmetadata", onLoaded);
      video.removeEventListener("ended", onEnded);
    };
  }, []);

  function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play();
      setPlaying(true);
    } else {
      video.pause();
      setPlaying(false);
    }
  }

  function stop() {
    const video = videoRef.current;
    if (!video) return;
    video.pause();
    video.currentTime = 0;
    setPlaying(false);
    setCurrent(0);
  }

  function skip(delta: number) {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = Math.min(Math.max(video.currentTime + delta, 0), video.duration || 0);
  }

  function seek(e: React.ChangeEvent<HTMLInputElement>) {
    const video = videoRef.current;
    if (!video) return;
    const value = Number(e.target.value);
    video.currentTime = value;
    setCurrent(value);
  }

  // Rough width class so different aspect ratios don't all render at the same size.
  const isVertical = aspectRatio === "9:16" || aspectRatio === "3:4" || aspectRatio === "9:21";

  return (
    <div className={`mx-auto ${isVertical ? "max-w-[260px]" : "w-full"}`}>
      <div className="overflow-hidden rounded-lg bg-black" style={{ aspectRatio: aspectRatio.replace(":", "/") }}>
        <video ref={videoRef} src={src} className="h-full w-full" playsInline />
      </div>
      <div className="mt-2 space-y-1.5">
        <input
          type="range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={current}
          onChange={seek}
          className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/10 accent-accent-500"
        />
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>{formatTime(current)}</span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => skip(-SKIP_SECONDS)}
              className="btn-ghost h-8 w-8 !p-0 text-slate-200"
              title={`Back ${SKIP_SECONDS}s`}
              aria-label="Skip backward"
            >
              ⏪
            </button>
            <button
              onClick={togglePlay}
              className="btn-secondary h-9 w-9 !p-0 text-base"
              title={playing ? "Pause" : "Play"}
              aria-label={playing ? "Pause" : "Play"}
            >
              {playing ? "⏸" : "▶"}
            </button>
            <button onClick={stop} className="btn-ghost h-8 w-8 !p-0 text-slate-200" title="Stop" aria-label="Stop">
              ⏹
            </button>
            <button
              onClick={() => skip(SKIP_SECONDS)}
              className="btn-ghost h-8 w-8 !p-0 text-slate-200"
              title={`Forward ${SKIP_SECONDS}s`}
              aria-label="Skip forward"
            >
              ⏩
            </button>
          </div>
          <span>{formatTime(duration)}</span>
        </div>
      </div>
    </div>
  );
}
