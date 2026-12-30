import React from 'react';

const SLOT = 0.5;
/** Touch movement (px) before the hold ends that makes it a scroll. */
const TOUCH_SLOP = 8;

export interface CreateRange {
  teamId: string;
  startHour: number;
  duration: number;
}

interface Options {
  /** Touch: how long an empty slot is held still before the selection starts. */
  holdMs: number;
  /** The range released; without a duration when it never left the first slot. */
  onSelect: (teamId: string, startHour: number, duration?: number) => void;
}

/** The slot of the team's column at `clientY`, clamped to its first and last ones. */
function slotAt(teamId: string, clientY: number): number | null {
  const cells = Array.from(document.querySelectorAll<HTMLElement>('[data-team-id][data-slot-hour]')).filter(
    (c) => c.dataset.teamId === teamId
  );
  if (!cells.length) return null;
  const cell = cells.find((c) => clientY < c.getBoundingClientRect().bottom) ?? cells[cells.length - 1];
  return Number(cell.dataset.slotHour);
}

/**
 * Press an empty slot of the calendar and drag up or down to choose the hours of a new task.
 * With the mouse it starts at once; a touch must hold still first, so a swipe still scrolls.
 * A plain click is left to the slot's own onClick.
 */
export function useCreateDrag({ holdMs, onSelect }: Options) {
  const [range, setRange] = React.useState<CreateRange | null>(null);
  const cancelRef = React.useRef<(() => void) | null>(null);
  const onSelectRef = React.useRef(onSelect);
  React.useEffect(() => {
    onSelectRef.current = onSelect;
  });
  React.useEffect(() => () => cancelRef.current?.(), []);

  const onPointerDown = (e: React.PointerEvent, teamId: string, slot: number) => {
    if (e.button !== 0) return;
    cancelRef.current?.();

    const { pointerId, clientX, clientY } = e;
    const isTouch = e.pointerType === 'touch';
    let isArmed = !isTouch;
    let current = slot;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const rangeNow = (): CreateRange => ({
      teamId,
      startHour: Math.min(slot, current),
      duration: Math.abs(current - slot) + SLOT,
    });

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      if (!isArmed) {
        if (Math.hypot(ev.clientX - clientX, ev.clientY - clientY) > TOUCH_SLOP) stop();
        return;
      }
      const next = slotAt(teamId, ev.clientY);
      if (next === null || next === current) return;
      current = next;
      setRange(rangeNow());
    };
    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const wasArmed = isArmed;
      stop();
      if (!wasArmed) return;
      const { startHour, duration } = rangeNow();
      if (current !== slot) onSelectRef.current(teamId, startHour, duration);
      // A held touch sends no click
      else if (isTouch) onSelectRef.current(teamId, slot);
    };
    const onCancel = (ev: PointerEvent) => {
      if (ev.pointerId === pointerId) stop();
    };
    // While selecting by touch: no page scroll and no long-press menu.
    const block = (ev: Event) => {
      if (isTouch && isArmed && ev.cancelable) ev.preventDefault();
    };

    const stop = () => {
      clearTimeout(timer);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('touchmove', block);
      window.removeEventListener('contextmenu', block);
      cancelRef.current = null;
      setRange(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('touchmove', block, { passive: false });
    window.addEventListener('contextmenu', block);
    cancelRef.current = stop;

    if (isTouch) {
      timer = setTimeout(() => {
        isArmed = true;
        navigator.vibrate?.(30);
        setRange(rangeNow());
      }, holdMs);
    }
  };

  return { range, onPointerDown };
}
