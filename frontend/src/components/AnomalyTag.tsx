// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import React from 'react';
import { useTranslation } from 'react-i18next';

/** Etiqueta sobre a foto: quantas anomalias a IA achou nela. */
const AnomalyTag: React.FC<{ count: number }> = ({ count }) => {
  const { t } = useTranslation();
  return (
    <span className={`anomaly-tag ${count > 0 ? 'is-pending' : ''}`}>
      {count > 0 ? t('project_view.anomalies_found', { count }) : t('project_view.photo_clear')}
    </span>
  );
};

export default AnomalyTag;
