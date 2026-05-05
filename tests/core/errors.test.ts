import { describe, it, expect } from 'vitest';
import { MpowersError, formatError } from '../../src/core/errors.js';

describe('formatError', () => {
  it('formats error with all three parts', () => {
    const result = formatError('File not found', 'Path does not exist', 'Check the path');
    expect(result).toBe('[ERROR] File not found -- Path does not exist -- Check the path');
  });

  it('handles empty strings', () => {
    const result = formatError('', '', '');
    expect(result).toBe('[ERROR]  --  -- ');
  });
});

describe('MpowersError', () => {
  it('creates error with formatted message', () => {
    const err = new MpowersError('what', 'why', 'fix');
    expect(err.message).toBe('[ERROR] what -- why -- fix');
    expect(err.what).toBe('what');
    expect(err.why).toBe('why');
    expect(err.fix).toBe('fix');
    expect(err.name).toBe('MpowersError');
  });

  it('is instanceof Error', () => {
    const err = new MpowersError('a', 'b', 'c');
    expect(err).toBeInstanceOf(Error);
    expect(err).toBeInstanceOf(MpowersError);
  });
});
