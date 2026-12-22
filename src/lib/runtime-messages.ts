import { browser } from 'wxt/browser';
import type { AuthClient } from './auth';
import { isRecord } from './guards';
import {
  handleAuthMessage,
  handleMessage,
  isExtensionPageOnlyMessage,
  isExtensionPageSender,
  isOpenProfileRequest,
} from './messages';
import { selectProvider } from './provider/select';

export async function replyToMessage(
  auth: AuthClient,
  message: unknown,
  sender: { tab?: unknown; url?: string },
): Promise<unknown> {
  if (isOpenProfileRequest(message)) {
    await browser.tabs.create({
      url: `${browser.runtime.getURL('')}profile.html?user=${encodeURIComponent(message.userId)}`,
    });
    return undefined;
  }

  if (isExtensionPageOnlyMessage(message)) {
    if (!isExtensionPageSender(sender, browser.runtime.getURL(''))) {
      return undefined;
    }
    if (isRecord(message) && typeof message.type === 'string') {
      if (message.type.startsWith('auth')) {
        return handleAuthMessage(auth, message);
      }
    }
  }

  const provider = await selectProvider();
  return handleMessage(provider, message);
}
