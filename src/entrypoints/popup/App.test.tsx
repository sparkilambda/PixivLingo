import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { debugOverlayItem, languageItem, modeItem } from '../../lib/storage';
import App from './App';

function radio(name: string): HTMLInputElement {
  return screen.getByRole('radio', { name });
}

function languageSelect(): HTMLSelectElement {
  return screen.getByRole('combobox', { name: 'Preferred language' });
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
    expect(languageSelect().value).toBe('en');
    expect(debugCheckbox().checked).toBe(false);
  });

  it('persists a mode and language change', async () => {
    render(<App />);

    fireEvent.click(await screen.findByRole('radio', { name: 'Study' }));
    fireEvent.change(languageSelect(), { target: { value: 'pt' } });

    await vi.waitFor(async () => {
      expect(await modeItem.getValue()).toBe('study');
      expect(await languageItem.getValue()).toBe('pt');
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

  it('shows the last stored mode and language after a remount', async () => {
    await modeItem.setValue('translation');
    await languageItem.setValue('es');
    await debugOverlayItem.setValue(true);

    const { unmount } = render(<App />);
    await screen.findByRole('radio', { name: 'Translation' });
    expect(radio('Translation').checked).toBe(true);
    expect(languageSelect().value).toBe('es');
    expect(debugCheckbox().checked).toBe(true);

    unmount();
    render(<App />);

    await screen.findByRole('radio', { name: 'Translation' });
    expect(radio('Translation').checked).toBe(true);
    expect(languageSelect().value).toBe('es');
    expect(debugCheckbox().checked).toBe(true);
  });
});
