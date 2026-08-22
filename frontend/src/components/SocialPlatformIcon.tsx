import { FaFacebookF, FaInstagram, FaTiktok, FaYoutube } from 'react-icons/fa6';

export type SocialPlatform = 'instagram' | 'facebook' | 'tiktok' | 'youtube';

export function SocialPlatformIcon({ platform, className }: { platform: SocialPlatform; className?: string }) {
  const Icon = {
    instagram: FaInstagram,
    facebook: FaFacebookF,
    tiktok: FaTiktok,
    youtube: FaYoutube,
  }[platform];
  return <Icon className={className} aria-hidden="true" focusable="false" />;
}
