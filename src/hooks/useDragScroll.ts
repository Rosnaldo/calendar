import React from 'react';

/** Movement (px) before a press becomes a drag, so taps and clicks still work. */
const DRAG_THRESHOLD = 5;

/**
 * Vertical scrolling by dragging the element, with the mouse or a finger
 * (pointer events cover both). A click that ends a drag is swallowed, so
 * dragging over a button does not press it.
 *
 * Spread the returned handlers on the scrollable element and give it
 * `touch-action: none` so the browser leaves touch moves to these handlers.
 */
export function useDragScroll<T extends HTMLElement>(ref: React.RefObject<T | null>) {
  const drag = React.useRef<{ pointerId: number; startY: number; startScrollTop: number; moved: boolean } | null>(null);
  const [isDragging, setIsDragging] = React.useState(false);

  const onPointerDown = (e: React.PointerEvent<T>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const el = ref.current;
    if (!el) return;
    drag.current = { pointerId: e.pointerId, startY: e.clientY, startScrollTop: el.scrollTop, moved: false };
  };

  const onPointerMove = (e: React.PointerEvent<T>) => {
    const d = drag.current;
    const el = ref.current;
    if (!d || !el || d.pointerId !== e.pointerId) return;
    const dy = e.clientY - d.startY;
    if (!d.moved) {
      if (Math.abs(dy) < DRAG_THRESHOLD) return;
      d.moved = true;
      setIsDragging(true);
      // Capture only once dragging, so a plain click still reaches its target.
      el.setPointerCapture?.(e.pointerId);
    }
    e.preventDefault();
    el.scrollTop = d.startScrollTop - dy;
  };

  const end = (e: React.PointerEvent<T>) => {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    drag.current = null;
    if (!d.moved) return;
    setIsDragging(false);
    ref.current?.releasePointerCapture?.(e.pointerId);
    // Swallow the click the browser sends after the drag ends.
    const swallow = (ev: MouseEvent) => {
      ev.stopPropagation();
      ev.preventDefault();
    };
    window.addEventListener('click', swallow, { capture: true, once: true });
    setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0);
  };

  return {
    isDragging,
    handlers: { onPointerDown, onPointerMove, onPointerUp: end, onPointerCancel: end },
  };
}
