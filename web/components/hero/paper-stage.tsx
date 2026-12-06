"use client";

import { useEffect, useRef, useState } from "react";
import type { LadderRung } from "@/lib/ladder";
import { PaperLadder } from "./paper-ladder";

type SceneHandle = { setRunning(v: boolean): void; setRungs(r: LadderRung[]): void; dispose(): void };

function webglOK() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * The three.js paper ladder. The SVG ladder paints first and stays while three.js loads, on no WebGL and on any
 * error; the live scene fades in over it once its first frame is drawn.
 */
export function PaperStage({ rungs, className }: { rungs: LadderRung[] | undefined; className?: string }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<SceneHandle | null>(null);
  const rungsRef = useRef(rungs);
  const [ready, setReady] = useState(false);
  const hasRungs = !!rungs;

  useEffect(() => {
    rungsRef.current = rungs;
    if (rungs) sceneRef.current?.setRungs(rungs);
  }, [rungs]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !hasRungs || !webglOK()) return;
    let cancelled = false;
    let visible = true;
    let io: IntersectionObserver | null = null;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const sync = () => sceneRef.current?.setRunning(visible && !document.hidden);
    document.addEventListener("visibilitychange", sync);

    (async () => {
      try {
        const mod = await import("./paper-scene/scene.js");
        if (document.fonts?.ready) await document.fonts.ready;
        if (cancelled) return;
        const handle = mod.mountLadderScene(stage, {
          rungs: rungsRef.current ?? [],
          reduce,
          onReady: () => { if (!cancelled) setReady(true); },
        }) as SceneHandle;
        if (cancelled) {
          handle.dispose();
          return;
        }
        sceneRef.current = handle;
        io = new IntersectionObserver((entries) => {
          visible = entries.some((e) => e.isIntersecting);
          sync();
        });
        io.observe(stage);
        sync();
      } catch (err) {
        console.error("paper scene failed, keeping the SVG ladder", err);
        sceneRef.current?.dispose();
        sceneRef.current = null;
        if (!cancelled) setReady(false);
      }
    })();

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", sync);
      io?.disconnect();
      sceneRef.current?.dispose();
      sceneRef.current = null;
      setReady(false);
    };
  }, [hasRungs]);

  return (
    <div className={className}>
      <div
        className={`absolute inset-y-0 right-0 flex w-full items-center justify-center transition-opacity duration-700 md:w-[52%] ${ready ? "opacity-0" : "opacity-100"}`}
        aria-hidden={ready}
      >
        <PaperLadder rungs={rungs} className="h-[86%] w-auto max-w-full" />
      </div>
      <div ref={stageRef} className="absolute inset-0" aria-hidden="true" />
    </div>
  );
}
