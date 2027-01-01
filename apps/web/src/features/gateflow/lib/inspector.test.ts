import { describe, expect, it } from 'vitest';
import { stageStates } from './inspector';

describe('request inspector', () => {
  it('stops each case where the gateway would', () => {
    expect(stageStates('bad_key')).toEqual([
      'stopped',
      'skipped',
      'skipped',
      'skipped',
      'skipped',
      'passed',
    ]);
    expect(stageStates('over_limit').indexOf('stopped')).toBe(2);
    expect(stageStates('internal').indexOf('stopped')).toBe(3);
    expect(stageStates('valid')).not.toContain('stopped');
  });
});
