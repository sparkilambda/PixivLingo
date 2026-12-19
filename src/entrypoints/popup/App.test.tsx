import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { debugOverlayItem, languagesItem, modeItem } from '../../lib/storage';
import App from './App';

function radio(name: string): HTMLInputElement {
  return screen.getByRole('radio', { name });
}

function languageCheckbox(name: string): HTMLInputElement {
  return screen.getByRole('checkbox', { name });
}

function debugCheckbox(): HTMLInputElement {
  return screen.getByRole('checkbox', { name: 'Debug overlay' });
}

describe('App', () => {
  beforeEach(() => {
    fakeBrowser.reset();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders the PixivLingo heading', async () => {
    render(<App />);
    await screen.findByRole('heading', { name: 'PixivLingo' });
  });

  it('shows Disabled and English when nothing is stored', async () => {
    render(<App />);

    await screen.findByRole('radio', { name: 'Disabled' });
    expect(radio('Disabled').checked).toBe(true);
    expect(languageCheckbox('English').checked).toBe(true);
    expect(languageCheckbox('English').disabled).toBe(true);
    expect(languageCheckbox('Español').checked).toBe(false);
    expect(languageCheckbox('Português').checked).toBe(false);
    expect(debugCheckbox().checked).toBe(false);
  });

  it('persists a mode and language change', async () => {
    render(<App />);

    fireEvent.click(await screen.findByRole('radio', { name: 'Study' }));
    fireEvent.click(languageCheckbox('Português'));

    await vi.waitFor(async () => {
      expect(await modeItem.getValue()).toBe('study');
      expect(await languagesItem.getValue()).toEqual(['en', 'pt']);
    });
  });

  it('keeps the last selected language checked', async () => {
    render(<App />);

    await screen.findByRole('checkbox', { name: 'English' });
    fireEvent.click(languageCheckbox('English'));

    expect(languageCheckbox('English').checked).toBe(true);
    expect(await languagesItem.getValue()).toEqual(['en']);
  });

  it('reorders languages with the move buttons', async () => {
    render(<App />);

    fireEvent.click(await screen.findByRole('checkbox', { name: 'Português' }));
    fireEvent.click(screen.getByRole('button', { name: 'Move Português up' }));

    await vi.waitFor(async () => {
      expect(await languagesItem.getValue()).toEqual(['pt', 'en']);
    });
  });

  it('persists a debug overlay change', async () => {
    render(<App />);

    fireEvent.click(
      await screen.findByRole('checkbox', { name: 'Debug overlay' }),
    );

    await vi.waitFor(async () => {
      expect(await debugOverlayItem.getValue()).toBe(true);
    });
  });

  it('shows the last stored mode and languages after a remount', async () => {
    await modeItem.setValue('translation');
    await languagesItem.setValue(['es', 'pt']);
    await debugOverlayItem.setValue(true);

    const { unmount } = render(<App />);
    await screen.findByRole('radio', { name: 'Translation' });
    expect(radio('Translation').checked).toBe(true);
    expect(languageCheckbox('English').checked).toBe(false);
    expect(languageCheckbox('Español').checked).toBe(true);
    expect(languageCheckbox('Português').checked).toBe(true);
    expect(debugCheckbox().checked).toBe(true);

    unmount();
    render(<App />);

    await screen.findByRole('radio', { name: 'Translation' });
    expect(radio('Translation').checked).toBe(true);
    expect(languageCheckbox('Español').checked).toBe(true);
    expect(languageCheckbox('Português').checked).toBe(true);
    expect(debugCheckbox().checked).toBe(true);
  });
});
