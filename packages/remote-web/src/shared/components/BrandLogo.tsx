interface BrandLogoProps {
  className?: string;
  alt?: string;
}

export function BrandLogo({
  className = "h-8 w-auto",
  alt = "Vibe Kanban",
}: BrandLogoProps) {
  return (
    <picture>
      <source
        srcSet="/istari-logo.svg"
        media="(prefers-color-scheme: dark)"
      />
      <img src="/istari-logo.svg" alt={alt} className={className} />
    </picture>
  );
}
