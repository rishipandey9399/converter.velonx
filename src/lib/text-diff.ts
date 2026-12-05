export interface DiffHunk {
  type: 'equal' | 'add' | 'remove';
  line: string;
  leftLine?: number;
  rightLine?: number;
}

export function diffLines(leftText: string, rightText: string): DiffHunk[] {
  const a = leftText.split(/\r?\n/);
  const b = rightText.split(/\r?\n/);
  const n = a.length;
  const m = b.length;

  // LCS DP table (guarded for huge inputs)
  if (n * m > 400_000) {
    const hunks: DiffHunk[] = [];
    const maxLen = Math.max(n, m);
    for (let i = 0; i < maxLen; i++) {
      if (i < n && i < m && a[i] === b[i]) {
        hunks.push({ type: 'equal', line: a[i], leftLine: i + 1, rightLine: i + 1 });
      } else {
        if (i < n) hunks.push({ type: 'remove', line: a[i], leftLine: i + 1 });
        if (i < m) hunks.push({ type: 'add', line: b[i], rightLine: i + 1 });
      }
    }
    return hunks;
  }

  const dp: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (a[i] === b[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
      else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const hunks: DiffHunk[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      hunks.push({ type: 'equal', line: a[i], leftLine: i + 1, rightLine: j + 1 });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      hunks.push({ type: 'remove', line: a[i], leftLine: i + 1 });
      i++;
    } else {
      hunks.push({ type: 'add', line: b[j], rightLine: j + 1 });
      j++;
    }
  }
  while (i < n) {
    hunks.push({ type: 'remove', line: a[i], leftLine: i + 1 });
    i++;
  }
  while (j < m) {
    hunks.push({ type: 'add', line: b[j], rightLine: j + 1 });
    j++;
  }
  return hunks;
}
