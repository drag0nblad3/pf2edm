import React from 'react';
import { getCharacterInitials, useResolvedArtSrc } from '../lib/portraitRenderer';

interface ResolvedArtImgProps {
  src?: string | null;
  alt: string;
  className?: string;
}

/**
 * Renders an artwork `<img>` that transparently resolves virtual `sprite://` URIs
 * (e.g. sliced campaign backdrops and portraits) while passing ordinary image URLs through untouched.
 */
export const ResolvedArtImg: React.FC<ResolvedArtImgProps> = ({ src, alt, className }) => {
  const resolved = useResolvedArtSrc(src);
  if (!resolved) return null;
  return <img src={resolved} alt={alt} referrerPolicy="no-referrer" className={className} />;
};

interface ResolvedAvatarProps {
  src?: string | null;
  name: string;
  color?: string;
  className: string;
  bgClassName?: string;
  textClassName?: string;
}

/**
 * Renders a circular portrait avatar supporting both static image URLs and virtual `sprite://` URIs,
 * falling back cleanly to initials while slicing or when no portrait is assigned.
 */
export const ResolvedAvatar: React.FC<ResolvedAvatarProps> = ({
  src,
  name,
  color,
  className,
  bgClassName = 'bg-[#1A1F2B]',
  textClassName = 'text-[10px]',
}) => {
  const resolved = useResolvedArtSrc(src);
  if (resolved) {
    return (
      <img
        src={resolved}
        alt={name}
        referrerPolicy="no-referrer"
        className={`${className} object-cover object-top ${bgClassName}`}
      />
    );
  }
  return (
    <div
      className={`${className} flex items-center justify-center font-display font-bold ${textClassName} text-[#F3F4F6]`}
      style={{ backgroundColor: color || '#2A3347' }}
    >
      {getCharacterInitials(name)}
    </div>
  );
};
