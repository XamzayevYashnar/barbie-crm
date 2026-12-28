const CLOUDINARY_UPLOAD_SEGMENT = '/upload/';

export function getOptimizedImageUrl(url: string | null | undefined, width: number): string {
  if (!url) return '';
  if (!url.includes('res.cloudinary.com') || !url.includes(CLOUDINARY_UPLOAD_SEGMENT)) {
    return url;
  }
  const idx = url.indexOf(CLOUDINARY_UPLOAD_SEGMENT);
  if (idx === -1) return url;
  const prefix = url.slice(0, idx + CLOUDINARY_UPLOAD_SEGMENT.length);
  const rest = url.slice(idx + CLOUDINARY_UPLOAD_SEGMENT.length);
  // Skip if already transformed
  if (/^(?:[a-z]+_[^/]+,)*[a-z]+_[^/]+\//.test(rest) && !rest.startsWith('v')) {
    return url;
  }
  return `${prefix}f_auto,q_auto,c_limit,w_${width}/${rest}`;
}

export function getResponsiveImageSrcSet(
  url: string | null | undefined,
  widths: number[] = [360, 600, 900],
): string | undefined {
  if (!url || !url.includes('res.cloudinary.com') || !url.includes(CLOUDINARY_UPLOAD_SEGMENT)) {
    return undefined;
  }
  return widths.map((w) => `${getOptimizedImageUrl(url, w)} ${w}w`).join(', ');
}
