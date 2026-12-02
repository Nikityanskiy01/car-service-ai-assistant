import { api } from '../client';
import { userProfileSchema } from '../schemas';

export type UserProfile = {
  id: string;
  email: string;
  fullName?: string | null;
  phone?: string | null;
  role: string;
  emailProfile?: string | null;
  avatarUrl?: string | null;
  city?: string | null;
  telegram?: string | null;
  preferredContact?: import('../../types/auth').PreferredContact | null;
  createdAt?: string | null;
};

export function getProfile() {
  return api('/users/me', { schema: userProfileSchema });
}

export function getClientDashboardSummary() {
  return api<import('../../features/client-cases/resolveClientHero').ClientDashboardSummary>(
    '/users/me/summary',
  );
}

export function patchProfile(body: {
  fullName?: string;
  phone?: string;
  emailProfile?: string | null;
  city?: string | null;
  telegram?: string | null;
  preferredContact?: import('../../types/auth').PreferredContact | null;
}) {
  return api('/users/me', { method: 'PATCH', body, schema: userProfileSchema });
}

export function uploadAvatar(body: { mimeType: string; contentBase64: string }) {
  return api('/users/me/avatar', { method: 'POST', body, schema: userProfileSchema });
}

export function removeAvatar() {
  return api('/users/me/avatar', { method: 'DELETE', schema: userProfileSchema });
}

export function changePassword(body: { currentPassword: string; newPassword: string }) {
  return api<{ ok: true; user?: import('../../types/auth').AuthUser }>('/users/me/password', {
    method: 'POST',
    body,
  });
}
