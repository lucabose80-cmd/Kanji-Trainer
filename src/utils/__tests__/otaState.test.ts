import { describe, expect, it } from 'vitest';
import { isOtaUpToDate } from '../otaState';

const downloaded = {
  manifestVersion: '2', runningVersion: 'builtin', nativeVersion: '1.0.5', storedVersion: '2', storedNativeVersion: '1.0.5',
};

describe('isOtaUpToDate', () => {
  it('does not load a downloaded or running update again', () => {
    expect(isOtaUpToDate(downloaded)).toBe(true);
    expect(isOtaUpToDate({ ...downloaded, runningVersion: '2', storedVersion: null })).toBe(true);
  });

  it('loads the update again after a new APK', () => {
    expect(isOtaUpToDate({ ...downloaded, nativeVersion: '1.0.6' })).toBe(false);
    expect(isOtaUpToDate({ ...downloaded, storedNativeVersion: null })).toBe(false);
  });

  it('loads a newer manifest', () => {
    expect(isOtaUpToDate({ ...downloaded, manifestVersion: '3' })).toBe(false);
  });
});
