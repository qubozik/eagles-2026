export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

const GENERIC_ERROR =
  "We couldn't load this data right now. Please try again in a moment.";

const MESSAGES_BY_STATUS = {
  400: "That data request wasn't valid. Please try again later.",
  404: "We couldn't find that data.",
  502: "ESPN's data service isn't responding right now. Please try again shortly.",
  503: "ESPN's data service isn't responding right now. Please try again shortly.",
  504: "ESPN's data service took too long to respond. Please try again shortly.",
};

function messageForStatus(status) {
  return MESSAGES_BY_STATUS[status] || GENERIC_ERROR;
}

/**
 * Fetch one allowlisted ESPN resource through our same-origin proxy.
 *
 * @param {string} resource
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<any>} raw ESPN payload
 */
export async function fetchEspn(resource, { signal } = {}) {
  let response;

  try {
    response = await fetch(`/api/espn?resource=${encodeURIComponent(resource)}`, {
      headers: { Accept: 'application/json' },
      signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new ApiError(
      "We couldn't reach the stats service. Check your connection and try again.",
      0,
    );
  }

  if (!response.ok) {
    throw new ApiError(messageForStatus(response.status), response.status);
  }

  try {
    return await response.json();
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new ApiError(
      "We couldn't read the data ESPN sent. Please try again.",
      response.status,
    );
  }
}
