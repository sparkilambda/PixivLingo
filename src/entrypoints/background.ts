import { browser } from 'wxt/browser';
import { AuthClient } from '../lib/auth';
import {
  handleAuthMessage,
  handleMessage,
  isExtensionPageSender,
} from '../lib/messages';
import { selectProvider } from '../lib/provider/select';

export default defineBackground(() => {
  const auth = new AuthClient();

  browser.runtime.onMessage.addListener((message, sender) => {
    if (
      typeof message === 'object' &&
      message !== null &&
      'type' in message &&
      typeof message.type === 'string' &&
      message.type.startsWith('auth')
    ) {
      if (!isExtensionPageSender(sender, browser.runtime.getURL(''))) {
        return undefined;
      }
      return handleAuthMessage(auth, message);
    }

    return selectProvider().then((provider) =>
      handleMessage(provider, message),
    );
  });
});
