import { apiRequest } from '../auth/api';
import type { AssistantMode, AssistantResponse } from './assistant.types';
export const assistantApi = {
  ask: (message: string, mode: AssistantMode, selectedProductIds: string[], history: Array<{ role: 'user' | 'assistant'; text: string }>) => apiRequest<AssistantResponse>('/ai/assistant', { method: 'POST', body: JSON.stringify({ message, mode, selectedProductIds, history: history.slice(-6) }) }),
};
