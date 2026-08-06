import { apiRequest } from '../auth/api';
import type { ProfileResponse, RoleProfile } from './profile.types';

export const profileApi = {
  indiaStates: () => apiRequest<{ states: { code: string; name: string }[] }>('/profiles/locations/india/states'),
  indiaCities: (state: string) => apiRequest<{ cities: string[] }>(`/profiles/locations/india/cities?state=${encodeURIComponent(state)}`),
  onboarding: () => apiRequest<ProfileResponse>('/profiles/onboarding'),
  saveProgress: (profile: Partial<RoleProfile>) =>
    apiRequest<ProfileResponse>('/profiles/onboarding', {
      method: 'PUT',
      body: JSON.stringify({ complete: false, profile }),
    }),
  complete: (profile: RoleProfile) =>
    apiRequest<ProfileResponse>('/profiles/onboarding', {
      method: 'PUT',
      body: JSON.stringify({ complete: true, profile }),
    }),
  me: () => apiRequest<ProfileResponse>('/profiles/me'),
  update: (profile: Partial<RoleProfile>) =>
    apiRequest<ProfileResponse>('/profiles/me', {
      method: 'PUT',
      body: JSON.stringify(profile),
    }),
};
