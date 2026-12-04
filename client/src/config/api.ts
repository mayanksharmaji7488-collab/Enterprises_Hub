const configuredApiUrl = import.meta.env.VITE_API_URL?.trim().replace(/\/$/, "");

// Vite proxies /api to the local server in development. Production must set
// VITE_API_URL to the public Render API URL, including its /api suffix.
const API_BASE_URL = configuredApiUrl || (import.meta.env.DEV ? "/api" : "");

if (!API_BASE_URL) {
  throw new Error("VITE_API_URL must be configured for production builds.");
}

export default API_BASE_URL;
