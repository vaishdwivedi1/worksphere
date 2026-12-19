// src/services/api.js

export const API_BASE_URL = "http://localhost:5000";

// Optional explicit override (kept for compatibility)
let authToken = null;

export const setAuthToken = (token) => {
  authToken = token;

  if (token) {
    localStorage.setItem("authToken", token);
  } else {
    localStorage.removeItem("authToken");
  }
};

export const clearAuthToken = () => {
  authToken = null;
  localStorage.removeItem("authToken");
};

// Prefer in-memory token; fall back to localStorage.
const getToken = () => authToken || localStorage.getItem("authToken");

const request = async (endpoint, method = "GET", data = null, headers = {}) => {
  const url = `${API_BASE_URL}${endpoint}`;
  const token = getToken();

  const isFormData = data instanceof FormData;

  const requestHeaders = {
    Accept: "*/*",
    ...(token && { Authorization: `Bearer ${token}` }),
    ...headers,
  };

  // Do not manually set Content-Type for FormData.
  // fetch automatically adds multipart/form-data with its boundary.
  if (!isFormData) {
    requestHeaders["Content-Type"] =
      headers["Content-Type"] || "application/json";
  }

  const options = {
    method,
    headers: requestHeaders,
  };

  if (data && ["POST", "PUT", "PATCH"].includes(method)) {
    options.body = isFormData ? data : JSON.stringify(data);
  }

  try {
    const response = await fetch(url, options);

    const responseData = await response.json();

    if (!response.ok) {
      throw {
        status: response.status,
        message: responseData.message || response.statusText,
        data: responseData,
      };
    }

    return responseData;
  } catch (error) {
    if (error.status) throw error;

    throw {
      status: 500,
      message: "Network Error - Failed to connect to server",
      data: null,
    };
  }
};

export const api = {
  get: (endpoint, headers = {}) => request(endpoint, "GET", null, headers),

  post: (endpoint, data, headers = {}) =>
    request(endpoint, "POST", data, headers),

  put: (endpoint, data, headers = {}) =>
    request(endpoint, "PUT", data, headers),

  patch: (endpoint, data, headers = {}) =>
    request(endpoint, "PATCH", data, headers),

  delete: (endpoint, headers = {}) =>
    request(endpoint, "DELETE", null, headers),
};
