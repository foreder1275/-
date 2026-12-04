import type { TabId } from '../types/safety';

export interface NavSnapshot {
  tab: TabId;
  selectedChecklistId: string | null;
}

export type BackAction =
  | { type: 'close-registered-modal' }
  | { type: 'close-save-modal' }
  | { type: 'close-detail-modal' }
  | { type: 'navigate'; target: NavSnapshot; remainingStack: NavSnapshot[] }
  | { type: 'go-checklist-list' }
  | { type: 'go-home' }
  | { type: 'at-root' };

export const ROOT_SNAPSHOT: NavSnapshot = {
  tab: 'diagnosis',
  selectedChecklistId: null,
};

export const EXIT_CONFIRM_WINDOW_MS = 2000;

/**
 * Checks whether two navigation snapshots point to the same in-app screen.
 */
export function isSameSnapshot(a: NavSnapshot, b: NavSnapshot): boolean {
  return (
    a.tab === b.tab && a.selectedChecklistId === b.selectedChecklistId
  );
}

/**
 * Appends the current screen snapshot onto the back stack when moving to a
 * different screen, avoiding consecutive duplicates and capping stack depth.
 */
export function pushNavHistory(
  stack: NavSnapshot[],
  current: NavSnapshot,
  next: NavSnapshot,
  maxDepth = 30
): NavSnapshot[] {
  if (isSameSnapshot(current, next)) {
    return stack;
  }
  const last = stack[stack.length - 1];
  const nextStack =
    last && isSameSnapshot(last, current) ? stack : [...stack, current];
  if (nextStack.length > maxDepth) {
    return nextStack.slice(nextStack.length - maxDepth);
  }
  return nextStack;
}

/**
 * Pops the most recent screen snapshot from the back stack.
 */
export function popNavHistory(stack: NavSnapshot[]): {
  previous: NavSnapshot | null;
  remaining: NavSnapshot[];
} {
  if (stack.length === 0) {
    return { previous: null, remaining: [] };
  }
  const previous = stack[stack.length - 1];
  return {
    previous,
    remaining: stack.slice(0, -1),
  };
}

/**
 * Pure resolver determining what a hardware/browser Back press should do
 * according to modal priority -> history stack -> fallback home -> root exit.
 */
export function resolveBackAction(params: {
  hasRegisteredModal: boolean;
  isSaveModalOpen: boolean;
  hasDetailModal: boolean;
  current: NavSnapshot;
  historyStack: NavSnapshot[];
}): BackAction {
  if (params.hasRegisteredModal) {
    return { type: 'close-registered-modal' };
  }
  if (params.isSaveModalOpen) {
    return { type: 'close-save-modal' };
  }
  if (params.hasDetailModal) {
    return { type: 'close-detail-modal' };
  }

  const { previous, remaining } = popNavHistory(params.historyStack);
  if (previous) {
    return {
      type: 'navigate',
      target: previous,
      remainingStack: remaining,
    };
  }

  if (params.current.tab === 'my_checklists' && params.current.selectedChecklistId) {
    return { type: 'go-checklist-list' };
  }

  if (params.current.tab !== 'diagnosis') {
    return { type: 'go-home' };
  }

  return { type: 'at-root' };
}

/**
 * Determines whether a second Back press at root occurred within the exit
 * confirmation window.
 */
export function shouldConfirmAppExit(
  lastAttemptMs: number | null,
  nowMs: number,
  windowMs = EXIT_CONFIRM_WINDOW_MS
): boolean {
  if (lastAttemptMs === null) return false;
  return nowMs - lastAttemptMs >= 0 && nowMs - lastAttemptMs <= windowMs;
}

// Lightweight LIFO modal back-handler stack for view-owned modals (e.g. PdfPreviewModal)
type ModalBackHandler = () => void;
const modalBackHandlers: ModalBackHandler[] = [];

export function registerBackModalHandler(handler: ModalBackHandler): () => void {
  modalBackHandlers.push(handler);
  return () => {
    const idx = modalBackHandlers.lastIndexOf(handler);
    if (idx >= 0) {
      modalBackHandlers.splice(idx, 1);
    }
  };
}

export function hasRegisteredBackModalHandler(): boolean {
  return modalBackHandlers.length > 0;
}

export function invokeTopBackModalHandler(): boolean {
  const top = modalBackHandlers[modalBackHandlers.length - 1];
  if (!top) return false;
  top();
  return true;
}

declare global {
  interface Window {
    __yemcHandleBack?: () => 'handled' | 'exit';
  }
}
