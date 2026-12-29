import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Form, Modal } from 'react-bootstrap';
import api from '../../services/api';
import AnomalyTag from '../../components/AnomalyTag';
import '../ProjectView/style.css';
import '../ProjectResults/style.css';
import './style.css';

/** Imagem que só abre com login: baixa pela API e mostra o arquivo recebido. */
const AuthenticatedImage: React.FC<{ src: string; alt: string; className?: string }> = ({ src, alt, className }) => {
  const [imageUrl, setImageUrl] = useState('');

  useEffect(() => {
    let objectUrl = '';
    let cancelled = false;
    api.get(src, { responseType: 'blob' })
      .then(response => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(response.data);
        setImageUrl(objectUrl);
      })
      .catch(error => console.error('Failed to fetch image:', error));

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [src]);

  return imageUrl ? <img src={imageUrl} alt={alt} className={className} /> : <span className="skeleton photo-loading" />;
};

interface IDetection {
  class_name: string;
  confidence: number;
  box: { x1: number; y1: number; x2: number; y2: number };
}

interface IPendingReviewImage {
  imageId: string;
  originalFileName: string;
  detections: IDetection[];
}

interface IReviewData {
  id: string;
  images: IPendingReviewImage[];
}

interface IProject {
  id: string;
  name: string;
  inspections: IInspection[];
}

interface IInspection {
  id: string;
  inspectionObjective: string;
}

const ReviewImages: React.FC = () => {
  const { t } = useTranslation();
  const { reviewId } = useParams<{ reviewId: string }>();
  const navigate = useNavigate();

  const [reviewData, setReviewData] = useState<IReviewData | null>(null);
  const [projects, setProjects] = useState<IProject[]>([]);
  const [selectedProject, setSelectedProject] = useState<string>('');
  const [selectedInspection, setSelectedInspection] = useState<string>('');
  
  const [modalImage, setModalImage] = useState<IPendingReviewImage | null>(null);
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchReviewData = async () => {
      if (!reviewId) return;
      try {
        const response = await api.get(`/projects/review/${reviewId}`);
        setReviewData(response.data);
      } catch (err) {
        setError(t('project_results.error_no_images'));
        setTimeout(() => navigate('/projetos'), 3000);
      }
    };

    const fetchProjects = async () => {
      try {
        const response = await api.get('/projects');
        setProjects(response.data);
      } catch (err) {
        console.error('Failed to fetch projects', err);
        setError(t('dashboard.error_loading'));
      }
    };

    const loadAllData = async () => {
      setLoading(true);
      await Promise.all([fetchReviewData(), fetchProjects()]);
      setLoading(false);
    };

    loadAllData();
  }, [reviewId, navigate, t]);

  const handleSave = async () => {
    if (!selectedProject || !selectedInspection || !reviewId) {
      alert(t('project_results.select_insp_first'));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.post(`/projects/review/${reviewId}/save`, {
        projectId: selectedProject,
        inspectionId: selectedInspection,
      });
      alert(t('project_results.saved'));
      navigate(`/projetos/${selectedProject}`);
    } catch (err) {
      setError(t('project_results.error_save_image'));
      console.error(err);
    } finally {
      setSaving(false);
    }
  };
  
  const inspectionsForSelectedProject = projects.find(p => p.id === selectedProject)?.inspections || [];

  if (loading) return <p>{t('review_images.loading')}</p>;
  if (!reviewData) return error ? <Alert variant="danger">{error}</Alert> : null;

  const getImageUrl = (imageId: string) => `/projects/review/${reviewId}/images/${imageId}`;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t('review_images.title')}</h1>
          <p className="page-lead">{t('review_images.subtitle')}</p>
        </div>
      </div>

      {error && <Alert variant="danger">{error}</Alert>}

      <div className="panel save-bar">
        <label>
          {t('review_images.project')}
          <Form.Select value={selectedProject} onChange={e => { setSelectedProject(e.target.value); setSelectedInspection(''); }}>
            <option value="">{t('review_images.select_project')}</option>
            {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Form.Select>
        </label>
        <label>
          {t('review_images.inspection')}
          <Form.Select value={selectedInspection} onChange={e => setSelectedInspection(e.target.value)} disabled={!selectedProject}>
            <option value="">{t('project_results.select_inspection')}</option>
            {inspectionsForSelectedProject.map(i => <option key={i.id} value={i.id}>{i.inspectionObjective}</option>)}
          </Form.Select>
        </label>
        <Button variant="primary" onClick={handleSave} disabled={!selectedInspection || saving}>
          {saving ? t('project_results.saving') : t('review_images.save_review')}
        </Button>
      </div>

      {reviewData.images.length === 0 && <p className="view-empty">{t('review_images.no_images')}</p>}
      <ul className="results-grid">
        {reviewData.images.map(image => (
          <li key={image.imageId}>
            <button type="button" className="photo-result" onClick={() => setModalImage(image)}>
              <span className="photo-frame">
                <AuthenticatedImage src={getImageUrl(image.imageId)} alt="" />
                <AnomalyTag count={image.detections.length} />
              </span>
              <span className="photo-name">{image.originalFileName}</span>
            </button>
          </li>
        ))}
      </ul>

      <Modal show={!!modalImage} onHide={() => setModalImage(null)} size="xl" centered>
        <Modal.Header closeButton><Modal.Title>{modalImage?.originalFileName}</Modal.Title></Modal.Header>
        <Modal.Body>
          {modalImage && (
            <>
              <AuthenticatedImage src={getImageUrl(modalImage.imageId)} alt={modalImage.originalFileName} className="review-photo" />
              {modalImage.detections.length > 0 ? (
                <ul className="review-detections">
                  {modalImage.detections.map((det, i) => (
                    <li key={i}>{t('review_images.detection', { name: det.class_name, percent: Math.round(det.confidence * 100) })}</li>
                  ))}
                </ul>
              ) : <p className="view-empty mt-3 mb-0">{t('project_view.photo_clear')}</p>}
            </>
          )}
        </Modal.Body>
      </Modal>
    </>
  );
};

export default ReviewImages;
