import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { BoxDiff } from './BoxDiff';

const current = { x: 0.1, y: 0.2, width: 0.3, height: 0.15 };
const suggested = { x: 0.12, y: 0.22, width: 0.4, height: 0.18 };

describe('BoxDiff', () => {
  afterEach(() => {
    cleanup();
  });

  it('draws the current box dashed and the suggested box solid', () => {
    render(<BoxDiff current={current} suggested={suggested} />);

    const frame = screen.getByTestId('box-diff-frame');
    expect(frame.style.aspectRatio).toBe('1 / 1');

    const currentBox = screen.getByTestId('box-diff-current');
    const suggestedBox = screen.getByTestId('box-diff-suggested');
    expect(currentBox.className).toContain('moderation-box-current');
    expect(suggestedBox.className).toContain('moderation-box-suggested');
    expect(currentBox.style.left).toBe('10%');
    expect(suggestedBox.style.width).toBe('40%');
    expect(screen.queryByTestId('box-diff-image')).toBeNull();
  });

  it('draws the artwork image behind the boxes when a URL is given', () => {
    render(
      <BoxDiff
        current={current}
        suggested={suggested}
        imageUrl="https://i.pximg.net/img-master/img/2025/02/13/00/53/08/127177883_p0_master1200.jpg"
      />,
    );
    expect(screen.getByTestId('box-diff-image')).toHaveProperty(
      'src',
      'https://i.pximg.net/img-master/img/2025/02/13/00/53/08/127177883_p0_master1200.jpg',
    );
    expect(
      screen.getByText('Current: x 10%, y 20%, width 30%, height 15%'),
    ).toBeTruthy();
    expect(
      screen.getByText('Suggested: x 12%, y 22%, width 40%, height 18%'),
    ).toBeTruthy();
  });

  it('uses the page aspect ratio when it is known', () => {
    render(
      <BoxDiff current={current} suggested={suggested} aspectRatio={1.5} />,
    );
    expect(screen.getByTestId('box-diff-frame').style.aspectRatio).toBe(
      '1.5 / 1',
    );
  });
});
