/** 5E: audit diff and labels (FR-LT-010). */
import { describe, expect, it } from 'vitest';
import { actionLabel, diff } from '../../src/server/services/audit-log';

describe('diff', () => {
  it('lists only changed top-level fields, nested values as JSON', () => {
    expect(
      diff(
        { status: 'new', assignedTo: null, notes: 'a', tags: ['x'] },
        { status: 'contacted', assignedTo: 'u1', notes: 'a', tags: ['x', 'y'] },
      ),
    ).toEqual([
      { field: 'status', before: 'new', after: 'contacted' },
      { field: 'assignedTo', before: '—', after: 'u1' },
      { field: 'tags', before: '["x"]', after: '["x","y"]' },
    ]);
  });

  it('handles creation, deletion and plain values', () => {
    expect(diff(null, { name: 'Shah' })).toEqual([{ field: 'name', before: '—', after: 'Shah' }]);
    expect(diff({ name: 'Shah' }, null)).toEqual([{ field: 'name', before: 'Shah', after: '—' }]);
    expect(diff('a', 'b')).toEqual([{ field: 'value', before: 'a', after: 'b' }]);
    expect(diff({ a: 1 }, { a: 1 })).toEqual([]);
  });
});

describe('actionLabel', () => {
  it('reads plainly, including generated actions', () => {
    expect(actionLabel('auth.login')).toBe('Logged in');
    expect(actionLabel('member.status.on_hold')).toBe('Status changed to on hold');
    expect(actionLabel('approval.slug_rejected')).toBe('Rejected slug');
    expect(actionLabel('something.new')).toBe('something.new');
  });
});
