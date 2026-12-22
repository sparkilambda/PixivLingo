import { browser } from 'wxt/browser';
import { AuthClient } from '../lib/auth';
import { isRecord } from '../lib/guards';
import {
  handleAuthMessage,
  handleMessage,
  isExtensionPageSender,
} from '../lib/messages';
import { selectProvider } from '../lib/provider/select';

async function replyToMessage(
  auth: AuthClient,
  message: unknown,
  sender: { tab?: unknown; url?: string },
): Promise<unknown> {
  if (
    isRecord(message) &&
    typeof message.type === 'string' &&
    message.type.startsWith('auth')
  ) {
    if (!isExtensionPageSender(sender, browser.runtime.getURL(''))) {
      return undefined;
    }
    return handleAuthMessage(auth, message);
  }

  const provider = await selectProvider();
  return handleMessage(provider, message);
}

export default defineBackground(() => {
  const auth = new AuthClient();

  browser.runtime.onMessage.addListener(
    (message: unknown, sender, sendResponse: (response?: unknown) => void) => {
      void replyToMessage(auth, message, sender).then(sendResponse, () => {
        sendResponse(undefined);
      });
      return true;
    },
  );
});
