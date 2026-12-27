interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  useCustomLogo?: boolean;
  decorative?: boolean;
  className?: string;
}

/**
 * Renders /brand/logo.png when enabled, falling back to the inline SVG mark.
 */
export function BrandLogo({
  size = 'md',
  useCustomLogo = false,
  decorative = false,
  className = '',
}: BrandLogoProps) {
  const dims =
    size === 'sm' ? 'h-8 w-auto' : size === 'lg' ? 'h-12 w-auto' : 'h-10 w-auto';

  if (useCustomLogo) {
    return (
      <picture className="shrink-0">
        <source srcSet="/brand/logo.webp" type="image/webp" />
        <img
          src="/brand/logo.png"
          alt={decorative ? '' : 'Bajrang Jewellers'}
          aria-hidden={decorative || undefined}
          width={393}
          height={512}
          decoding="async"
          className={`${dims} shrink-0 object-contain ${className}`}
        />
      </picture>
    );
  }

  return (
    <img
      src="/brand/logo-mark.svg"
      alt={decorative ? '' : 'Bajrang Jewellers'}
      aria-hidden={decorative || undefined}
      width={64}
      height={64}
      decoding="async"
      className={`${dims} shrink-0 object-contain ${className}`}
    />
  );
}
