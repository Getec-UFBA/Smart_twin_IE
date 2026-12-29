// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import React, { useState } from 'react';
import { FaBuilding } from 'react-icons/fa';
import './style.css';

/** Foto de capa da edificação; sem foto (ou com link quebrado), mostra um espaço neutro. */
const BuildingPhoto: React.FC<{ src?: string }> = ({ src }) => {
  const [failedSrc, setFailedSrc] = useState<string>();

  if (!src || src === failedSrc) {
    return <span className="building-photo is-empty"><FaBuilding aria-hidden="true" /></span>;
  }
  return <img className="building-photo" src={src} alt="" loading="lazy" onError={() => setFailedSrc(src)} />;
};

export default BuildingPhoto;
