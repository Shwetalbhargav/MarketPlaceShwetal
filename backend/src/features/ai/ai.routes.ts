import { Router } from 'express';
import { z, ZodError } from 'zod';
import { authenticate, authorize } from '../auth/auth.middleware.js';
import { HuggingFaceProvider, type AiProvider } from './ai.provider.js';
import { answerAssistant } from './ai.service.js';

const schema = z.object({ message: z.string().trim().min(2).max(500), mode: z.enum(['search', 'recommend', 'compare', 'similar', 'question']).default('search'), selectedProductIds: z.array(z.string().regex(/^[a-f\d]{24}$/i)).max(4).default([]), history: z.array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().max(500) })).max(6).optional() }).strict();
const requests = new Map<string, number[]>();
export const createAiRouter = (provider: AiProvider = new HuggingFaceProvider()) => {
  const router = Router();
  router.use(authenticate, authorize('buyer'));
  router.post('/assistant', async (request, response, next) => {
    try {
      const now = Date.now(); const key = request.auth!.userId;
      const recent = (requests.get(key) ?? []).filter((time) => now - time < 60_000);
      if (recent.length >= 10) return response.status(429).json({ error: { code: 'AI_RATE_LIMIT', message: 'Assistant limit reached. Continue with normal marketplace filters or try again shortly.' } });
      recent.push(now); requests.set(key, recent);
      const input = schema.parse(request.body);
      response.json(await answerAssistant(key, input, provider));
    } catch (error) {
      if (error instanceof ZodError) return response.status(422).json({ error: { code: 'VALIDATION_ERROR', message: error.issues[0]?.message } });
      next(error);
    }
  });
  return router;
};
