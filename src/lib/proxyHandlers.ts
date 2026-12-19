import type { IncomingMessage, ServerResponse } from 'node:http';
import { DEFAULT_GEMINI_MODEL } from '../config';
import { runGeminiAnalysis, type AnalyzePayload } from './geminiCore';

const MAX_BODY_BYTES = 8 * 1024 * 1024;

type NodeReq = IncomingMessage & { body?: unknown };

async function readJsonBody(req: NodeReq): Promise<unknown> {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      return req.body ? JSON.parse(req.body) : {};
    }
    return req.body;
  }

  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('Скриншот слишком большой'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Error('Некорректный JSON в запросе'));
      }
    });
    req.on('error', (err) => reject(err));
  });
}

function sendJson(res: ServerResponse, statusCode: number, data: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

function resolveEnvValue(
  env: Record<string, string | undefined> | undefined,
  key: string,
): string {
  return (env?.[key] || process.env[key] || '').trim();
}

export function handleHealthRequest(
  req: NodeReq,
  res: ServerResponse,
  env?: Record<string, string | undefined>,
): void {
  if (req.method !== 'GET') {
    sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' });
    return;
  }

  const apiKey = resolveEnvValue(env, 'GEMINI_API_KEY');
  const model = resolveEnvValue(env, 'VITE_GEMINI_MODEL') || DEFAULT_GEMINI_MODEL;

  sendJson(res, 200, {
    ok: true,
    hasServerKey: Boolean(apiKey),
    model,
  });
}

export async function handleAnalyzeRequest(
  req: NodeReq,
  res: ServerResponse,
  env?: Record<string, string | undefined>,
): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' });
    return;
  }

  const apiKey = resolveEnvValue(env, 'GEMINI_API_KEY');
  if (!apiKey) {
    sendJson(res, 503, {
      code: 'NO_SERVER_KEY',
      message: 'На сервере не настроен GEMINI_API_KEY',
    });
    return;
  }

  try {
    const body = (await readJsonBody(req)) as AnalyzePayload;
    if (!body?.image?.base64 && !body?.contextText?.trim() && !body?.refinement) {
      sendJson(res, 400, {
        code: 'EMPTY_INPUT',
        message: 'Добавь скриншот или текст переписки',
      });
      return;
    }

    const result = await runGeminiAnalysis({ apiKey, payload: body });
    sendJson(res, 200, result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Ошибка при обращении к Gemini API';
    sendJson(res, 500, {
      code: 'GEMINI_ERROR',
      message,
    });
  }
}
