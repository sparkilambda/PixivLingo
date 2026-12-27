import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { wilsonLowerBound } from '../../lib/ranking';
import type { Votes } from '../../lib/storage';
import type { TranslationCandidate } from '../../lib/types';
import { Overlay } from './Overlay';
import { removeRequestHost } from './request-host';

afterEach(() => {
  cleanup();
  removeRequestHost();
  document.getElementById('like-bar')?.remove();
});

function mountLikeBar(): HTMLButtonElement {
  const bar = document.createElement('div');
  bar.id = 'like-bar';
  const like = document.createElement('button');
  like.id = 'like';
  like.textContent = 'Like';
  bar.append(like);
  document.body.append(bar);
  return like;
}

const regions = [
  {
    id: '111-r1',
    box: { x: 10, y: 20, width: 80, height: 40 },
    original: 'こんにちは',
  },
];

const candidates: TranslationCandidate[] = [
  {
    id: '111-c-en',
    regionId: '111-r1',
    language: 'en',
    text: 'Hello',
    upvotes: 10,
    downvotes: 0,
    score: wilsonLowerBound(10, 0),
    authorId: 'author-a',
    authorName: 'author-a',
  },
  {
    id: '111-c-pt',
    regionId: '111-r1',
    language: 'pt',
    text: 'Olá',
    upvotes: 8,
    downvotes: 0,
    score: wilsonLowerBound(8, 0),
    authorId: 'author-c',
    authorName: 'author-c',
  },
  {
    id: '111-c-es',
    regionId: '111-r1',
    language: 'es',
    text: 'Hola',
    upvotes: 5,
    downvotes: 0,
    score: wilsonLowerBound(5, 0),
    authorId: 'author-b',
    authorName: 'author-b',
  },
];

function region(): HTMLElement {
  const node = document.querySelector('[data-region-id="111-r1"]');
  if (!(node instanceof HTMLElement)) {
    throw new Error('missing region');
  }
  return node;
}

