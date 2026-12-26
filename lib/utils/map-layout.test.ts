import { describe, expect, it } from 'vitest';
import { branchPosition, fitDefaultLayout } from './map-layout';

const nodes = [
  { id: 'root', position: { x: 0, y: 0 }, data: { stacked: false } },
  ...[0, 1, 2].map(i => ({ id: String(i), position: branchPosition(i, 3, false), data: {} })),
];

describe('Map layout', () => {
  it('stacks branches on a narrow screen and restores their columns on desktop', () => {
    const mobile = fitDefaultLayout(nodes, true);
    expect(mobile[0].data.stacked).toBe(true);
    expect(mobile[1].position.x).toBeLessThan(100);
    expect(mobile[1].position.y).toBeGreaterThan(0);
    expect(fitDefaultLayout(mobile, false)).toEqual(nodes);
  });

  it('preserves manual positions across orientation changes', () => {
    const moved = [...nodes, { id: 'custom', position: { x: 7, y: 10 }, data: {} }];
    expect(fitDefaultLayout(moved, true)).toBe(moved);
  });
});
