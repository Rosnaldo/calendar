import React from 'react';
import { render, fireEvent } from '@testing-library/react';
import { useDragScroll } from './useDragScroll';

function Scroller({ onButton }: { onButton: () => void }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const { handlers } = useDragScroll(ref);
  return (
    <div ref={ref} data-testid="scroller" {...handlers}>
      <button onClick={onButton}>botão</button>
    </div>
  );
}

const pointer = (type: string, clientY: number, pointerType = 'mouse') => {
  const ev = new MouseEvent(type, { bubbles: true, cancelable: true, clientY, button: 0 });
  Object.assign(ev, { pointerId: 1, pointerType });
  return ev;
};

describe('useDragScroll', () => {
  it.each(['mouse', 'touch'])('scrolls vertically by dragging (%s)', (pointerType) => {
    const onButton = jest.fn();
    const { getByTestId, getByText } = render(<Scroller onButton={onButton} />);
    const el = getByTestId('scroller');
    el.scrollTop = 100;

    const button = getByText('botão');
    fireEvent(button, pointer('pointerdown', 200, pointerType));
    fireEvent(button, pointer('pointermove', 160, pointerType));
    expect(el.scrollTop).toBe(140); // dragged up 40px: content moves up
    fireEvent(button, pointer('pointermove', 260, pointerType));
    expect(el.scrollTop).toBe(40);
    fireEvent(button, pointer('pointerup', 260, pointerType));

    // The click that ends the drag does not press the button
    fireEvent.click(button);
    expect(onButton).not.toHaveBeenCalled();
  });

  it('a plain click still works', () => {
    const onButton = jest.fn();
    const { getByText } = render(<Scroller onButton={onButton} />);
    const button = getByText('botão');
    fireEvent(button, pointer('pointerdown', 200));
    fireEvent(button, pointer('pointermove', 202));
    fireEvent(button, pointer('pointerup', 202));
    fireEvent.click(button);
    expect(onButton).toHaveBeenCalledTimes(1);
  });
});
