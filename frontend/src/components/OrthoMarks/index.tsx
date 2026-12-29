// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import React from 'react';
import { useTranslation } from 'react-i18next';
import './style.css';

// Marcações da IA no ortomosaico da apresentação, em % da imagem. Conferidas uma a uma e nomeadas
// pelo que aparece na foto; as repetidas ficam sem nome, e as menores
// têm uma folga em volta para aparecerem no celular
const MARKS: Array<{ box: [number, number, number, number]; name?: string; below?: boolean }> = [
  { box: [40.84, 39.12, 5.58, 5.77], name: 'hatch' },
  { box: [31.85, 39.56, 5.73, 5.6] },
  { box: [27.95, 45.71, 5.33, 4.95], name: 'loose_tiles', below: true },
  { box: [13.58, 23.41, 9.09, 7.53], name: 'debris' },
  { box: [75.3, 65.4, 3.5, 3.7], name: 'plants' },
  { box: [69.6, 59.6, 3.5, 3.7] },
  { box: [25.1, 64.4, 3.5, 3.7], name: 'tile_gap', below: true },
];

/** Anomalias desenhadas sobre o ortomosaico. O elemento de fora precisa ter o tamanho exato da imagem. */
const OrthoMarks: React.FC = () => {
  const { t } = useTranslation();
  return (
    <ul className="ortho-marks">
      {MARKS.map(({ box: [left, top, width, height], name, below }) => (
        <li key={`${left}-${top}`} style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` }}>
          {name && <span className={below ? 'is-below' : undefined}>{t(`home.mark_${name}`)}</span>}
        </li>
      ))}
    </ul>
  );
};

export default OrthoMarks;
