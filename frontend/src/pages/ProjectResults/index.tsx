import React, { useState, useEffect } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, Form, Dropdown, Alert, Modal } from 'react-bootstrap';
import api from '../../services/api';
import AnomalyTag from '../../components/AnomalyTag';
import '../ReviewImages/style.css';
import '../ProjectView/style.css';
import './style.css';
import { FaDownload } from 'react-icons/fa';

interface IImage {
  url: string;
  detections?: any[];
}

interface IInspection {
  id: string;
  inspectionObjective: string;
}

const ProjectResults: React.FC = () => {
  const { t } = useTranslation();
  const { id: projectId } = useParams<{ id: string }>();
  const location = useLocation();
  
  const [images, setImages] = useState<IImage[]>([]);
  const [inspections, setInspections] = useState<IInspection[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<{ [key: string]: { saving: boolean; error: string | null; success: boolean } }>({});
  const [expandedImage, setExpandedImage] = useState<{ url: string; index: number } | null>(null);
  const [selectedGlobalInspectionId, setSelectedGlobalInspectionId] = useState<string>('');

  useEffect(() => {
    if (location.state && location.state.processedImages) {
      setImages(location.state.processedImages);
    } else {
      setError(t('project_results.error_no_images'));
    }

    const fetchInspections = async () => {
      try {
        const response = await api.get(`/projects/${projectId}`);
        const fetchedInspections = response.data.inspections || [];
        setInspections(fetchedInspections);
        if (fetchedInspections.length > 0) {
          setSelectedGlobalInspectionId(fetchedInspections[0].id);
        }
      } catch (err) {
        console.error('Erro ao buscar inspeções:', err);
        setError(t('project_results.error_load_insp'));
      }
    };

    if (projectId) {
      fetchInspections();
    }
  }, [location.state, projectId, t]);

  const handleSaveToInspection = async (imageUrl: string, detections: any[], inspectionId: string) => {
    if (!projectId || !inspectionId) {
      setSaveStatus(prev => ({
        ...prev,
        [imageUrl]: { saving: false, error: t('project_results.error_invalid_ids'), success: false }
      }));
      return;
    }

    setSaveStatus(prev => ({
      ...prev,
      [imageUrl]: { saving: true, error: null, success: false }
    }));

    try {
      const response = await fetch(`${api.defaults.baseURL}${imageUrl}`);
      const blob = await response.blob();
      const reader = new FileReader();
      reader.readAsDataURL(blob);
      reader.onloadend = async () => {
        const base64data = reader.result;
        await api.post(`/projects/${projectId}/inspections/${inspectionId}/save-image`, {
          imageData: base64data,
          detections: JSON.stringify(detections),
        });

        setSaveStatus(prev => ({
          ...prev,
          [imageUrl]: { saving: false, error: null, success: true }
        }));
      };
    } catch (err) {
      console.error('Erro ao salvar imagem na inspeção:', err);
      const errorMessage = (err as any).response?.data?.error || t('project_results.error_save_image');
      setSaveStatus(prev => ({
        ...prev,
        [imageUrl]: { saving: false, error: errorMessage, success: false }
      }));
    }
  };

  const handleSaveAllToSelected = async () => {
    if (!selectedGlobalInspectionId) {
      alert(t('project_results.select_insp_first'));
      return;
    }

    const unsavedImages = images.filter(img => !saveStatus[img.url]?.success && !saveStatus[img.url]?.saving);
    
    for (const image of unsavedImages) {
      handleSaveToInspection(image.url, image.detections || [], selectedGlobalInspectionId);
    }
  };

  const handleDownloadImage = (imageUrl: string, filename: string) => {
    const link = document.createElement('a');
    link.href = `${api.defaults.baseURL}${imageUrl}`;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const backLink = <Link to={`/projetos/${projectId}`} className="project-back">{t('project_results.back_to_project')}</Link>;

  if (error && images.length === 0) {
    return (
      <div className="empty-note">
        <h2>{error}</h2>
        {backLink}
      </div>
    );
  }

  return (
    <>
      {backLink}
      <div className="page-head mt-2">
        <div>
          <h1>{t('project_results.title')}</h1>
          <p className="page-lead">{t('project_results.subtitle')}</p>
        </div>
      </div>

      {error && <Alert variant="danger">{error}</Alert>}

      <div className="panel save-bar">
        <label>
          {t('project_results.save_in')}
          <Form.Select value={selectedGlobalInspectionId} onChange={e => setSelectedGlobalInspectionId(e.target.value)}>
            <option value="" disabled>{t('project_results.select_inspection')}</option>
            {inspections.map(insp => <option key={insp.id} value={insp.id}>{insp.inspectionObjective}</option>)}
          </Form.Select>
        </label>
        <Button
          variant="primary"
          onClick={handleSaveAllToSelected}
          disabled={!selectedGlobalInspectionId || images.every(img => saveStatus[img.url]?.success)}
        >
          {t('project_results.save_all')}
        </Button>
      </div>

      <ul className="results-grid">
        {images.map((image, index) => {
          const status = saveStatus[image.url];
          const url = `${api.defaults.baseURL}${image.url}`;
          return (
            <li key={index}>
              <div className="processed-card">
                <button type="button" className="photo-result" onClick={() => setExpandedImage({ url, index })}>
                  <span className="photo-frame">
                    <img src={url} alt={t('project_view.photo_alt', { number: index + 1 })} />
                    {image.detections && <AnomalyTag count={image.detections.length} />}
                  </span>
                  <span className="photo-name">{t('project_view.photo_position', { number: index + 1, total: images.length })}</span>
                </button>
                <div className="processed-actions">
                  <Dropdown>
                    <Dropdown.Toggle
                      variant={status?.success ? 'outline-primary' : 'primary'}
                      id={`dropdown-save-${index}`}
                      disabled={status?.saving || status?.success}
                      className="w-100"
                    >
                      {status?.saving ? t('project_results.saving') : status?.success ? t('project_results.saved') : t('project_results.save_button')}
                    </Dropdown.Toggle>
                    <Dropdown.Menu>
                      <Dropdown.Header>{t('project_results.choose_inspection')}</Dropdown.Header>
                      {inspections.length > 0 ? inspections.map(inspection => (
                        <Dropdown.Item
                          key={inspection.id}
                          onClick={() => handleSaveToInspection(image.url, image.detections || [], inspection.id)}
                        >
                          {inspection.inspectionObjective}
                        </Dropdown.Item>
                      )) : <Dropdown.Item disabled>{t('project_results.no_inspections')}</Dropdown.Item>}
                    </Dropdown.Menu>
                  </Dropdown>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => handleDownloadImage(image.url, `processed-image-${index}.png`)}
                    title={t('project_results.download')}
                    aria-label={t('project_results.download')}
                  >
                    <FaDownload aria-hidden="true" />
                  </button>
                </div>
              </div>
              {status?.error && <p className="processed-error" role="alert">{status.error}</p>}
            </li>
          );
        })}
      </ul>

      <Modal show={!!expandedImage} onHide={() => setExpandedImage(null)} size="xl" centered>
        <Modal.Header closeButton>
          <Modal.Title>
            {expandedImage && t('project_view.photo_position', { number: expandedImage.index + 1, total: images.length })}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {expandedImage && <img src={expandedImage.url} alt="" className="review-photo" />}
        </Modal.Body>
      </Modal>
    </>
  );
};

export default ProjectResults;
