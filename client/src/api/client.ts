async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const baseUrl = import.meta.env.VITE_API_URL;
  options.headers = {
    ...options.headers,
    "Content-Type": "application/json",
  };
  const response = await fetch(`${baseUrl}${path}`, options);
  if (response.status === 204) {
    return undefined as T;
  }
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message ?? `HTTP error! status: ${response.status}`);
  }
  return data as T;
}

export default apiFetch;