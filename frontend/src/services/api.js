import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

let inMemoryAccessToken = null;
let refreshPromise = null;

export function setAccessToken(token) {
  inMemoryAccessToken = token || null;
}

export function getAccessToken() {
  return inMemoryAccessToken;
}

/**
 * Shared Axios HTTP client for TraceBack backend APIs.
 */
export const api = axios.create({
  baseURL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  if (inMemoryAccessToken && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  return config;
});

const AUTH_NO_RETRY_PATHS = ['/auth/login', '/auth/register', '/auth/refresh'];

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const url = originalRequest?.url || '';

    const shouldSkipRefresh =
      !originalRequest ||
      originalRequest._retry ||
      AUTH_NO_RETRY_PATHS.some((path) => url.includes(path));

    if (status === 401 && !shouldSkipRefresh) {
      originalRequest._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = api
            .post('/auth/refresh')
            .then((res) => {
              setAccessToken(res.data.accessToken);
              return res.data.accessToken;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }

        const newToken = await refreshPromise;
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        setAccessToken(null);
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export async function fetchHealthStatus() {
  const { data } = await api.get('/health');
  return data;
}

export const authApi = {
  register: async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    return data;
  },
  login: async (payload) => {
    const { data } = await api.post('/auth/login', payload);
    return data;
  },
  refresh: async () => {
    const { data } = await api.post('/auth/refresh');
    return data;
  },
  logout: async () => {
    const { data } = await api.post('/auth/logout');
    return data;
  },
  logoutAll: async () => {
    const { data } = await api.post('/auth/logout-all');
    return data;
  },
};

export const usersApi = {
  getMe: async () => {
    const { data } = await api.get('/users/me');
    return data;
  },
  updateMe: async (payload) => {
    const { data } = await api.patch('/users/me', payload);
    return data;
  },
};

export const adminApi = {
  listUsers: async (params = {}) => {
    const { data } = await api.get('/admin/users', { params });
    return data;
  },
  listRoles: async () => {
    const { data } = await api.get('/admin/roles');
    return data;
  },
  updateUserRoles: async (userId, roles) => {
    const { data } = await api.patch(`/admin/users/${userId}/roles`, { roles });
    return data;
  },
  updateUserStatus: async (userId, isActive) => {
    const { data } = await api.patch(`/admin/users/${userId}/status`, { isActive });
    return data;
  },
  getAuditLogs: async (params = {}) => {
    const { data } = await api.get('/admin/audit-logs', { params });
    return data;
  },
};

export const locationsApi = {
  listMetadata: async () => {
    const { data } = await api.get('/locations');
    return data;
  },
  create: async (payload) => {
    const { data } = await api.post('/locations', payload);
    return data;
  },
};

export const lostItemsApi = {
  listMine: async (params = {}) => {
    const { data } = await api.get('/lost-items', { params });
    return data;
  },
  create: async (formData) => {
    const { data } = await api.post('/lost-items', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },
  update: async (id, payload) => {
    const { data } = await api.patch(`/lost-items/${id}`, payload);
    return data;
  },
};

export const foundItemsApi = {
  listMine: async () => {
    const { data } = await api.get('/found-items');
    return data;
  },
  listInventory: async (params = {}) => {
    const { data } = await api.get('/found-items/inventory', { params });
    return data;
  },
  create: async (formData) => {
    const { data } = await api.post('/found-items', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },
  acknowledge: async (id, storageLocation) => {
    const { data } = await api.post(`/found-items/${id}/acknowledge`, {
      storageLocation,
    });
    return data;
  },
  updateStatus: async (id, payload) => {
    const { data } = await api.patch(`/found-items/${id}/status`, payload);
    return data;
  },
  getTag: async (id) => {
    const { data } = await api.get(`/found-items/${id}/tag`);
    return data;
  },
};

export const imagesApi = {
  requestAccess: async (imageId) => {
    const { data } = await api.get(`/images/${imageId}/access`);
    return data;
  },
};

export const matchesApi = {
  list: async (params = {}) => {
    const { data } = await api.get('/matches', { params });
    return data;
  },
  getById: async (id) => {
    const { data } = await api.get(`/matches/${id}`);
    return data;
  },
  review: async (id, payload) => {
    const { data } = await api.patch(`/matches/${id}/review`, payload);
    return data;
  },
  recompute: async () => {
    const { data } = await api.post('/matches/recompute');
    return data;
  },
};

export const notificationsApi = {
  list: async (params = {}) => {
    const { data } = await api.get('/notifications', { params });
    return data;
  },
  markRead: async (id) => {
    const { data } = await api.patch(`/notifications/${id}/read`);
    return data;
  },
  markAllRead: async () => {
    const { data } = await api.patch('/notifications/read-all');
    return data;
  },
};

export const claimsApi = {
  list: async (params = {}) => {
    const { data } = await api.get('/claims', { params });
    return data;
  },
  getById: async (id) => {
    const { data } = await api.get(`/claims/${id}`);
    return data;
  },
  submit: async (payload) => {
    const { data } = await api.post('/claims', payload);
    return data;
  },
  askQuestion: async (claimId, payload) => {
    const { data } = await api.post(`/claims/${claimId}/questions`, payload);
    return data;
  },
  submitResponse: async (claimId, payload) => {
    const { data } = await api.post(`/claims/${claimId}/responses`, payload);
    return data;
  },
  decide: async (claimId, payload) => {
    const { data } = await api.patch(`/claims/${claimId}/decision`, payload);
    return data;
  },
};

export const casesApi = {
  list: async (params = {}) => {
    const { data } = await api.get('/cases', { params });
    return data;
  },
  getById: async (id) => {
    const { data } = await api.get(`/cases/${id}`);
    return data;
  },
  update: async (id, payload) => {
    const { data } = await api.patch(`/cases/${id}`, payload);
    return data;
  },
};

export const custodyApi = {
  getTimeline: async (foundItemId) => {
    const { data } = await api.get(`/custody/${foundItemId}`);
    return data;
  },
  transfer: async (foundItemId, payload) => {
    const { data } = await api.post(`/custody/${foundItemId}/transfer`, payload);
    return data;
  },
};

export const handoversApi = {
  complete: async (caseId, payload) => {
    const { data } = await api.post(`/handovers/${caseId}/complete`, payload);
    return data;
  },
};

export const analyticsApi = {
  getDashboard: async () => {
    const { data } = await api.get('/analytics/dashboard');
    return data;
  },
};
