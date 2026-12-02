import React, { useState } from 'react';
import { useClientProfile } from '../lib/clientProfiles';

const SIZES = {
  xs: 'w-8 h-8 text-xs',
  sm: 'w-9 h-9 text-sm',
  base: 'w-10 h-10 text-base',
  md: 'w-12 h-12 text-xl',
  lg: 'w-14 h-14 text-2xl',
};

const TONES = {
  light:   'bg-[#dde1ff] text-[#001359]',
  primary: 'bg-primary text-on-primary',
};

/** Foto redonda com a inicial do nome como alternativa (sem foto ou se a imagem falhar). */
export default function Avatar({ src, name = '', size = 'md', tone = 'light', className = '' }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = !!src && failedSrc !== src;
  const initial = (name.trim().charAt(0) || '?').toUpperCase();

  return (
    <div
      className={`${SIZES[size] || SIZES.md} ${TONES[tone] || TONES.light} rounded-full overflow-hidden flex items-center justify-center font-black flex-shrink-0 shadow-inner ${className}`}
    >
      {showImage ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          onError={() => setFailedSrc(src)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{initial}</span>
      )}
    </div>
  );
}

/** Avatar de um aluno a partir do id da ficha: vai buscar a foto da conta do aluno. */
export function ClientAvatar({ clientId, name, size = 'md', tone = 'light', className = '' }) {
  const profile = useClientProfile(clientId);
  return <Avatar src={profile?.avatarUrl} name={name} size={size} tone={tone} className={className} />;
}
