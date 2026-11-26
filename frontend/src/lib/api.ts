/**
 * API Client for MediBranch Backend
 * Handles all HTTP requests to the Express backend
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
const BRANCH_FILTER_KEY = 'medibranch.branchFilter';
// Endpoints that must always return unfiltered data regardless of branch selection
const BRANCH_FILTER_EXCLUDE = ['/branches', '/auth'];

function getBranchFilter(): string | null {
  const v = localStorage.getItem(BRANCH_FILTER_KEY);
  return v && v !== 'all' ? v : null;
}

function applyBranchFilter(endpoint: string, options: RequestInit): { url: string; options: RequestInit } {
  const branchId = getBranchFilter();
  if (!branchId) return { url: endpoint, options };

  const method = (options.method || 'GET').toUpperCase();
  const excluded = BRANCH_FILTER_EXCLUDE.some(p => endpoint === p || endpoint.startsWith(p + '/'));

  if (method === 'GET') {
    if (excluded || endpoint.includes('branchId')) {
      return { url: endpoint, options };
    }
    const sep = endpoint.includes('?') ? '&' : '?';
    return { url: `${endpoint}${sep}branchId=${encodeURIComponent(branchId)}`, options };
  }

  // Mutations: default branchId in JSON body when the caller didn't specify one
  if ((method === 'POST' || method === 'PUT' || method === 'PATCH') && typeof options.body === 'string') {
    try {
      const body = JSON.parse(options.body);
      if (body && typeof body === 'object' && !Array.isArray(body) && !('branchId' in body)) {
        body.branchId = Number(branchId);
        return { url: endpoint, options: { ...options, body: JSON.stringify(body) } };
      }
    } catch {
      // not JSON, leave as-is
    }
  }

  return { url: endpoint, options };
}

class ApiClient {
  private baseUrl: string;
  private token: string | null = null;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
    this.token = localStorage.getItem('token');
  }

  setToken(token: string) {
    this.token = token;
    localStorage.setItem('token', token);
  }

  clearToken() {
    this.token = null;
    localStorage.removeItem('token');
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const { url: filteredEndpoint, options: filteredOptions } = applyBranchFilter(endpoint, options);
    const url = `${this.baseUrl}${filteredEndpoint}`;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string> | undefined),
    };

    try {
      const response = await fetch(url, {
        ...filteredOptions,
        headers,
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ error: 'Request failed' }));
        throw new Error(error.error || 'Request failed');
      }

      return response.json();
    } catch (error) {
      console.error('API request error:', error);
      throw error;
    }
  }

  async get<T = any>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'GET' });
  }

  async post<T = any>(endpoint: string, data?: any): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: JSON.stringify(data ?? {}),
    });
  }

  async put<T = any>(endpoint: string, data?: any): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: JSON.stringify(data ?? {}),
    });
  }

  async delete<T = any>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'DELETE' });
  }
}

const api = new ApiClient(API_BASE_URL);

export default api;
