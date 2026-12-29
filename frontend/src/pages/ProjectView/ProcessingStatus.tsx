// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import React, { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ProgressBar } from 'react-bootstrap';

interface ProcessingStatusProps {
  type: 'images' | 'ortho';
  /** Foto que está sendo analisada; no ortomosaico, o arquivo enviado. */
  file?: File;
  index: number;
  total: number;
  progress: number;
  status: string;
  /** Sem ele, não mostra o botão de cancelar. */
  onCancel?: () => void;
  /** Texto de apoio; o padrão pede para manter a janela aberta. */
  tip?: string;
}

// No ortomosaico, a barra vai até 40% no envio e o resto é a análise da IA
const ORTHO_UPLOAD_LIMIT = 40;

/** Espera do processamento: a foto em análise ou as etapas do ortomosaico, com a barra de progresso. */
const ProcessingStatus: React.FC<ProcessingStatusProps> = ({ type, file, index, total, progress, status, onCancel, tip }) => {
  const { t } = useTranslation();
  const photoRef = useRef<HTMLImageElement>(null);
  const percent = Math.round(progress);
  const done = percent >= 100;

  useEffect(() => {
    const photo = photoRef.current;
    if (!photo || !file) return;
    const url = URL.createObjectURL(file);
    photo.src = url;
    return () => URL.revokeObjectURL(url);
  }, [type, file]);

  const step = done ? 2 : percent < ORTHO_UPLOAD_LIMIT ? 0 : 1;

  return (
    <div className="processing">
      {type === 'images' ? (
        <div className={`processing-photo ${done ? 'is-done' : ''}`}>
          {file && <img ref={photoRef} alt="" />}
          <span className="photo-count">{t('project_view.photo_position', { number: index + 1, total })}</span>
        </div>
      ) : (
        <ol className="processing-steps">
          {['step_upload', 'step_analysis', 'step_result'].map((key, i) => (
            <li key={key} className={done || i < step ? 'is-done' : ''} aria-current={!done && i === step ? 'step' : undefined}>
              {t(`project_view.${key}`)}
            </li>
          ))}
        </ol>
      )}

      <div className="processing-line">
        <p role="status">{status}</p>
        <strong>{percent}%</strong>
      </div>
      <ProgressBar now={percent} aria-label={t('project_view.modal_upload_title')} />
      <p className="processing-tip">
        {tip ?? t(type === 'ortho' ? 'project_view.modal_process_ortho_tip' : 'project_view.modal_process_images_tip')}
      </p>
      {!done && onCancel && (
        <button type="button" className="btn btn-outline-danger" onClick={onCancel}>{t('project_view.modal_cancel_process')}</button>
      )}
    </div>
  );
};

export default ProcessingStatus;
