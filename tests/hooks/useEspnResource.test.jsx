import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { ApiError, fetchEspn } from '../../src/lib/api';
import { useEspnResource } from '../../src/hooks/useEspnResource';

vi.mock('../../src/lib/api', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, fetchEspn: vi.fn() };
});

describe('useEspnResource', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loads data and exposes loading/error state', async () => {
    fetchEspn.mockResolvedValue({ events: [] });

    const { result } = renderHook(() => useEspnResource('schedule'));

    expect(result.current.loading).toBe(true);
    expect(result.current.data).toBeNull();
    expect(result.current.error).toBeNull();

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.data).toEqual({ events: [] });
    expect(result.current.error).toBeNull();
    expect(fetchEspn).toHaveBeenCalledWith('schedule', {
      signal: expect.anything(),
    });
  });

  it('preserves ApiError details on failure', async () => {
    fetchEspn.mockRejectedValue(new ApiError("ESPN's data service isn't responding right now.", 502));

    const { result } = renderHook(() => useEspnResource('roster'));

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.data).toBeNull();
    expect(result.current.error).toBeInstanceOf(ApiError);
    expect(result.current.error.status).toBe(502);
  });

  it('refetches when refresh is called', async () => {
    fetchEspn
      .mockResolvedValueOnce({ events: ['first'] })
      .mockResolvedValueOnce({ events: ['second'] });

    const { result } = renderHook(() => useEspnResource('schedule'));
    await waitFor(() => expect(result.current.loading).toBe(false));

    result.current.refresh();

    await waitFor(() => expect(fetchEspn).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(result.current.data).toEqual({ events: ['second'] }));
  });
});
