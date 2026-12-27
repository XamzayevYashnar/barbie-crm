import { describe, expect, it } from 'vitest';
import { MAX_IMAGE_BYTES, validateImageFile } from './upload';

describe('validateImageFile', () => {
  it('accepts valid JPEG, PNG, and WebP files within 5 MB', () => {
    const jpg = new File([new Uint8Array([1, 2, 3])], 'photo.jpg', { type: 'image/jpeg' });
    const png = new File([new Uint8Array([1, 2, 3])], 'photo.png', { type: 'image/png' });
    const webp = new File([new Uint8Array([1, 2, 3])], 'photo.webp', { type: 'image/webp' });

    expect(() => validateImageFile(jpg)).not.toThrow();
    expect(() => validateImageFile(png)).not.toThrow();
    expect(() => validateImageFile(webp)).not.toThrow();
  });

  it('rejects unsupported file types', () => {
    const pdf = new File([new Uint8Array([1, 2, 3])], 'doc.pdf', { type: 'application/pdf' });
    expect(() => validateImageFile(pdf)).toThrow();
  });

  it('rejects empty files and files exceeding 5 MB', () => {
    const empty = new File([], 'empty.jpg', { type: 'image/jpeg' });
    const big = new File([new Uint8Array(MAX_IMAGE_BYTES + 1)], 'big.png', { type: 'image/png' });

    expect(() => validateImageFile(empty)).toThrow();
    expect(() => validateImageFile(big)).toThrow();
  });
});
