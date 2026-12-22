import { request, write } from '@/services/http';

export const orgApi = {
  list: (options) => request('/organizations', options),
  create: (name) => write('/organizations', 'POST', { name }),
  get: (id) => request(`/organizations/${id}`),
  update: (id, input) => write(`/organizations/${id}`, 'PATCH', input),
  remove: (id) => write(`/organizations/${id}`, 'DELETE', {}),
  switch: (orgId) => write('/organizations/switch', 'POST', { orgId }),

  // Members
  listMembers: (id) => request(`/organizations/${id}/members`),
  inviteMember: (id, email, role) => write(`/organizations/${id}/members`, 'POST', { email, role }),
  changeMemberRole: (id, memberId, role) =>
    write(`/organizations/${id}/members/${memberId}`, 'PATCH', { role }),
  removeMember: (id, memberId) => write(`/organizations/${id}/members/${memberId}`, 'DELETE', {}),
};
