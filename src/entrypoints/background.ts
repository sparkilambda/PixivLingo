import { browser } from 'wxt/browser';
import { handleMessage } from '../lib/messages';
import { selectProvider } from '../lib/provider/select';

export default defineBackground(() => {
  browser.runtime.onMessage.addListener((message) => {
    return selectProvider().then((provider) =>
      handleMessage(provider, message),
    );
  });
});
