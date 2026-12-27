import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ensureRequestHost,
  removeRequestHost,
  REQUEST_HOST_NAME,
} from './request-host';

afterEach(() => {
  removeRequestHost();
  document.body.replaceChildren();
});

describe('request host', () => {
  it('mounts immediately before Like in the bar', () => {
    document.body.innerHTML = `
      <div id="like-bar">
        <button id="like">Like</button>
      </div>
    `;
    const like = document.getElementById('like');
    if (!(like instanceof HTMLButtonElement)) {
      throw new Error('fixture markup is missing');
    }

    const mount = ensureRequestHost(like, 'rgb(245, 245, 245)');
    const host = document.querySelector(REQUEST_HOST_NAME);
    expect(mount?.host).toBe(host);
    expect(host?.nextElementSibling).toBe(like);
    expect(host?.parentElement?.id).toBe('like-bar');
    expect(getComputedStyle(host!).marginRight).toBe('12px');
  });

  it('mounts visually left of Like in a row-reverse bar', () => {
    document.body.innerHTML = `
      <div id="like-bar" style="display: flex; flex-direction: row-reverse">
        <button id="like">Like</button>
      </div>
    `;
    const like = document.getElementById('like');
    if (!(like instanceof HTMLButtonElement)) {
      throw new Error('fixture markup is missing');
    }

    ensureRequestHost(like, 'rgb(245, 245, 245)');
    const host = document.querySelector(REQUEST_HOST_NAME);
    expect(host?.previousElementSibling).toBe(like);
    expect(host?.parentElement?.id).toBe('like-bar');
  });

  it('puts the host back when Pixiv replaces the bar children', async () => {
    document.body.innerHTML = `
      <div id="like-bar">
        <button id="like">Like</button>
      </div>
    `;
    const like = document.getElementById('like');
    const bar = document.getElementById('like-bar');
    if (!(like instanceof HTMLButtonElement) || !(bar instanceof HTMLElement)) {
      throw new Error('fixture markup is missing');
    }

    ensureRequestHost(like, 'rgb(245, 245, 245)');
    document.querySelector(REQUEST_HOST_NAME)?.remove();
    bar.append(like);

    await vi.waitFor(() => {
      const host = document.querySelector(REQUEST_HOST_NAME);
      expect(host?.nextElementSibling).toBe(like);
    });
  });

  it('puts the host back after Like in a row-reverse bar', async () => {
    document.body.innerHTML = `
      <div id="like-bar" style="display: flex; flex-direction: row-reverse">
        <button id="like">Like</button>
      </div>
    `;
    const like = document.getElementById('like');
    const bar = document.getElementById('like-bar');
    if (!(like instanceof HTMLButtonElement) || !(bar instanceof HTMLElement)) {
      throw new Error('fixture markup is missing');
    }

    ensureRequestHost(like, 'rgb(245, 245, 245)');
    document.querySelector(REQUEST_HOST_NAME)?.remove();
    bar.append(like);

    await vi.waitFor(() => {
      const host = document.querySelector(REQUEST_HOST_NAME);
      expect(host?.previousElementSibling).toBe(like);
    });
  });
});
