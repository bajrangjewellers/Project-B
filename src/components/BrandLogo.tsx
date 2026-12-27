interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  useCustomLogo?: boolean;
  className?: string;
}

/**
 * Renders /brand/logo.png when enabled, falling back to the inline SVG mark.
 */
export function BrandLogo({ size = 'md', useCustomLogo = false, className = '' }: BrandLogoProps) {
  const dims =
    size === 'sm' ? 'h-8 w-auto' : size === 'lg' ? 'h-12 w-auto' : 'h-10 w-auto';

  const src = useCustomLogo ? '/brand/logo.png' : '/brand/logo-mark.svg';

  return (
    <img
      src={src}
      alt="Bajrang Jewellers"
      className={`${dims} shrink-0 object-contain ${className}`}
    />
  );
}
