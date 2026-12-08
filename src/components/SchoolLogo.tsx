import React from 'react';
import { GraduationCap } from 'lucide-react';

interface SchoolLogoProps {
  logoUrl?: string;
  imageClassName?: string;
  fallbackClassName?: string;
}

export const SchoolLogo: React.FC<SchoolLogoProps> = ({
  logoUrl,
  imageClassName = 'h-6 w-6 object-contain',
  fallbackClassName = 'h-6 w-6',
}) =>
  logoUrl ? (
    <img src={logoUrl} alt="Logo sekolah" className={imageClassName} />
  ) : (
    <GraduationCap className={fallbackClassName} aria-hidden="true" />
  );