describe('Overlay', () => {
  it('positions each region from its pixel box', () => {
    const { container } = render(<Overlay regions={regions} />);
    const box = container.querySelector('[data-region-id="111-r1"]');

    expect(box).toBeInstanceOf(HTMLElement);
    if (!(box instanceof HTMLElement)) {
      throw new Error('missing region');
    }
    expect(box.style.left).toBe('10px');
    expect(box.style.top).toBe('20px');
    expect(box.style.width).toBe('80px');
    expect(box.style.height).toBe('40px');
    expect(container.textContent).toBe('');
  });

  it('outlines each region without showing its id', () => {
    const { container } = render(
      <Overlay regions={regions} ui="translation" languages={['en']} />,
    );
    const box = container.querySelector('[data-region-id="111-r1"]');

    expect(box).toBeInstanceOf(HTMLElement);
    if (!(box instanceof HTMLElement)) {
      throw new Error('missing region');
    }
    expect(box.className).toContain('is-outlined');
    expect(container.textContent).toBe('');
    expect(container.textContent).not.toContain('111-r1');
  });

  it('opens a region from the keyboard', () => {
    const onOpen = vi.fn();
    render(
      <Overlay
        regions={regions}
        ui="translation"
        languages={['en']}
        translations={{ '111-r1': candidates }}
        onOpen={onOpen}
        onClose={() => undefined}
        onVote={() => undefined}
      />,
    );

    const box = screen.getByRole('button', {
      name: 'Text region: こんにちは',
    });
    box.focus();
    fireEvent.keyDown(box, { key: 'Enter' });

    expect(onOpen).toHaveBeenCalledWith('111-r1');
  });

  it('shows the picked translation on hover', () => {
    render(
      <Overlay
        regions={regions}
        ui="translation"
        languages={['en']}
        translations={{ '111-r1': candidates }}
      />,
    );

    fireEvent.mouseEnter(region());

    expect(screen.getByRole('tooltip').textContent).toContain('Hello');
  });

  it('shows a preview translation on hover before the full list loads', () => {
    render(
      <Overlay
        regions={[
          {
            ...regions[0]!,
            previews: [{ id: '111-c-en', language: 'en', text: 'Hello' }],
          },
        ]}
        ui="translation"
        languages={['en']}
      />,
    );

    fireEvent.mouseEnter(region());

    expect(screen.getByRole('tooltip').textContent).toContain('Hello');
  });

  it('prefers a loaded candidate list over a stale preview', () => {
    render(
      <Overlay
        regions={[
          {
            ...regions[0]!,
            previews: [{ id: '111-c-en', language: 'en', text: 'Hello' }],
          },
        ]}
        ui="translation"
        languages={['en']}
        translations={{
          '111-r1': [{ ...candidates[0]!, text: 'Hello there' }],
        }}
      />,
    );

    fireEvent.mouseEnter(region());

    expect(screen.getByRole('tooltip').textContent).toContain('Hello there');
  });

  it('shows the original when no listed language is available', () => {
    render(
      <Overlay
        regions={regions}
        ui="translation"
        languages={['en']}
        translations={{
          '111-r1': candidates.filter(
            (candidate) => candidate.language !== 'en',
          ),
        }}
      />,
    );

    fireEvent.mouseEnter(region());

    const tooltip = screen.getByRole('tooltip');
    expect(tooltip.textContent).toContain('Translation unavailable');
    expect(tooltip.textContent).toContain('こんにちは');
  });

  it('lists other translations in language priority order', () => {
    render(
      <Overlay
        regions={regions}
        ui="translation"
        languages={['pt', 'es']}
        translations={{ '111-r1': candidates }}
        openRegionId="111-r1"
        onClose={() => undefined}
        onVote={() => undefined}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Translation details' });
    expect(dialog.textContent).toContain('こんにちは');
    expect(dialog.textContent).toContain('Olá');
    const texts = [
      ...dialog.querySelectorAll('.pixiv-lingo-candidate-text'),
    ].map((node) => node.textContent);
    expect(texts).toEqual(['Olá', 'Hola', 'Hello']);
    expect(dialog.querySelectorAll('.pixiv-lingo-language-tag')).toHaveLength(
      3,
    );
    expect(dialog.textContent).toContain('Español');
    expect(dialog.textContent).toContain('English');
    const shownUpvote = dialog.querySelector(
      '.pixiv-lingo-shown [aria-label="Upvote"]',
    );
    expect(shownUpvote?.textContent).toContain('8');
  });

  it('paginates candidates with the shown translation first', () => {
    const many: TranslationCandidate[] = [
      ...candidates,
      {
        id: '111-c-en-b',
        regionId: '111-r1',
        language: 'en',
        text: 'Hi',
        upvotes: 2,
        downvotes: 0,
        score: wilsonLowerBound(2, 0),
        authorId: 'author-d',
        authorName: 'author-d',
      },
      {
        id: '111-c-en-c',
        regionId: '111-r1',
        language: 'en',
        text: 'Hey',
        upvotes: 1,
        downvotes: 0,
        score: wilsonLowerBound(1, 0),
        authorId: 'author-e',
        authorName: 'author-e',
      },
    ];

    render(
      <Overlay
        regions={regions}
        ui="translation"
        languages={['pt', 'es']}
        translations={{ '111-r1': many }}
        openRegionId="111-r1"
        onClose={() => undefined}
        onVote={() => undefined}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Translation details' });
    const texts = () =>
      [...dialog.querySelectorAll('.pixiv-lingo-candidate-text')].map(
        (node) => node.textContent,
      );

    expect(texts()).toEqual(['Olá', 'Hola', 'Hello']);
    expect(dialog.textContent).toContain('Page 1 of 2');
    expect(screen.getByRole('button', { name: 'Previous' })).toHaveProperty(
      'disabled',
      true,
    );
    expect(screen.getByRole('button', { name: 'Next' })).toHaveProperty(
      'disabled',
      false,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(texts()).toEqual(['Hi', 'Hey']);
    expect(dialog.textContent).toContain('Page 2 of 2');
    expect(screen.getByRole('button', { name: 'Previous' })).toHaveProperty(
      'disabled',
      false,
    );
    expect(screen.getByRole('button', { name: 'Next' })).toHaveProperty(
      'disabled',
      true,
    );
  });

  it('toggles a vote from the panel', () => {
    const onVote = vi.fn();

    function Harness() {
      const [votes, setVotes] = useState<Votes>({});
      return (
        <Overlay
          regions={regions}
          ui="translation"
          languages={['en']}
          translations={{ '111-r1': candidates }}
          votes={votes}
          openRegionId="111-r1"
          onClose={() => undefined}
          onVote={(candidateId, value) => {
            onVote(candidateId, value);
            setVotes((current) => {
              const next = { ...current };
              if (value === null) {
                delete next[candidateId];
              } else {
                next[candidateId] = value;
              }
              return next;
            });
          }}
        />
      );
    }

    render(<Harness />);

    const shown = document.querySelector(
      '.pixiv-lingo-shown [aria-label="Upvote"]',
    );
    if (!(shown instanceof HTMLElement)) {
      throw new Error('missing upvote');
    }

    fireEvent.click(shown);
    expect(onVote).toHaveBeenCalledWith('111-c-en', 1);
    expect(shown.getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(shown);
    expect(onVote).toHaveBeenCalledWith('111-c-en', null);
    expect(shown.getAttribute('aria-pressed')).toBe('false');
  });

  it('shows vote counts on the thumbs buttons', () => {
    render(
      <Overlay
        regions={regions}
        ui="translation"
        languages={['en']}
        translations={{ '111-r1': candidates }}
        votes={{ '111-c-en': 1 }}
        openRegionId="111-r1"
        onClose={() => undefined}
        onVote={() => undefined}
      />,
    );

    const shown = document.querySelector('.pixiv-lingo-shown');
    const upvote = shown?.querySelector('[aria-label="Upvote"]');
    const downvote = shown?.querySelector('[aria-label="Downvote"]');
    expect(upvote?.textContent).toContain('10');
    expect(downvote?.textContent).toContain('0');
    expect(upvote?.getAttribute('aria-pressed')).toBe('true');
    expect(downvote?.getAttribute('aria-pressed')).toBe('false');
    expect(upvote?.getAttribute('aria-describedby')).toBeTruthy();
    expect(downvote?.getAttribute('aria-describedby')).toBeTruthy();
  });

  it('disables votes on a locked candidate', () => {
    render(
      <Overlay
        regions={regions}
        ui="translation"
        languages={['en']}
        translations={{ '111-r1': candidates }}
        lockedCandidateIds={['111-c-en']}
        openRegionId="111-r1"
        onClose={() => undefined}
        onVote={() => undefined}
      />,
    );

    const upvote = document.querySelector(
      '.pixiv-lingo-shown [aria-label="Upvote"]',
    );
    expect(upvote).toBeInstanceOf(HTMLButtonElement);
    expect(upvote).toHaveProperty('disabled', true);
  });

  it('does not show a tooltip or panel when interaction is off', () => {
    const onOpen = vi.fn();
    render(
      <Overlay
        regions={regions}
        ui="none"
        languages={['en']}
        translations={{ '111-r1': candidates }}
        onOpen={onOpen}
      />,
    );

    fireEvent.mouseEnter(region());
    fireEvent.click(region());

    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('does not show a tooltip on hover in Study', () => {
    const onHover = vi.fn();
    render(
      <Overlay
        regions={regions}
        ui="study"
        languages={['en']}
        translations={{ '111-r1': candidates }}
        onHover={onHover}
      />,
    );

    fireEvent.mouseEnter(region());

    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(onHover).not.toHaveBeenCalled();
  });

  it('opens the word-order game on click in Study', () => {
    render(
      <Overlay
        regions={regions}
        ui="study"
        languages={['en']}
        translations={{
          '111-r1': [{ ...candidates[0]!, text: 'Hello there' }],
        }}
        openRegionId="111-r1"
        onClose={() => undefined}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Word order game' });
    expect(dialog.textContent).toContain('こんにちは');
    expect(dialog.textContent).toContain('Hello');
    expect(dialog.textContent).toContain('Your sentence');
    expect(dialog.textContent).toContain('Word bank');
    expect(dialog.textContent).toContain(
      'Tap words below to build the sentence',
    );
    expect(dialog.textContent).not.toContain('Olá');
    expect(dialog.querySelector('[aria-label="Upvote"]')).toBeNull();
    expect(
      screen.queryByRole('dialog', { name: 'Translation details' }),
    ).toBeNull();
  });

  it('shows the request count beside Like', () => {
    const like = mountLikeBar();
    const onOpenRequest = vi.fn();
    render(
      <Overlay
        regions={regions}
        ui="translation"
        languages={['en']}
        pages={[{ pageIndex: 0, box: { x: 0, y: 0, width: 400, height: 400 } }]}
        artworkLike={{
          element: like,
          color: 'rgb(245, 245, 245)',
        }}
        requestLanguage="en"
        requestCount={3}
        onStartDraw={() => undefined}
        onCancelDraw={() => undefined}
        onOpenRequest={onOpenRequest}
      />,
    );

    const addRegion = screen.getByRole('button', { name: 'Add region' });
    const host = document.querySelector('pixiv-lingo-request');
    const button = host?.shadowRoot?.querySelector('.pixiv-lingo-request');
    if (!(button instanceof HTMLButtonElement)) {
      throw new Error('request button is missing from the Like bar');
    }
    expect(addRegion.parentElement).not.toBe(button.parentElement);
    expect(host?.nextElementSibling).toBe(like);
    expect(host?.parentElement?.id).toBe('like-bar');
    expect(button.className).toContain('is-bar');
    expect(button.textContent).toContain('「English」');
    expect(button.textContent).toContain('3');
    fireEvent.click(button);
    expect(onOpenRequest).toHaveBeenCalledOnce();
  });

  it('keeps the same request host across overlay updates', () => {
    const like = mountLikeBar();
    const props = {
      regions,
      ui: 'translation' as const,
      languages: ['en'] as const,
      pages: [{ pageIndex: 0, box: { x: 0, y: 0, width: 400, height: 400 } }],
      artworkLike: {
        element: like,
        color: 'rgb(245, 245, 245)',
      },
      requestLanguage: 'en' as const,
      onStartDraw: () => undefined,
      onCancelDraw: () => undefined,
      onOpenRequest: () => undefined,
    };
    const { rerender } = render(<Overlay {...props} requestCount={3} />);
    const host = document.querySelector('pixiv-lingo-request');
    expect(host?.nextElementSibling).toBe(like);

    rerender(<Overlay {...props} requestCount={4} />);
    expect(document.querySelector('pixiv-lingo-request')).toBe(host);
    expect(host?.nextElementSibling).toBe(like);
  });

  it('hides the request control when the Like bar is missing', () => {
    render(
      <Overlay
        regions={regions}
        ui="translation"
        pages={[{ pageIndex: 0, box: { x: 0, y: 0, width: 400, height: 400 } }]}
        requestLanguage="en"
        requestCount={3}
        onStartDraw={() => undefined}
        onCancelDraw={() => undefined}
        onOpenRequest={() => undefined}
      />,
    );

    expect(
      screen.queryByRole('button', { name: /Request translation/ }),
    ).toBeNull();
  });

  it('shows the sign-in message next to the request button', () => {
    const like = mountLikeBar();
    render(
      <Overlay
        regions={regions}
        ui="translation"
        pages={[{ pageIndex: 0, box: { x: 0, y: 0, width: 400, height: 400 } }]}
        artworkLike={{
          element: like,
          color: 'rgb(245, 245, 245)',
        }}
        requestLanguage="en"
        requestCount={3}
        requestMessage="Sign in from the popup to request a translation."
        onStartDraw={() => undefined}
        onCancelDraw={() => undefined}
        onOpenRequest={() => undefined}
      />,
    );

    expect(
      screen.getByText('Sign in from the popup to request a translation.'),
    ).toBeTruthy();
  });

  it('keeps the request control while the region editor is open', () => {
    const like = mountLikeBar();
    render(
      <Overlay
        regions={regions}
        ui="translation"
        drawing
        pages={[{ pageIndex: 0, box: { x: 0, y: 0, width: 400, height: 400 } }]}
        artworkLike={{
          element: like,
          color: 'rgb(245, 245, 245)',
        }}
        requestLanguage="en"
        requestCount={3}
        onStartDraw={() => undefined}
        onCancelDraw={() => undefined}
        onEditorChange={() => undefined}
        onOpenRequest={() => undefined}
      />,
    );

    const host = document.querySelector('pixiv-lingo-request');
    const button = host?.shadowRoot?.querySelector('.pixiv-lingo-request');
    expect(button).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
  });

  it('draws nothing for the request control when the overlay is idle', () => {
    render(
      <Overlay
        regions={regions}
        ui="none"
        pages={[{ pageIndex: 0, box: { x: 0, y: 0, width: 400, height: 400 } }]}
        requestLanguage="en"
        requestCount={3}
        onStartDraw={() => undefined}
        onCancelDraw={() => undefined}
        onOpenRequest={() => undefined}
      />,
    );

    expect(
      screen.queryByRole('button', { name: /Request translation/ }),
    ).toBeNull();
  });

  it('arms draw mode from the Add region button', () => {
    const onStartDraw = vi.fn();
    render(
      <Overlay
        regions={regions}
        ui="translation"
        pages={[{ pageIndex: 0, box: { x: 0, y: 0, width: 400, height: 400 } }]}
        onStartDraw={onStartDraw}
        onCancelDraw={() => undefined}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Add region' }));
    expect(onStartDraw).toHaveBeenCalledOnce();
  });

  it('shows the draw layer while drawing', () => {
    render(
      <Overlay
        regions={regions}
        ui="study"
        drawing
        pages={[{ pageIndex: 0, box: { x: 0, y: 0, width: 400, height: 400 } }]}
        onStartDraw={() => undefined}
        onCancelDraw={() => undefined}
        onEditorChange={() => undefined}
      />,
    );

    expect(screen.getByTestId('draw-layer')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
  });

  it('requires the original text for a new region', () => {
    const onSubmit = vi.fn();
    render(
      <Overlay
        regions={regions}
        ui="translation"
        languages={['en']}
        pages={[{ pageIndex: 0, box: { x: 0, y: 0, width: 400, height: 400 } }]}
        drawing
        editor={{
          target: { kind: 'new' },
          draft: {
            pageIndex: 0,
            box: { x: 0.05, y: 0.05, width: 0.2, height: 0.1 },
          },
        }}
        onSubmit={onSubmit}
        onEditorChange={() => undefined}
        onCancelDraw={() => undefined}
      />,
    );

    expect(screen.queryByLabelText('Translation')).toBeNull();
    expect(screen.queryByLabelText('Language')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(screen.getByText('Enter the original text.')).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Original text'), {
      target: { value: 'こんにちは' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(onSubmit).toHaveBeenCalledWith({
      original: 'こんにちは',
      language: 'en',
      text: '',
    });
  });

  it('submits a multiline original for a new region', () => {
    const onSubmit = vi.fn();
    render(
      <Overlay
        regions={regions}
        ui="translation"
        languages={['en']}
        pages={[{ pageIndex: 0, box: { x: 0, y: 0, width: 400, height: 400 } }]}
        drawing
        editor={{
          target: { kind: 'new' },
          draft: {
            pageIndex: 0,
            box: { x: 0.05, y: 0.05, width: 0.2, height: 0.1 },
          },
        }}
        onSubmit={onSubmit}
        onEditorChange={() => undefined}
        onCancelDraw={() => undefined}
      />,
    );

    fireEvent.change(screen.getByLabelText('Original text'), {
      target: { value: 'こんにちは\n世界' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(onSubmit).toHaveBeenCalledWith({
      original: 'こんにちは\n世界',
      language: 'en',
      text: '',
    });
  });

  it('shows line breaks in the original and translation', () => {
    render(
      <Overlay
        regions={[{ ...regions[0]!, original: 'こん\nにちは' }]}
        ui="translation"
        languages={['en']}
        translations={{
          '111-r1': [{ ...candidates[0]!, text: 'Hello\nthere' }],
        }}
        openRegionId="111-r1"
        onClose={() => undefined}
        onVote={() => undefined}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Translation details' });
    expect(dialog.querySelector('.pixiv-lingo-original')?.textContent).toBe(
      'こん\nにちは',
    );
    expect(
      dialog.querySelector('.pixiv-lingo-candidate-text')?.textContent,
    ).toBe('Hello\nthere');
  });

  it('keeps arrow keys inside the new region editor', () => {
    const onPageKey = vi.fn();
    document.addEventListener('keydown', onPageKey);
    render(
      <Overlay
        regions={regions}
        ui="translation"
        languages={['en']}
        pages={[{ pageIndex: 0, box: { x: 0, y: 0, width: 400, height: 400 } }]}
        drawing
        editor={{
          target: { kind: 'new' },
          draft: {
            pageIndex: 0,
            box: { x: 0.05, y: 0.05, width: 0.2, height: 0.1 },
          },
        }}
        onSubmit={() => undefined}
        onEditorChange={() => undefined}
        onCancelDraw={() => undefined}
      />,
    );

    fireEvent.keyDown(screen.getByLabelText('Original text'), {
      key: 'ArrowLeft',
    });
    fireEvent.keyDown(screen.getByLabelText('Original text'), {
      key: 'ArrowDown',
    });

    expect(onPageKey).not.toHaveBeenCalled();
    document.removeEventListener('keydown', onPageKey);
  });

  it('moves the new region form when the page box changes', () => {
    const { rerender } = render(
      <Overlay
        regions={regions}
        ui="translation"
        languages={['en']}
        pages={[
          { pageIndex: 0, box: { x: 0, y: 100, width: 400, height: 400 } },
        ]}
        drawing
        editor={{
          target: { kind: 'new' },
          draft: {
            pageIndex: 0,
            box: { x: 0.1, y: 0.2, width: 0.2, height: 0.1 },
          },
        }}
        onSubmit={() => undefined}
        onEditorChange={() => undefined}
        onCancelDraw={() => undefined}
      />,
    );

    const form = screen.getByRole('form', { name: 'Add region' });
    expect(form.style.top).toBe('220px');

    rerender(
      <Overlay
        regions={regions}
        ui="translation"
        languages={['en']}
        pages={[
          { pageIndex: 0, box: { x: 0, y: 40, width: 400, height: 400 } },
        ]}
        drawing
        editor={{
          target: { kind: 'new' },
          draft: {
            pageIndex: 0,
            box: { x: 0.1, y: 0.2, width: 0.2, height: 0.1 },
          },
        }}
        onSubmit={() => undefined}
        onEditorChange={() => undefined}
        onCancelDraw={() => undefined}
      />,
    );

    expect(screen.getByRole('form', { name: 'Add region' }).style.top).toBe(
      '160px',
    );
  });

  it('offers Add translation in the Translation panel', () => {
    const onAddTranslation = vi.fn();
    render(
      <Overlay
        regions={regions}
        ui="translation"
        languages={['en']}
        translations={{ '111-r1': candidates }}
        openRegionId="111-r1"
        onClose={() => undefined}
        onVote={() => undefined}
        onAddTranslation={onAddTranslation}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Add translation' }));
    expect(onAddTranslation).toHaveBeenCalledWith('111-r1');
  });

  it('offers Add translation in the Study panel without listing other translations', () => {
    const onAddTranslation = vi.fn();
    render(
      <Overlay
        regions={regions}
        ui="study"
        languages={['en']}
        translations={{ '111-r1': candidates }}
        openRegionId="111-r1"
        onClose={() => undefined}
        onAddTranslation={onAddTranslation}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Word order game' });
    expect(dialog.textContent).not.toContain('Olá');
    fireEvent.click(screen.getByRole('button', { name: 'Add translation' }));
    expect(onAddTranslation).toHaveBeenCalledWith('111-r1');
  });

  it('shows punctuation on the Study answer and not in the bank', () => {
    const sentence: TranslationCandidate[] = [
      {
        id: '333-c-r1-en',
        regionId: '111-r1',
        language: 'en',
        text: 'Good morning, the weather is nice today',
        upvotes: 7,
        downvotes: 0,
        score: wilsonLowerBound(7, 0),
        authorId: 'author-a',
        authorName: 'author-a',
      },
    ];

    render(
      <Overlay
        regions={regions}
        ui="study"
        languages={['en']}
        translations={{ '111-r1': sentence }}
        openRegionId="111-r1"
        onClose={() => undefined}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Word order game' });
    const bank = dialog.querySelector('[aria-label="Word bank"]');
    const answer = dialog.querySelector('[aria-label="Your sentence"]');
    if (!(bank instanceof HTMLElement) || !(answer instanceof HTMLElement)) {
      throw new Error('missing study bank or answer');
    }

    expect(bank.textContent).toContain('morning');
    expect(bank.textContent).not.toContain('morning,');

    const morning = [...bank.querySelectorAll('button')].find(
      (button) => button.textContent === 'morning',
    );
    if (!(morning instanceof HTMLElement)) {
      throw new Error('missing morning tile');
    }
    fireEvent.click(morning);

    expect(answer.textContent).toContain('morning,');
  });

  it('keeps line breaks when Study shows the answer', () => {
    render(
      <Overlay
        regions={regions}
        ui="study"
        languages={['en']}
        translations={{
          '111-r1': [{ ...candidates[0]!, text: 'Hello\nthere' }],
        }}
        openRegionId="111-r1"
        onClose={() => undefined}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Word order game' });
    const bank = dialog.querySelector('[aria-label="Word bank"]');
    if (!(bank instanceof HTMLElement)) {
      throw new Error('missing study bank');
    }
    const hello = [...bank.querySelectorAll('button')].find(
      (button) => button.textContent === 'Hello',
    );
    if (!(hello instanceof HTMLElement)) {
      throw new Error('missing Hello tile');
    }
    fireEvent.click(hello);
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    fireEvent.click(screen.getByRole('button', { name: 'Show answer' }));

    expect(dialog.querySelector('.pixiv-lingo-study-answer')?.textContent).toBe(
      'Hello\nthere',
    );
  });

  it('deletes an allowed candidate after Confirm delete', () => {
    const onDeleteCandidate = vi.fn();
    const own: TranslationCandidate[] = [
      { ...candidates[0]!, id: 'mock-c-1', authorId: 'you', text: 'Mine' },
    ];
    render(
      <Overlay
        regions={[{ ...regions[0]!, authorId: 'you' }]}
        ui="translation"
        languages={['en']}
        translations={{ '111-r1': own }}
        openRegionId="111-r1"
        viewer={{ userId: null, role: 'user', source: 'mock' }}
        onClose={() => undefined}
        onVote={() => undefined}
        onDeleteCandidate={onDeleteCandidate}
        onDeleteRegion={() => undefined}
      />,
    );

    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0]!);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm delete' }));
    expect(onDeleteCandidate).toHaveBeenCalledWith('mock-c-1');
  });

  it("reports a translation that is not the viewer's own", () => {
    const onReportCandidate = vi.fn();
    render(
      <Overlay
        regions={regions}
        ui="translation"
        languages={['en']}
        translations={{ '111-r1': candidates }}
        openRegionId="111-r1"
        viewer={{ userId: 'user-2', role: 'user', source: 'remote' }}
        onClose={() => undefined}
        onVote={() => undefined}
        onReportCandidate={onReportCandidate}
      />,
    );

    fireEvent.click(screen.getAllByRole('button', { name: 'Report' })[0]!);
    fireEvent.change(screen.getByLabelText('Reason'), {
      target: { value: 'spam' },
    });
    fireEvent.change(screen.getByLabelText('Note'), {
      target: { value: 'bot' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(onReportCandidate).toHaveBeenCalledWith('111-c-en', 'spam', 'bot');
  });

  it("hides Report on the viewer's own translation and in Study", () => {
    render(
      <Overlay
        regions={[{ ...regions[0]!, authorId: 'you' }]}
        ui="translation"
        languages={['en']}
        translations={{
          '111-r1': [
            {
              ...candidates[0]!,
              id: 'mock-c-1',
              authorId: 'you',
              text: 'Mine',
            },
          ],
        }}
        openRegionId="111-r1"
        viewer={{ userId: null, role: 'user', source: 'mock' }}
        onClose={() => undefined}
        onVote={() => undefined}
        onReportCandidate={() => undefined}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Report' })).toBeNull();
  });

  it('shows the author display name on a candidate card', () => {
    render(
      <Overlay
        regions={regions}
        ui="translation"
        languages={['en']}
        translations={{
          '111-r1': [{ ...candidates[0]!, authorName: 'Public Name' }],
        }}
        openRegionId="111-r1"
        onClose={() => undefined}
        onVote={() => undefined}
      />,
    );

    expect(screen.getByText('Public Name')).toBeTruthy();
    expect(screen.queryByText('author-a')).toBeNull();
  });

  it('lets a moderator open the region editor', () => {
    const onEditRegion = vi.fn();
    render(
      <Overlay
        regions={regions}
        ui="translation"
        languages={['en']}
        translations={{ '111-r1': [candidates[0]!] }}
        openRegionId="111-r1"
        viewer={{ userId: 'mod-1', role: 'moderator', source: 'remote' }}
        onClose={() => undefined}
        onVote={() => undefined}
        onEditRegion={onEditRegion}
        onDeleteRegion={() => undefined}
      />,
    );

    expect(
      screen
        .getByRole('dialog', { name: 'Translation details' })
        .querySelector('.pixiv-lingo-panel-header')
        ?.querySelector('[aria-label="Close"]'),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(onEditRegion).toHaveBeenCalledWith('111-r1');
  });

  it('lets an author edit a region that has no translations', () => {
    render(
      <Overlay
        regions={[{ ...regions[0]!, authorId: 'user-1' }]}
        ui="translation"
        languages={['en']}
        translations={{ '111-r1': [] }}
        openRegionId="111-r1"
        viewer={{ userId: 'user-1', role: 'user', source: 'remote' }}
        onClose={() => undefined}
        onVote={() => undefined}
        onEditRegion={() => undefined}
      />,
    );

    expect(screen.getByRole('button', { name: 'Edit' })).toBeTruthy();
  });

  it('offers Suggest edit when the viewer cannot edit the region', () => {
    const onSuggestEdit = vi.fn();
    render(
      <Overlay
        regions={[{ ...regions[0]!, authorId: 'user-1' }]}
        ui="translation"
        languages={['en']}
        translations={{ '111-r1': [candidates[0]!] }}
        openRegionId="111-r1"
        viewer={{ userId: 'user-2', role: 'user', source: 'remote' }}
        onClose={() => undefined}
        onVote={() => undefined}
        onEditRegion={() => undefined}
        onSuggestEdit={onSuggestEdit}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Suggest edit' }));
    expect(onSuggestEdit).toHaveBeenCalledWith('111-r1');
  });

  it('opens the region editor in suggest mode', () => {
    const onSendSuggestion = vi.fn();
    render(
      <Overlay
        regions={regions}
        ui="translation"
        drawing
        pages={[{ pageIndex: 0, box: { x: 0, y: 0, width: 400, height: 400 } }]}
        editor={{
          target: { kind: 'suggest', regionId: '111-r1' },
          draft: {
            pageIndex: 0,
            box: { x: 0.025, y: 0.05, width: 0.2, height: 0.1 },
          },
        }}
        onSendSuggestion={onSendSuggestion}
        onEditorChange={() => undefined}
        onCancelDraw={() => undefined}
      />,
    );

    const form = screen.getByRole('form', { name: 'Suggest an edit' });
    expect(form).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Send suggestion' }),
    ).toHaveProperty('disabled', true);
    fireEvent.change(screen.getByLabelText('Original text'), {
      target: { value: 'やあ' },
    });
    fireEvent.change(screen.getByLabelText('Note'), {
      target: { value: 'box is off' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send suggestion' }));
    expect(onSendSuggestion).toHaveBeenCalledWith('やあ', 'box is off');
  });

  it('hides Edit from a signed-in user who is not the author', () => {
    render(
      <Overlay
        regions={[{ ...regions[0]!, authorId: 'user-1' }]}
        ui="translation"
        languages={['en']}
        translations={{ '111-r1': [candidates[0]!] }}
        openRegionId="111-r1"
        viewer={{ userId: 'user-2', role: 'user', source: 'remote' }}
        onClose={() => undefined}
        onVote={() => undefined}
        onEditRegion={() => undefined}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
  });

  it('hides Edit from the author after a translation exists', () => {
    render(
      <Overlay
        regions={[{ ...regions[0]!, authorId: 'user-1' }]}
        ui="translation"
        languages={['en']}
        translations={{ '111-r1': [candidates[0]!] }}
        openRegionId="111-r1"
        viewer={{ userId: 'user-1', role: 'user', source: 'remote' }}
        onClose={() => undefined}
        onVote={() => undefined}
        onEditRegion={() => undefined}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
  });

  it('lets a signed-out viewer open a candidate author profile', () => {
    const onOpenProfile = vi.fn();
    render(
      <Overlay
        regions={regions}
        ui="translation"
        languages={['en']}
        translations={{ '111-r1': [candidates[0]!] }}
        openRegionId="111-r1"
        viewer={{ userId: null, role: 'user', source: 'remote' }}
        onClose={() => undefined}
        onVote={() => undefined}
        onOpenProfile={onOpenProfile}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Open profile of author-a' }),
    );
    expect(onOpenProfile).toHaveBeenCalledWith('author-a');
  });

  it('lets a signed-in viewer open a candidate author profile', () => {
    const onOpenProfile = vi.fn();
    render(
      <Overlay
        regions={regions}
        ui="translation"
        languages={['en']}
        translations={{ '111-r1': [candidates[0]!] }}
        openRegionId="111-r1"
        viewer={{ userId: 'user-2', role: 'user', source: 'remote' }}
        onClose={() => undefined}
        onVote={() => undefined}
        onOpenProfile={onOpenProfile}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Open profile of author-a' }),
    );
    expect(onOpenProfile).toHaveBeenCalledWith('author-a');
  });

  it('shows a vote error inside the card that caused it', () => {
    render(
      <Overlay
        regions={regions}
        ui="translation"
        languages={['en']}
        translations={{ '111-r1': candidates }}
        openRegionId="111-r1"
        panelMessage={{
          targetId: '111-c-en',
          tone: 'error',
          text: 'Sign in from the popup to vote.',
        }}
        onClose={() => undefined}
        onVote={() => undefined}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Translation details' });
    const target = dialog.querySelector('[data-candidate-id="111-c-en"]');
    const other = dialog.querySelector('[data-candidate-id="111-c-pt"]');
    expect(target?.textContent).toContain('Sign in from the popup to vote.');
    expect(other?.textContent).not.toContain('Sign in from the popup to vote.');
    expect(
      dialog.querySelector('.pixiv-lingo-panel-header')?.nextElementSibling
        ?.textContent,
    ).not.toBe('Sign in from the popup to vote.');
  });

  it('shows a region delete error under the panel header', () => {
    render(
      <Overlay
        regions={regions}
        ui="translation"
        languages={['en']}
        translations={{ '111-r1': candidates }}
        openRegionId="111-r1"
        panelMessage={{
          targetId: 'region',
          tone: 'error',
          text: 'Delete the translations on this region first.',
        }}
        onClose={() => undefined}
        onVote={() => undefined}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Translation details' });
    const header = dialog.querySelector('.pixiv-lingo-panel-header');
    expect(header?.querySelector('[aria-label="Close"]')).toBeTruthy();
    expect(header?.nextElementSibling?.textContent).toBe(
      'Delete the translations on this region first.',
    );
    expect(
      dialog.querySelector('[data-candidate-id="111-c-en"]')?.textContent,
    ).not.toContain('Delete the translations on this region first.');
  });

  it('does not offer delete or moderator actions in Study', () => {
    render(
      <Overlay
        regions={[{ ...regions[0]!, authorId: 'you' }]}
        ui="study"
        languages={['en']}
        translations={{
          '111-r1': [
            ...candidates,
            {
              id: 'mock-c-own',
              regionId: '111-r1',
              language: 'en',
              text: 'Mine',
              upvotes: 0,
              downvotes: 0,
              score: 0,
              authorId: 'you',
              authorName: 'you',
            },
          ],
        }}
        openRegionId="111-r1"
        viewer={{ userId: null, role: 'moderator', source: 'remote' }}
        onClose={() => undefined}
        onDeleteCandidate={() => undefined}
        onDeleteRegion={() => undefined}
        onOpenProfile={() => undefined}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Word order game' });
    expect(dialog.textContent).not.toContain('Mine');
    expect(dialog.textContent).not.toContain('Olá');
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Report' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Ban' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Time out 1 day' })).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Open profile of author-a' }),
    ).toBeNull();
  });

  it('moves focus into the panel and back to the region', () => {
    function Harness() {
      const [openRegionId, setOpenRegionId] = useState<string | null>(null);
      return (
        <Overlay
          regions={regions}
          ui="translation"
          languages={['en']}
          translations={{ '111-r1': candidates }}
          openRegionId={openRegionId}
          onOpen={setOpenRegionId}
          onClose={() => {
            setOpenRegionId(null);
          }}
          onVote={() => undefined}
        />
      );
    }

    render(<Harness />);
    const box = screen.getByRole('button', {
      name: 'Text region: こんにちは',
    });
    box.focus();
    fireEvent.click(box);

    const dialog = screen.getByRole('dialog', { name: 'Translation details' });
    expect(document.activeElement).toBe(dialog);

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(document.activeElement).toBe(box);
  });

  it('cancels an in-progress draw on pointercancel', () => {
    const onEditorChange = vi.fn();
    render(
      <Overlay
        regions={regions}
        ui="translation"
        drawing
        pages={[{ pageIndex: 0, box: { x: 0, y: 0, width: 400, height: 400 } }]}
        onStartDraw={() => undefined}
        onCancelDraw={() => undefined}
        onEditorChange={onEditorChange}
      />,
    );

    const layer = screen.getByTestId('draw-layer');
    fireEvent.pointerDown(layer, {
      pointerId: 1,
      clientX: 40,
      clientY: 40,
    });
    fireEvent.pointerMove(layer, {
      pointerId: 1,
      clientX: 120,
      clientY: 120,
    });
    fireEvent.pointerCancel(layer, { pointerId: 1 });
    fireEvent.pointerUp(layer, {
      pointerId: 1,
      clientX: 120,
      clientY: 120,
    });

    expect(onEditorChange).not.toHaveBeenCalled();
  });

  it('hides the editor form during a redraw and keeps typed text', () => {
    render(
      <Overlay
        regions={regions}
        ui="translation"
        languages={['en']}
        drawing
        pages={[{ pageIndex: 0, box: { x: 0, y: 0, width: 400, height: 400 } }]}
        editor={{
          target: { kind: 'new' },
          draft: {
            pageIndex: 0,
            box: { x: 0.1, y: 0.1, width: 0.2, height: 0.2 },
          },
        }}
        onSubmit={() => undefined}
        onEditorChange={() => undefined}
        onCancelDraw={() => undefined}
      />,
    );

    const field = screen.getByLabelText('Original text');
    fireEvent.change(field, { target: { value: 'こんにちは' } });
    const layer = screen.getByTestId('draw-layer');
    fireEvent.pointerDown(layer, {
      pointerId: 1,
      clientX: 300,
      clientY: 300,
    });
    expect(
      screen.getByRole('form', { name: 'Add region', hidden: true }),
    ).toBeTruthy();
    expect(
      screen
        .getByRole('form', { name: 'Add region', hidden: true })
        .closest('[hidden]'),
    ).toBeTruthy();
    fireEvent.pointerUp(layer, {
      pointerId: 1,
      clientX: 360,
      clientY: 360,
    });
    const restored = screen.getByLabelText('Original text');
    expect(restored).toBeInstanceOf(HTMLTextAreaElement);
    if (!(restored instanceof HTMLTextAreaElement)) {
      throw new Error('missing original text');
    }
    expect(restored.value).toBe('こんにちは');
  });

  it('hides the editor form during a handle resize and a move', () => {
    render(
      <Overlay
        regions={regions}
        ui="translation"
        languages={['en']}
        drawing
        pages={[{ pageIndex: 0, box: { x: 0, y: 0, width: 400, height: 400 } }]}
        editor={{
          target: { kind: 'new' },
          draft: {
            pageIndex: 0,
            box: { x: 0.1, y: 0.1, width: 0.2, height: 0.2 },
          },
        }}
        onSubmit={() => undefined}
        onEditorChange={() => undefined}
        onCancelDraw={() => undefined}
      />,
    );

    const layer = screen.getByTestId('draw-layer');
    const handle = screen.getByTestId('handle-se');
    fireEvent.pointerDown(handle, {
      pointerId: 1,
      clientX: 120,
      clientY: 120,
    });
    expect(
      screen
        .getByRole('form', { name: 'Add region', hidden: true })
        .closest('[hidden]'),
    ).toBeTruthy();
    fireEvent.pointerUp(layer, {
      pointerId: 1,
      clientX: 140,
      clientY: 140,
    });
    expect(screen.getByRole('form', { name: 'Add region' })).toBeTruthy();

    fireEvent.pointerDown(layer, {
      pointerId: 1,
      clientX: 80,
      clientY: 80,
    });
    expect(
      screen
        .getByRole('form', { name: 'Add region', hidden: true })
        .closest('[hidden]'),
    ).toBeTruthy();
    fireEvent.pointerUp(layer, {
      pointerId: 1,
      clientX: 90,
      clientY: 90,
    });
    expect(screen.getByRole('form', { name: 'Add region' })).toBeTruthy();
  });

  it('keeps the previous box when a redraw is smaller than 8 px', () => {
    const onEditorChange = vi.fn();
    render(
      <Overlay
        regions={regions}
        ui="translation"
        drawing
        pages={[{ pageIndex: 0, box: { x: 0, y: 0, width: 400, height: 400 } }]}
        editor={{
          target: { kind: 'new' },
          draft: {
            pageIndex: 0,
            box: { x: 0.1, y: 0.1, width: 0.2, height: 0.2 },
          },
        }}
        onEditorChange={onEditorChange}
        onCancelDraw={() => undefined}
      />,
    );

    const layer = screen.getByTestId('draw-layer');
    fireEvent.pointerDown(layer, {
      pointerId: 1,
      clientX: 300,
      clientY: 300,
    });
    fireEvent.pointerUp(layer, {
      pointerId: 1,
      clientX: 304,
      clientY: 304,
    });
    expect(onEditorChange).not.toHaveBeenCalled();
  });

  it('ignores a redraw on another page while editing', () => {
    const onEditorChange = vi.fn();
    render(
      <Overlay
        regions={regions}
        ui="translation"
        drawing
        pages={[
          { pageIndex: 0, box: { x: 0, y: 0, width: 200, height: 200 } },
          { pageIndex: 1, box: { x: 0, y: 220, width: 200, height: 200 } },
        ]}
        editor={{
          target: { kind: 'edit', regionId: '111-r1' },
          draft: {
            pageIndex: 0,
            box: { x: 0.1, y: 0.1, width: 0.3, height: 0.3 },
          },
        }}
        onEditorChange={onEditorChange}
        onCancelDraw={() => undefined}
        onSaveEdit={() => undefined}
      />,
    );

    const layer = screen.getByTestId('draw-layer');
    fireEvent.pointerDown(layer, {
      pointerId: 1,
      clientX: 40,
      clientY: 260,
    });
    fireEvent.pointerUp(layer, {
      pointerId: 1,
      clientX: 120,
      clientY: 340,
    });
    expect(onEditorChange).not.toHaveBeenCalled();
  });

  it('disables Save until the edit changes the text or box', () => {
    render(
      <Overlay
        regions={regions}
        ui="translation"
        drawing
        pages={[{ pageIndex: 0, box: { x: 0, y: 0, width: 400, height: 400 } }]}
        editor={{
          target: { kind: 'edit', regionId: '111-r1' },
          draft: {
            pageIndex: 0,
            box: { x: 0.025, y: 0.05, width: 0.2, height: 0.1 },
          },
        }}
        onSaveEdit={() => undefined}
        onEditorChange={() => undefined}
        onCancelDraw={() => undefined}
      />,
    );

    expect(screen.getByRole('button', { name: 'Save' })).toHaveProperty(
      'disabled',
      true,
    );
    fireEvent.change(screen.getByLabelText('Original text'), {
      target: { value: 'やあ' },
    });
    expect(screen.getByRole('button', { name: 'Save' })).toHaveProperty(
      'disabled',
      false,
    );
  });
});
