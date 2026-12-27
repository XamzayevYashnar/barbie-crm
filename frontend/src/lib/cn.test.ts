import { describe, expect, it } from 'vitest';
import { cn } from './cn';

describe('cn helper', () => {
  it('merges conditional and conflicting Tailwind classes', () => {
    const isHidden = false;
    expect(cn('px-2 py-1', 'px-4', isHidden && 'hidden')).toBe('py-1 px-4');
  });
});
