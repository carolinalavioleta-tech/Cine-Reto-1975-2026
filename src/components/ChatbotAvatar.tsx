import { HelpCircle } from 'lucide-react';
import { useState } from 'react';

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

interface ChatbotAvatarProps {
  size?: AvatarSize;
  className?: string;
}

const SIZE_CLASSES: Record<AvatarSize, string> = {
  xs: 'h-5 w-5',
  sm: 'h-6 w-6',
  md: 'h-9 w-9',
  lg: 'h-14 w-14',
  xl: 'h-20 w-20',
};

const FALLBACK_ICON_CLASSES: Record<AvatarSize, string> = {
  xs: 'h-3.5 w-3.5',
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-7 w-7',
  xl: 'h-10 w-10',
};

export function ChatbotAvatar({ size = 'sm', className = '' }: ChatbotAvatarProps) {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex items-center justify-center rounded-full border border-[var(--md-cobalt)]/40 bg-gradient-to-br from-[var(--md-gold-container)] to-[var(--md-cobalt-container)] text-[var(--md-cobalt)] shrink-0 ${SIZE_CLASSES[size]} ${className}`}
      >
        <HelpCircle className={FALLBACK_ICON_CLASSES[size]} />
      </span>
    );
  }

  return (
    <img
      src="/src/assets/images/chatbot_host_avatar_1797428480820.jpg"
      alt="Icono del anfitrión del Chatbot de CINE RETO"
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`rounded-full object-cover object-top border border-[var(--md-cobalt)]/45 bg-[var(--md-gold-container)] shrink-0 ${SIZE_CLASSES[size]} ${className}`}
    />
  );
}
