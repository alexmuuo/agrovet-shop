// Base URL of the Flask API.
//
// The API now runs as a Vercel function on the same domain as the website,
// so the default is the relative path "/api" (no CORS, nothing to configure).
// Set VITE_API_URL at build time only to point the site at a different API,
// for example "https://example.com/api".
export const API_BASE_URL = (import.meta.env.VITE_API_URL || "/api").replace(
  /\/+$/,
  ""
);
