import React, { useEffect, useState } from 'react';

interface StudentAvatarProps {
  src: string;
  name: string;
  sizeClass?: string;
}

export const StudentAvatar: React.FC<StudentAvatarProps> = ({
  src,
  name,
  sizeClass = 'w-12 h-12',
}) => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  const initials = name
    .split(' ')
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  if (hasError || !src) {
    return (
      <div
        className={`${sizeClass} rounded-xl bg-sky-100 text-sky-800 font-display font-bold flex items-center justify-center shrink-0 border border-sky-200 select-none`}
        aria-label={name}
      >
        {initials}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`Avatar ${name}`}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`${sizeClass} rounded-xl object-cover shrink-0 border border-slate-200 bg-slate-100`}
    />
  );
};
