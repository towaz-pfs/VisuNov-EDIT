/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Image as ImageIcon } from 'lucide-react';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  fallbackColor?: string;
}

export default function SafeImage({
  src,
  alt,
  className = '',
  fallbackLabel,
  fallbackColor,
}: SafeImageProps) {
  const [hasError, setHasError] = useState(!src);

  useEffect(() => {
    setHasError(!src);
  }, [src]);

  if (hasError || !src) {
    const initial = (fallbackLabel || alt || '?').trim().slice(0, 1);
    return (
      <div
        className={`flex items-center justify-center bg-slate-200/80 text-slate-500 select-none ${className}`}
        style={
          fallbackColor
            ? { backgroundColor: `${fallbackColor}22`, color: fallbackColor }
            : undefined
        }
        aria-label={alt}
      >
        {fallbackLabel ? (
          <span className="text-xs font-semibold">{initial}</span>
        ) : (
          <ImageIcon className="w-4 h-4 opacity-60" />
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
