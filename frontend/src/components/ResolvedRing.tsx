import React from 'react';

/** Anel com a porcentagem de anomalias já resolvidas. */
const ResolvedRing: React.FC<{ resolved: number; total: number }> = ({ resolved, total }) => {
  // Só chega a 100% quando não falta nenhuma
  const percent = total > 0 ? Math.floor((resolved / total) * 100) : 0;
  return (
    <span className="resolved-ring" style={{ '--percent': `${percent}%` } as React.CSSProperties} aria-hidden="true">
      <span>{percent}%</span>
    </span>
  );
};

export default ResolvedRing;
