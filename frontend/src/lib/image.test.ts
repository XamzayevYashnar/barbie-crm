import { describe, expect, it } from 'vitest';
import { getOptimizedImageUrl, getResponsiveImageSrcSet } from './image';

describe('Cloudinary image helpers', () => {
  const sample = 'https://res.cloudinary.com/demo/image/upload/v1700000000/bella-style/products/dress.jpg';

  it('inserts optimization and width transform for Cloudinary URLs', () => {
    expect(getOptimizedImageUrl(sample, 600)).toBe(
      'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_600/v1700000000/bella-style/products/dress.jpg',
    );
  });

  it('leaves non-Cloudinary URLs untouched and returns undefined srcSet', () => {
    const external = 'https://example.com/photo.jpg';
    expect(getOptimizedImageUrl(external, 600)).toBe(external);
    expect(getResponsiveImageSrcSet(external)).toBeUndefined();
  });

  it('builds a responsive srcSet for Cloudinary URLs', () => {
    const srcSet = getResponsiveImageSrcSet(sample, [360, 720]);
    expect(srcSet).toContain('w_360/v1700000000/bella-style/products/dress.jpg 360w');
    expect(srcSet).toContain('w_720/v1700000000/bella-style/products/dress.jpg 720w');
  });
});
