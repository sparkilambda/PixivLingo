import { browser } from 'wxt/browser';
import { handleMessage } from '../lib/messages';
import { MockProvider } from '../lib/provider/mock';

export default defineBackground(() => {
  const provider = new MockProvider();

  browser.runtime.onMessage.addListener((message) => {
    return handleMessage(provider, message);
  });
});
