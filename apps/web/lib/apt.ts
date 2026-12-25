import axios from "axios";

const AUTH_KEYS = ["authToken", "userEmail", "userName", "userId", "userPhoto"];

const api = axios.create({ baseURL: "/api" });

api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("authToken");
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && typeof window !== "undefined") {
      for (const key of AUTH_KEYS) localStorage.removeItem(key);
      const next = window.location.pathname + window.location.search;
      window.location.href = `/signin?next=${encodeURIComponent(next)}`;
    }
    return Promise.reject(error);
  }
);

export default api;
