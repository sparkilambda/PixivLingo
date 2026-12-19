import { startContent } from '../content';
import '../content/overlay/style.css';

export default defineContentScript({
  matches: ['https://www.pixiv.net/*'],
  cssInjectionMode: 'ui',
  main: startContent,
});
