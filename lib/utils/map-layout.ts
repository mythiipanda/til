import type { Node } from '@xyflow/react';

// The default layout has one column of branches on the right, or a tree
// below the starting topic on a narrow screen.
export function branchPosition(index: number, count: number, stacked: boolean) {
  return stacked
    ? { x: 44, y: (index + 1) * 170 }
    : { x: 484, y: (index - (count - 1) / 2) * 230 };
}

export function fitDefaultLayout(nodes: Node[], stacked: boolean): Node[] {
  const root = nodes[0];
  const wasStacked = root?.data.stacked;
  if (typeof wasStacked !== 'boolean' || stacked === wasStacked) return nodes;
  // Keep hand-positioned maps and pinned notes exactly where they were left.
  const branches = nodes.slice(1);
  if (root.position.x || root.position.y || branches.some((node, i) => {
    const expected = branchPosition(i, branches.length, wasStacked);
    return node.position.x !== expected.x || node.position.y !== expected.y;
  })) return nodes;
  return [
    { ...root, data: { ...root.data, stacked } },
    ...branches.map((node, i) => ({ ...node, position: branchPosition(i, branches.length, stacked) })),
  ];
}
