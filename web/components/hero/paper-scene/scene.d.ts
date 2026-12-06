export interface LadderSceneRung { rungId: number; bits: number; solver: string | null }
export interface LadderSceneHandle {
  setRunning(v: boolean): void;
  setRungs(rungs: LadderSceneRung[]): void;
  dispose(): void;
}
export function sortRungs<T extends LadderSceneRung>(rungs: T[] | undefined): T[];
export function mountLadderScene(
  stage: HTMLElement,
  opts?: { rungs?: LadderSceneRung[]; reduce?: boolean; onReady?: (() => void) | null },
): LadderSceneHandle;
