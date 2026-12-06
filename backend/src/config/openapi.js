/**
 * OpenAPI 3.0 specification for TraceBack REST API v1.
 */
export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'TraceBack API',
    version: '1.0.0',
    description:
      'Privacy-first campus Lost & Found management API with RBAC, restricted image delivery, deterministic matching, verification workflows, custody tracking, and audit logging.',
  },
  servers: [{ url: '/api/v1', description: 'API v1' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/health': {
      get: {
        summary: 'API & Neon PostgreSQL health check',
        security: [],
        responses: { 200: { description: 'Healthy' }, 503: { description: 'DB degraded' } },
      },
    },
    '/auth/register': {
      post: {
        summary: 'Register Student or Faculty account',
        security: [],
        responses: { 201: { description: 'Registered' }, 400: { description: 'Validation error' } },
      },
    },
    '/auth/login': {
      post: {
        summary: 'Authenticate and receive access token + HttpOnly refresh cookie',
        security: [],
        responses: { 200: { description: 'Authenticated' }, 401: { description: 'Invalid credentials' } },
      },
    },
    '/auth/refresh': {
      post: {
        summary: 'Rotate refresh token and issue new access token',
        security: [],
        responses: { 200: { description: 'Refreshed' }, 401: { description: 'Invalid/reused token' } },
      },
    },
    '/auth/logout': {
      post: { summary: 'Revoke refresh cookie session', responses: { 200: { description: 'Logged out' } } },
    },
    '/auth/logout-all': {
      post: { summary: 'Revoke all active user sessions', responses: { 200: { description: 'Revoked' } } },
    },
    '/users/me': {
      get: { summary: 'Get authenticated profile, roles, and permissions', responses: { 200: { description: 'Profile' } } },
      patch: { summary: 'Update safe profile fields', responses: { 200: { description: 'Updated' } } },
    },
    '/locations': {
      get: { summary: 'List active campus zones and item categories', responses: { 200: { description: 'Metadata' } } },
      post: { summary: 'Create campus location (Super Admin)', responses: { 201: { description: 'Created' } } },
    },
    '/lost-items': {
      get: { summary: 'List caller own lost-item reports', responses: { 200: { description: 'Lost reports' } } },
      post: { summary: 'Create lost-item report (photo optional)', responses: { 201: { description: 'Created' }, 409: { description: 'Duplicate warning' } } },
    },
    '/lost-items/{id}': {
      get: { summary: 'Get authorized lost report', responses: { 200: { description: 'Report' }, 403: { description: 'Forbidden' } } },
      patch: { summary: 'Update or close own lost report', responses: { 200: { description: 'Updated' } } },
    },
    '/found-items': {
      get: { summary: 'List caller own found submissions', responses: { 200: { description: 'Submissions' } } },
      post: { summary: 'Register found item in restricted inventory', responses: { 201: { description: 'Registered' } } },
    },
    '/found-items/inventory': {
      get: { summary: 'Search restricted found inventory (Dept Staff / Super Admin)', responses: { 200: { description: 'Inventory' }, 403: { description: 'Forbidden' } } },
    },
    '/found-items/{id}/acknowledge': {
      post: { summary: 'Acknowledge physical receipt and assign shelf (Dept Staff / Super Admin)', responses: { 200: { description: 'Acknowledged' } } },
    },
    '/found-items/{id}/tag': {
      get: { summary: 'Generate QR custody tag payload', responses: { 200: { description: 'QR tag' } } },
    },
    '/images/{id}/access': {
      get: { summary: 'Request short-lived signed access URL for restricted photo', responses: { 200: { description: 'Signed access' }, 403: { description: 'Forbidden' } } },
    },
    '/matches': {
      get: { summary: 'List role-scoped matches (blind leads for reporters)', responses: { 200: { description: 'Matches' } } },
    },
    '/matches/{id}/review': {
      patch: { summary: 'Authorize or dismiss match lead (Dept Staff / Super Admin)', responses: { 200: { description: 'Reviewed' } } },
    },
    '/matches/recompute': {
      post: { summary: 'Recompute deterministic matches (Dept Staff / Super Admin)', responses: { 200: { description: 'Recomputed' } } },
    },
    '/claims': {
      get: { summary: 'List caller claims or all claims (Dept Staff / Super Admin)', responses: { 200: { description: 'Claims' } } },
      post: { summary: 'Submit ownership claim from match lead', responses: { 201: { description: 'Submitted' }, 409: { description: 'Duplicate claim' } } },
    },
    '/claims/{id}/questions': {
      post: { summary: 'Post private verification question (Dept Staff / Super Admin)', responses: { 201: { description: 'Asked' } } },
    },
    '/claims/{id}/responses': {
      post: { summary: 'Submit claimant answer to verification question', responses: { 201: { description: 'Answered' } } },
    },
    '/claims/{id}/decision': {
      patch: { summary: 'Approve (issues 6-digit PIN) or reject claim', responses: { 200: { description: 'Decided' }, 409: { description: 'Multi-claim hold conflict' } } },
    },
    '/cases': {
      get: { summary: 'List recovery cases (Dept Staff / Super Admin)', responses: { 200: { description: 'Cases' } } },
    },
    '/custody/{foundItemId}/transfer': {
      post: { summary: 'Record custody transfer or shelf relocation', responses: { 201: { description: 'Transferred' } } },
    },
    '/handovers/{caseId}/complete': {
      post: { summary: 'Verify 6-digit owner PIN & campus ID to complete handover', responses: { 200: { description: 'Handover completed' }, 403: { description: 'Invalid PIN' } } },
    },
    '/notifications': {
      get: { summary: 'List privacy-safe in-app notifications', responses: { 200: { description: 'Notifications' } } },
    },
    '/analytics/dashboard': {
      get: { summary: 'Get role-scoped dashboard analytics', responses: { 200: { description: 'Analytics' } } },
    },
    '/admin/users': {
      get: { summary: 'List users for administration', responses: { 200: { description: 'Users' } } },
    },
    '/admin/audit-logs': {
      get: { summary: 'Query security & operational audit logs (Super Admin)', responses: { 200: { description: 'Audit logs' } } },
    },
  },
};
