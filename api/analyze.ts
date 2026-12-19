import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleAnalyzeRequest } from '../src/lib/proxyHandlers';

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  await handleAnalyzeRequest(req, res);
}
