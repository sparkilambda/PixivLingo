import { browser } from 'wxt/browser';
import { AuthClient } from '../lib/auth';
import { replyToMessage } from '../lib/runtime-messages';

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
