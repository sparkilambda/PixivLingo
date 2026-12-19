import { startContent } from '../content';

export default defineContentScript({
  matches: ['https://www.pixiv.net/*'],
  main: startContent,
});
