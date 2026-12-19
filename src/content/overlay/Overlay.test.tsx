import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Overlay } from './Overlay';

afterEach(() => {
  cleanup();
});

describe('Overlay', () => {
  const regions = [
    {
      id: '111-r1',
      box: { x: 10, y: 20, width: 80, height: 40 },
    },
  ];

  it('positions each region from its pixel box', () => {
    const { container } = render(<Overlay regions={regions} debug={false} />);
    const region = container.querySelector('[data-region-id="111-r1"]');

    expect(region).toBeInstanceOf(HTMLElement);
    expect((region as HTMLElement).style.left).toBe('10px');
    expect((region as HTMLElement).style.top).toBe('20px');
    expect((region as HTMLElement).style.width).toBe('80px');
    expect((region as HTMLElement).style.height).toBe('40px');
    expect(container.textContent).toBe('');
  });

  it('shows the region id when debug is on', () => {
    const { container } = render(<Overlay regions={regions} debug={true} />);

    expect(container.textContent).toBe('111-r1');
  });
});
