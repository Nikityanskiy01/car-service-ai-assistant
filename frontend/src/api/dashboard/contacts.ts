import { api } from '../client';
import type { ContactSubmission } from '../../types/dashboard';
import { contactListPageSchema, contactSubmissionSchema } from '../schemas';

export type ContactListPage = {
  items: ContactSubmission[];
  total: number;
  page: number;
  pageSize: number;
  counts: { NEW: number; IN_PROGRESS: number; CONVERTED: number; CLOSED: number; all: number };
};

export function listContacts(params: { status?: string; page?: number; pageSize?: number } = {}) {
  const search = new URLSearchParams();
  if (params.status) search.set('status', params.status);
  if (params.page) search.set('page', String(params.page));
  if (params.pageSize) search.set('pageSize', String(params.pageSize));
  const qs = search.toString() ? `?${search}` : '';
  return api(`/contact${qs}`, { schema: contactListPageSchema });
}

export function patchContactStatus(
  contactId: string,
  body: {
    status?: 'NEW' | 'IN_PROGRESS' | 'CLOSED';
    closedReason?: string;
    assignedManagerId?: string | null;
  },
) {
  return api(`/contact/${contactId}`, { method: 'PATCH', body, schema: contactSubmissionSchema });
}

export function convertContactToRequest(contactId: string) {
  return api<{ requestId: string; alreadyConverted?: boolean }>(`/contact/${contactId}/convert-to-request`, {
    method: 'POST',
    body: {},
  });
}
