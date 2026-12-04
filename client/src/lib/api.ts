
const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

type ApiOptions = Omit<RequestInit, "credentials">;

export async function api<T>(
  path: string,
  options: ApiOptions = {}
): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      typeof data.message === "string"
        ? data.message
        : `Request failed (${response.status})`
    );
  }

  return data as T;
}

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
};

export async function register(
  name: string,
  email: string,
  password: string
) {
  return api<{ user: CurrentUser }>("/auth/register", {
    method: "POST",
    body: JSON.stringify({ name, email, password }),
  });
}

export async function login(email: string, password: string) {
  return api<{ user: CurrentUser }>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export async function getCurrentUser() {
  return api<{ user: CurrentUser }>("/auth/me");
}

export async function logout() {
  return api<{ message: string }>("/auth/logout", {
    method: "POST",
  });
}


export type ApiCategory = {
  _id: string;
  name: string;
  position: number;
};

export type ApiBookmark = {
  _id: string;
  title: string;
  url: string;
  description: string;
  categoryId: string | null;
  isFavorite: boolean;
  position: number;
  customFields?: Record<string, string | number | boolean | null>;
};

export type ApiColumn = {
  _id: string;
  name: string;
  key: string;
  type: "text" | "url" | "number" | "date" | "select" | "checkbox";
  options: string[];
  position: number;
};

export async function listCategories() {
  return api<{ categories: ApiCategory[] }>("/categories");
}

export async function createCategory(name: string) {
  return api<{ category: ApiCategory }>("/categories", {
    method: "POST",
    body: JSON.stringify({ name }),
  });
}

export async function updateCategory(
  id: string,
  data: { name?: string; position?: number }
) {
  return api<{ category: ApiCategory }>(`/categories/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export async function deleteCategory(id: string) {
  return api<{ message: string }>(`/categories/${id}`, {
    method: "DELETE",
  });
}

export async function listBookmarks(search = "") {
  const query = search ? `?search=${encodeURIComponent(search)}` : "";
  return api<{ bookmarks: ApiBookmark[] }>(`/bookmarks${query}`);
}

export async function createBookmark(data: {
  title: string;
  url: string;
  description?: string;
  categoryId?: string | null;
  customFields?: Record<string, string | number | boolean | null>;
}) {
  return api<{ bookmark: ApiBookmark }>("/bookmarks", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function deleteBookmark(id: string) {
  return api<{ message: string }>(`/bookmarks/${id}`, {
    method: "DELETE",
  });
}

export async function listColumns() {
  return api<{ columns: ApiColumn[] }>("/columns");
}

export async function createColumn(data: {
  name: string;
  key: string;
  type: ApiColumn["type"];
  options?: string[];
  position?: number;
}) {
  return api<{ column: ApiColumn }>("/columns", {
    method: "POST",
    body: JSON.stringify(data),
  });
}


export async function updateBookmark(
  id: string,
  data: Partial<{
    title: string;
    url: string;
    description: string;
    categoryId: string | null;
    isFavorite: boolean;
    position: number;
    customFields: Record<string, string | number | boolean | null>;
  }>
) {
  return api<{ bookmark: ApiBookmark }>(`/bookmarks/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export async function updateColumn(
  id: string,
  data: { name?: string; type?: string; options?: string[]; position?: number }
) {
  return api<ApiColumn>(`/columns/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export async function deleteColumn(id: string) {
  return api<{ message: string }>(`/columns/${id}`, {
    method: "DELETE",
  });
}