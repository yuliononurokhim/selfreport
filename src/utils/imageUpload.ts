import { StudentThemeId } from '../types/slc';
import { assetUrl } from './assetUrl';

export interface StudentBannerTheme {
  id: StudentThemeId;
  label: string;
  gradientClass: string;
  badgeTextClass: string;
  softBgClass: string;
  borderClass: string;
  swatchClass: string;
  shadowClass: string;
}

export const STUDENT_BANNER_THEMES: StudentBannerTheme[] = [
  {
    id: 'blue',
    label: 'Biru Langit',
    gradientClass: 'from-[#1d63f5] via-[#2563eb] to-[#4f46e5]',
    badgeTextClass: 'text-[#1d63f5]',
    softBgClass: 'bg-[#f4f7fe]',
    borderClass: 'border-sky-200',
    swatchClass: 'bg-gradient-to-br from-[#1d63f5] to-[#4f46e5]',
    shadowClass: 'shadow-[0_10px_24px_-8px_rgba(37,99,235,0.55)]',
  },
  {
    id: 'emerald',
    label: 'Hijau Semangat',
    gradientClass: 'from-[#16b864] via-[#10b981] to-[#0a7b40]',
    badgeTextClass: 'text-emerald-700',
    softBgClass: 'bg-emerald-50/70',
    borderClass: 'border-emerald-200',
    swatchClass: 'bg-gradient-to-br from-[#16b864] to-[#0a7b40]',
    shadowClass: 'shadow-[0_10px_24px_-8px_rgba(22,184,100,0.55)]',
  },
  {
    id: 'indigo',
    label: 'Ungu Kreatif',
    gradientClass: 'from-[#7232f7] via-[#5d21de] to-[#4613b8]',
    badgeTextClass: 'text-violet-700',
    softBgClass: 'bg-violet-50/70',
    borderClass: 'border-violet-200',
    swatchClass: 'bg-gradient-to-br from-[#7232f7] to-[#4613b8]',
    shadowClass: 'shadow-[0_10px_24px_-8px_rgba(93,33,222,0.55)]',
  },
  {
    id: 'orange',
    label: 'Oranye Ceria',
    gradientClass: 'from-[#ff9600] via-[#ff7b00] to-[#ea580c]',
    badgeTextClass: 'text-orange-700',
    softBgClass: 'bg-amber-50/75',
    borderClass: 'border-amber-200',
    swatchClass: 'bg-gradient-to-br from-[#ff9600] to-[#ea580c]',
    shadowClass: 'shadow-[0_10px_24px_-8px_rgba(245,158,11,0.55)]',
  },
  {
    id: 'pink',
    label: 'Merah Muda',
    gradientClass: 'from-[#ec4899] via-[#e11d48] to-[#be185d]',
    badgeTextClass: 'text-rose-700',
    softBgClass: 'bg-rose-50/70',
    borderClass: 'border-rose-200',
    swatchClass: 'bg-gradient-to-br from-[#ec4899] to-[#be185d]',
    shadowClass: 'shadow-[0_10px_24px_-8px_rgba(236,72,153,0.55)]',
  },
];

export function getStudentTheme(themeId?: StudentThemeId): StudentBannerTheme {
  return (
    STUDENT_BANNER_THEMES.find((item) => item.id === themeId) ??
    STUDENT_BANNER_THEMES[0]
  );
}

export const SCHOOL_AVATAR_PRESETS: { label: string; url: string }[] = [
  {
    label: 'Avatar 1',
    url: assetUrl('/src/assets/images/avatar_student_1_1795411821471.jpg'),
  },
  {
    label: 'Avatar 2',
    url: assetUrl('/src/assets/images/avatar_student_2_1795411821585.jpg'),
  },
  {
    label: 'Avatar 3',
    url: assetUrl('/src/assets/images/avatar_student_3_1795411822037.jpg'),
  },
  {
    label: 'Avatar 4',
    url: assetUrl('/src/assets/images/avatar_student_4_1795411821553.jpg'),
  },
  {
    label: 'Avatar 5',
    url: assetUrl('/src/assets/images/avatar_student_5_1795411821679.jpg'),
  },
  {
    label: 'Avatar 6',
    url: assetUrl('/src/assets/images/avatar_student_6_1795411821848.jpg'),
  },
];

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const TARGET_SIZE_PX = 360;

/**
 * Center-crops and compresses a student's uploaded image to a 360x360 JPEG data URL
 * so it persists reliably inside browser localStorage without hitting quota limits.
 */
export async function compressStudentPhoto(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('File harus berupa gambar (JPG, PNG, atau WebP).');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Ukuran file terlalu besar. Pilih foto di bawah 15 MB.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const imageEl = new Image();
      imageEl.onload = () => resolve(imageEl);
      imageEl.onerror = () =>
        reject(new Error('Foto tidak dapat dibaca. Coba pilih file gambar lain.'));
      imageEl.src = objectUrl;
    });

    const minSide = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
    if (minSide <= 0) {
      throw new Error('Dimensi gambar tidak valid.');
    }

    const srcWidth = img.naturalWidth || img.width;
    const srcHeight = img.naturalHeight || img.height;
    const sx = Math.floor((srcWidth - minSide) / 2);
    const sy = Math.floor((srcHeight - minSide) / 2);

    const canvas = document.createElement('canvas');
    canvas.width = TARGET_SIZE_PX;
    canvas.height = TARGET_SIZE_PX;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Perangkat tidak mendukung pemrosesan gambar.');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, TARGET_SIZE_PX, TARGET_SIZE_PX);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, TARGET_SIZE_PX, TARGET_SIZE_PX);

    return canvas.toDataURL('image/jpeg', 0.84);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

const MAX_SCHOOL_LOGO_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_SCHOOL_LOGO_DIMENSION_PX = 512;
const MAX_SCHOOL_LOGO_DATA_URL_LENGTH = 480_000;

export async function compressSchoolLogo(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('File logo harus berupa gambar.');
  }
  if (file.size > MAX_SCHOOL_LOGO_UPLOAD_BYTES) {
    throw new Error('Ukuran logo terlalu besar. Pilih gambar di bawah 10 MB.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const imageEl = new Image();
      imageEl.onload = () => resolve(imageEl);
      imageEl.onerror = () =>
        reject(new Error('Logo tidak dapat dibaca. Coba pilih gambar lain.'));
      imageEl.src = objectUrl;
    });

    const sourceWidth = image.naturalWidth || image.width;
    const sourceHeight = image.naturalHeight || image.height;
    if (sourceWidth <= 0 || sourceHeight <= 0) {
      throw new Error('Dimensi logo tidak valid.');
    }

    const scale = Math.min(
      1,
      MAX_SCHOOL_LOGO_DIMENSION_PX / sourceWidth,
      MAX_SCHOOL_LOGO_DIMENSION_PX / sourceHeight
    );
    const canvas = document.createElement('canvas');
    let width = Math.max(1, Math.round(sourceWidth * scale));
    let height = Math.max(1, Math.round(sourceHeight * scale));

    while (true) {
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) {
        throw new Error('Perangkat tidak mendukung pemrosesan logo.');
      }

      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, width, height);
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      context.drawImage(image, 0, 0, width, height);

      const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
      if (dataUrl.length <= MAX_SCHOOL_LOGO_DATA_URL_LENGTH) return dataUrl;
      if (Math.max(width, height) <= 64) {
        throw new Error('Logo tidak dapat diperkecil ke ukuran penyimpanan yang aman.');
      }

      width = Math.max(1, Math.floor(width * 0.75));
      height = Math.max(1, Math.floor(height * 0.75));
    }
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
