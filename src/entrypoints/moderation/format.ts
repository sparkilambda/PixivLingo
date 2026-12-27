import { browser } from 'wxt/browser';

export function formatWhen(value: string | null): string | null {
  if (!value) {
    return null;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString();
}

export function formatPercent(value: number): string {
  const percent = value * 100;
  const rounded = Math.round(percent * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
}

export function profileHref(userId: string): string {
  return `${browser.runtime.getURL('')}profile.html?user=${encodeURIComponent(userId)}`;
}

export function artworkHref(illustId: string): string {
  return `https://www.pixiv.net/artworks/${illustId}`;
}

export function reasonLabel(reason: string): string {
  if (reason === 'wrong') {
    return 'Wrong translation';
  }
  if (reason === 'offensive') {
    return 'Offensive';
  }
  if (reason === 'spam') {
    return 'Spam';
  }
  if (reason === 'other') {
    return 'Other';
  }
  return reason;
}

export function actionLabel(action: string): string {
  if (action === 'delete_region') {
    return 'Delete region';
  }
  if (action === 'delete_candidate') {
    return 'Delete translation';
  }
  if (action === 'timeout') {
    return 'Time out';
  }
  if (action === 'ban') {
    return 'Ban';
  }
  if (action === 'lift') {
    return 'Lift';
  }
  if (action === 'edit_region') {
    return 'Edit region';
  }
  if (action === 'dismiss_report') {
    return 'Dismiss report';
  }
  if (action === 'resolve_report') {
    return 'Resolve report';
  }
  if (action === 'apply_report') {
    return 'Apply report';
  }
  if (action === 'clear_profile') {
    return 'Clear bio and links';
  }
  return action;
}
