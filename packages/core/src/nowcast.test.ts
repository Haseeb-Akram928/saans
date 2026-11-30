import { describe, expect, it } from 'vitest';
import { nowcast } from './nowcast.js';

describe('nowcast', () => {
  it('equals the value when air quality is steady', () => {
    expect(nowcast(Array(12).fill(20))).toBeCloseTo(20);
  });

  it('weights recent hours more heavily', () => {
    // w = 10/20 = 0.5 → (10·1 + 20·0.5) / (1 + 0.5)
    expect(nowcast([10, 20])).toBeCloseTo(13.333, 3);
  });

  it('never lets the weight fall below 0.5', () => {
    // raw w = 10/100 = 0.1, floored to 0.5 → (100 + 10·0.5) / 1.5
    expect(nowcast([100, 10])).toBeCloseTo(70);
  });

  it('keeps missing hours in position so later hours get the right weight', () => {
    // w = 0.5 → (10·1 + 20·0.25) / (1 + 0.25)
    expect(nowcast([10, null, 20])).toBeCloseTo(12);
  });

  it('needs at least 2 of the 3 most recent hours', () => {
    expect(nowcast([null, null, 30, 30, 30])).toBeNull();
    expect(nowcast([null, 10, 10])).toBeCloseTo(10);
    expect(nowcast([])).toBeNull();
  });

  it('ignores anything beyond 12 hours', () => {
    expect(nowcast([...Array(12).fill(10), 1000])).toBeCloseTo(10);
  });

  it('handles clean air (all zeros)', () => {
    expect(nowcast([0, 0, 0])).toBe(0);
  });
});
