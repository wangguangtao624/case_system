export const progressCategories = [
  { key: 'function', title: '功能测试进度汇总', label: '功能用例' },
  { key: 'stress', title: '压测测试进度汇总', label: '压测用例' },
  { key: 'other', title: '其他测试进度汇总', label: '其他用例' },
] as const;

export type ProgressCategory = typeof progressCategories[number]['key'];

function progressCategory(value: string | null | undefined): ProgressCategory {
  const name = (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ').replace(/^fw /, '');
  switch (name) {
    case 'function test':
    case 'function safety test':
    case 'functional safety test':
      return 'function';
    case 'stress test':
      return 'stress';
    default:
      return 'other';
  }
}

// Classify each case once. A module may contain several test categories.
export function groupProgressCases<T extends { testCategory?: string | null }>(cases: readonly T[]) {
  const groups: Record<ProgressCategory, T[]> = { function: [], stress: [], other: [] };
  for (const item of cases) groups[progressCategory(item.testCategory)].push(item);
  return groups;
}
