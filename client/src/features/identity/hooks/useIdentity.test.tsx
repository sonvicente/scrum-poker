import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useIdentity } from './useIdentity';

describe('useIdentity', () => {
  it('has no identity until a name is set', () => {
    const { result } = renderHook(() => useIdentity());
    expect(result.current.identity).toBeNull();
  });

  it('generates a clientId once and reuses it after remount', () => {
    const first = renderHook(() => useIdentity());
    act(() => first.result.current.setName('Ana'));
    const id = first.result.current.identity?.clientId;
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    first.unmount();

    const second = renderHook(() => useIdentity());
    expect(second.result.current.identity?.clientId).toBe(id);
  });

  it('persists the name across mounts', () => {
    const first = renderHook(() => useIdentity());
    act(() => first.result.current.setName('Ana'));
    first.unmount();
    const second = renderHook(() => useIdentity());
    expect(second.result.current.identity?.name).toBe('Ana');
  });

  it('keeps the same clientId when the name changes', () => {
    const { result } = renderHook(() => useIdentity());
    act(() => result.current.setName('Ana'));
    const id = result.current.identity?.clientId;
    act(() => result.current.setName('Ana Maria'));
    expect(result.current.identity).toEqual({ clientId: id, name: 'Ana Maria' });
  });
});
