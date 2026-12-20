import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';
import { ApiError, fetchEspn } from '../../src/lib/api';

export function renderPage(ui) {
  return render(<MemoryRouter>{ui}</MemoryRouter>);
}

/**
 * Set the mocked fetchEspn implementation from a { resource: payload } map.
 * A payload may be an Error (rejected) or a function (custom response).
 */
export function mockEspn(handlers = {}) {
  vi.mocked(fetchEspn).mockImplementation((resource) => {
    const handler = handlers?.[resource];

    if (handler instanceof Error) return Promise.reject(handler);
    if (typeof handler === 'function') return Promise.resolve(handler(resource));
    if (handler === undefined) {
      return Promise.reject(new ApiError(`No mock response for ${resource}.`, 500));
    }

    return Promise.resolve(handler);
  });
}
