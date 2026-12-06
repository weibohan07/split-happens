export async function api(path, { method = 'GET', body, file } = {}) {
  let response;
  try {
    response = await fetch('/api' + path, {
      method,
      headers:
        file || body !== undefined
          ? { 'Content-Type': file ? file.type : 'application/json' }
          : undefined,
      body: file || (body === undefined ? undefined : JSON.stringify(body)),
    });
  } catch {
    throw new Error(
      'Could not reach Split Happens. Check your connection and try again.',
    );
  }
  if (response.status === 204) return null;

  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw Object.assign(
      new Error(data?.error || 'The request failed. Please try again.'),
      {
        status: response.status,
      },
    );
  }
  return data;
}

// Remember just the selected household for this tab. All household data comes from the API.
export function selectedHousehold(userId) {
  try {
    return sessionStorage.getItem('split-household-' + userId);
  } catch {
    return null;
  }
}

export function rememberHousehold(userId, householdId) {
  try {
    sessionStorage.setItem('split-household-' + userId, householdId);
  } catch {
    // The household switcher also works with browser storage disabled.
  }
}
