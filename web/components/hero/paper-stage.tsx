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
 * The three.js paper ladder. It fades in on blank paper once its first frame is drawn. The SVG ladder is shown
 * only when WebGL is missing or the scene fails.
 */
export function PaperStage({ rungs, className }: { rungs: LadderRung[] | undefined; className?: string }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<SceneHandle | null>(null);
  const rungsRef = useRef(rungs);
  const [ready, setReady] = useState(false);
  // The SVG ladder is only a fallback (no WebGL, or the scene failed). While three.js loads, the paper stays blank
  // and the live scene fades in, so the visitor never sees one ladder swap for another.
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    // Warm the scene chunk at once, before rung data arrives.
    import("./paper-scene/scene.js").catch(() => {});
  }, []);
  const hasRungs = !!rungs;

  useEffect(() => {
    rungsRef.current = rungs;
    if (rungs) sceneRef.current?.setRungs(rungs);
  }, [rungs]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !hasRungs) return;
    if (!webglOK()) {
      setFailed(true);
      return;
    }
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
        stage.querySelector("canvas")?.addEventListener("webglcontextlost", () => { if (!cancelled) { setReady(false); setFailed(true); } });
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
        if (!cancelled) {
          setReady(false);
          setFailed(true);
        }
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
      {failed ? (
        <div className="absolute inset-y-0 right-0 flex w-full items-center justify-center md:w-[52%]">
          <PaperLadder rungs={rungs} className="h-[86%] w-auto max-w-full" />
        </div>
      ) : null}
      <div
        ref={stageRef}
        className={`absolute inset-0 transition-opacity duration-700 ease-out ${ready ? "opacity-100" : "opacity-0"}`}
        aria-hidden="true"
      />
    </div>
  );
}
