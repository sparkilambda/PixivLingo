import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { startController } from './controller';

export async function startContent(ctx: ContentScriptContext): Promise<void> {
  await startController(ctx);
}
