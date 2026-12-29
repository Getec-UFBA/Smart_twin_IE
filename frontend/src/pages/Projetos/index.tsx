import React, { useState, useEffect, useMemo } from 'react';
import { Row, Col, Button, Modal, Form, ProgressBar } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { Link } from 'react-router-dom';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { storage } from '../../config/firebase';
import { FaSearch, FaPlus, FaTrashAlt } from 'react-icons/fa';
import BuildingPhoto from '../../components/BuildingPhoto';
import { formatDate, projectStatus, todayISO } from '../Home/summary';
import './style.css';
import type { IProject } from '../../models/IProject';

const MODULES = ['maintenance', 'progress', 'security'] as const;

const Projetos: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [allProjects, setAllProjects] = useState<IProject[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState<IProject | null>(null);

  // Estados de Filtro
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedModules, setSelectedModules] = useState({ 
    progress: false, 
    security: false, 
    maintenance: false 
  });

  // Estados do formulário
  const [projectName, setProjectName] = useState('');
  const [address, setAddress] = useState('');
  const [type, setType] = useState('');
  const [responsible, setResponsible] = useState('');
  const [coverImage, setCoverImage] = useState<File | null>(null);
  const [bimModel, setBimModel] = useState<File | null>(null);
  const [modules, setModules] = useState({ progress: false, security: false, maintenance: false });
  const [buildingYear, setBuildingYear] = useState('');
  const [builtArea, setBuiltArea] = useState('');
  const [roofTypology, setRoofTypology] = useState('');
  
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const response = await api.get('/projects');
        setAllProjects(response.data);
      } catch (err) {
        console.error("Erro ao buscar projetos:", err);
      } finally {
        setLoadingProjects(false);
      }
    };
    fetchProjects();
  }, []);

  const toggleModuleFilter = (module: keyof typeof selectedModules) => {
    setSelectedModules(prev => ({ ...prev, [module]: !prev[module] }));
  };

  const filteredProjects = useMemo(() => {
    return allProjects.filter(project => {
      // Edificações cadastradas pela Biblioteca não aparecem na aba Projetos
      if (project.onlyLibrary) return false;

      const name = project.name || '';
      const responsible = project.responsible || '';
      const searchMatch = searchTerm === '' ||
        name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        responsible.toLowerCase().includes(searchTerm.toLowerCase());

      const activeFilters = (Object.keys(selectedModules) as Array<keyof typeof selectedModules>).filter(key => selectedModules[key]);
      const moduleMatch = activeFilters.length === 0 || (project.modules && activeFilters.every(module => project.modules[module]));

      return searchMatch && moduleMatch;
    });
  }, [allProjects, searchTerm, selectedModules]);

  // Inspecionados há menos tempo primeiro; o primeiro ganha destaque quando não há busca nem filtro
  const gallery = useMemo(() => {
    const today = todayISO();
    return filteredProjects
      .map(project => ({ project, ...projectStatus(project, today) }))
      .sort((a, b) => (b.lastInspection || '').localeCompare(a.lastInspection || ''));
  }, [filteredProjects]);
  const isFiltering = searchTerm !== '' || Object.values(selectedModules).some(Boolean);
  const hasLead = !isFiltering && gallery.length > 1;

  const uploadFile = (file: File, path: string): Promise<string> => {
    return new Promise((resolve, reject) => {
      const storageRef = ref(storage, path);
      const uploadTask = uploadBytesResumable(storageRef, file);

      uploadTask.on('state_changed', 
        (snapshot) => {
          const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
          setUploadProgress(progress);
        }, 
        (error) => reject(error), 
        () => {
          getDownloadURL(uploadTask.snapshot.ref).then((downloadURL) => {
            resolve(downloadURL);
          });
        }
      );
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!coverImage) {
      setError("A imagem de capa é obrigatória.");
      return;
    }

    const allowedCoverExtensions = ['.jpg', '.jpeg', '.png'];
    const coverExtension = coverImage.name.slice(coverImage.name.lastIndexOf('.')).toLowerCase();
    if (!allowedCoverExtensions.includes(coverExtension)) {
      setError(t('projects.error_invalid_cover_format'));
      return;
    }

    if (bimModel) {
      const allowedExtensions = ['.rvt', '.ifc'];
      const fileExtension = bimModel.name.slice(bimModel.name.lastIndexOf('.')).toLowerCase();
      if (!allowedExtensions.includes(fileExtension)) {
        setError(t('projects.error_invalid_bim_format'));
        return;
      }
    }

    setIsUploading(true);
    setError('');

    try {
      const projectId = crypto.randomUUID(); // Geramos um ID temporário para o path do storage
      
      // 1. Upload da Capa
      const coverUrl = await uploadFile(coverImage, `projects/${projectId}/cover/${coverImage.name}`);
      
      // 2. Upload do Modelo BIM (Opcional)
      let bimUrl = '';
      if (bimModel) {
        bimUrl = await uploadFile(bimModel, `projects/${projectId}/bim/${bimModel.name}`);
      }

      // 3. Salva no Backend
      const response = await api.post('/projects', {
        name: projectName,
        address,
        type,
        responsible,
        coverImageUrl: coverUrl,
        bimModelUrl: bimUrl,
        modules: JSON.stringify(modules),
        oaeData: JSON.stringify([]),
        oaeBimModelUrls: [],
        buildingYear,
        builtArea,
        roofTypology
      });

      setAllProjects([...allProjects, response.data]);
      setShowCreateModal(false);
      resetForm();
    } catch (err) {
      console.error(err);
      setError(t('projects.error_create'));
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const resetForm = () => {
    setProjectName('');
    setAddress('');
    setType('');
    setResponsible('');
    setCoverImage(null);
    setBimModel(null);
    setBuildingYear('');
    setBuiltArea('');
    setRoofTypology('');
    setModules({ progress: false, security: false, maintenance: false });
  };

  const confirmDelete = async () => {
    if (!projectToDelete) return;
    try {
      await api.delete(`/projects/${projectToDelete.id}`);
      setAllProjects(allProjects.filter(p => p.id !== projectToDelete.id));
    } catch (err) {
      setError(t('projects.error_delete'));
    } finally {
      setShowDeleteModal(false);
      setProjectToDelete(null);
    }
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>{t('projects.title')}</h1>
          <p className="page-lead">{t('projects.subtitle')}</p>
        </div>
        {user && (
          <Button onClick={() => setShowCreateModal(true)}>
            <FaPlus className="me-2" aria-hidden="true" />{t('projects.new_project')}
          </Button>
        )}
      </div>

      <div className="list-tools">
        <label className="list-search">
          <FaSearch aria-hidden="true" />
          <input
            type="search"
            aria-label={t('projects.search_placeholder')}
            placeholder={t('projects.search_placeholder')}
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </label>
        <div className="list-filters" role="group" aria-label={t('projects.filter_by')}>
          {MODULES.map(module => (
            <button key={module} type="button" aria-pressed={selectedModules[module]} onClick={() => toggleModuleFilter(module)}>
              {t(`projects.${module}`)}
            </button>
          ))}
        </div>
      </div>

      {loadingProjects ? (
        <div className="project-gallery" aria-busy="true">
          {[1, 2, 3].map(n => <div key={n} className="skeleton" style={{ aspectRatio: '4 / 3' }} />)}
        </div>
      ) : gallery.length === 0 ? (
        <div className="empty-note">
          <h2>{t(isFiltering ? 'projects.empty_state_title' : 'projects.empty_first_title')}</h2>
          <p>{t(isFiltering ? 'projects.empty_state_subtitle' : 'projects.empty_first_text')}</p>
          {searchTerm && <button type="button" className="link-button" onClick={() => setSearchTerm('')}>{t('projects.clear_search')}</button>}
        </div>
      ) : (
        <ul className="project-gallery">
          {gallery.map(({ project, pending, lastInspection }, index) => (
            <li key={project.id} className={`project-item ${hasLead && index === 0 ? 'is-lead' : ''}`}>
              <Link to={`/projetos/${project.id}`} className="project-link">
                <span className="project-photo"><BuildingPhoto src={project.coverImageUrl} /></span>
                <span className="project-text">
                  <strong className="project-name">{project.name}</strong>
                  <span className="project-responsible">{project.responsible}</span>
                  <span className="project-status">
                    {lastInspection ? t('projects.last_inspection', { date: formatDate(lastInspection) }) : t('projects.no_inspection')}
                  </span>
                  {pending > 0 ? (
                    <span className="project-pending">{t('projects.pending', { count: pending })}</span>
                  ) : lastInspection && (
                    <span className="project-status">{t('projects.no_pending')}</span>
                  )}
                </span>
              </Link>
              {user?.role === 'admin' && (
                <button
                  type="button"
                  className="icon-button danger project-delete"
                  aria-label={t('projects.delete_label', { name: project.name })}
                  onClick={() => {
                    setProjectToDelete(project);
                    setShowDeleteModal(true);
                  }}
                >
                  <FaTrashAlt aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {/* MODAL CRIAR PROJETO */}
      <Modal show={showCreateModal} onHide={() => !isUploading && setShowCreateModal(false)} size="lg" centered>
        <Modal.Header closeButton><Modal.Title>{t('projects.modal_create_title')}</Modal.Title></Modal.Header>
        <Modal.Body>
          <Form onSubmit={handleSubmit}>
            <Row>
              {isUploading && (
                <Col md={12} className="mb-4">
                  <Form.Label>Fazendo upload dos arquivos ({Math.round(uploadProgress)}%)...</Form.Label>
                  <ProgressBar animated now={uploadProgress} />
                </Col>
              )}
              <Col md={12} className="mb-4">
                <Form.Label className="fw-bold">{t('projects.modal_active_modules')}</Form.Label>
                <div className="d-flex gap-3">
                  <Form.Check type="switch" label={t('projects.progress')} checked={modules.progress} onChange={e => setModules({...modules, progress: e.target.checked})} />
                  <Form.Check type="switch" label={t('projects.security')} checked={modules.security} onChange={e => setModules({...modules, security: e.target.checked})} />
                  <Form.Check type="switch" label={t('projects.maintenance')} checked={modules.maintenance} onChange={e => setModules({...modules, maintenance: e.target.checked})} />
                </div>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3"><Form.Label>{t('projects.modal_project_name')}</Form.Label><Form.Control required value={projectName} onChange={e => setProjectName(e.target.value)} disabled={isUploading} /></Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3"><Form.Label>{t('projects.modal_responsible')}</Form.Label><Form.Control required value={responsible} onChange={e => setResponsible(e.target.value)} disabled={isUploading} /></Form.Group>
              </Col>
              <Col md={12}>
                <Form.Group className="mb-3"><Form.Label>{t('projects.modal_address')}</Form.Label><Form.Control value={address} onChange={e => setAddress(e.target.value)} disabled={isUploading} /></Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>{t('projects.modal_cover_image')}</Form.Label>
                  <Form.Control 
                    type="file" 
                    required 
                    accept="image/png, image/jpeg, image/jpg"
                    onChange={e => setCoverImage((e.target as any).files ? (e.target as any).files[0] : null)} 
                    disabled={isUploading} 
                  />
                  <Form.Text className="text-muted d-block mt-1">
                    {t('projects.modal_cover_image_help')}
                  </Form.Text>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>{t('projects.modal_bim_model')}</Form.Label>
                  <Form.Control 
                    type="file" 
                    accept=".rvt,.ifc"
                    onChange={e => setBimModel((e.target as any).files ? (e.target as any).files[0] : null)} 
                    disabled={isUploading} 
                  />
                  <Form.Text className="text-muted d-block mt-1">
                    {t('projects.modal_bim_model_help')}
                  </Form.Text>
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group className="mb-3">
                  <Form.Label>{t('projects.modal_building_year')}</Form.Label>
                  <Form.Control 
                    type="text" 
                    placeholder="Ex: 2020" 
                    value={buildingYear} 
                    onChange={e => setBuildingYear(e.target.value)} 
                    disabled={isUploading} 
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group className="mb-3">
                  <Form.Label>{t('projects.modal_built_area')}</Form.Label>
                  <Form.Control 
                    type="text" 
                    placeholder="Ex: 150" 
                    value={builtArea} 
                    onChange={e => setBuiltArea(e.target.value)} 
                    disabled={isUploading} 
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group className="mb-3">
                  <Form.Label>{t('projects.modal_roof_typology')}</Form.Label>
                  <Form.Select 
                    value={roofTypology} 
                    onChange={e => setRoofTypology(e.target.value)} 
                    disabled={isUploading}
                  >
                    <option value="">{t('projects.modal_select_roof')}</option>
                    <option value="Fibrocimento">Fibrocimento</option>
                    <option value="Cerâmico">Cerâmico</option>
                    <option value="Concreto">Concreto</option>
                    <option value="Metálico">Metálico</option>
                    <option value="misto">misto</option>
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>
            {error && <p className="text-danger mt-2">{error}</p>}
            <Button variant="primary" type="submit" className="w-100 mt-4" disabled={isUploading}>
              {isUploading ? "Processando..." : t('projects.modal_create_button')}
            </Button>
          </Form>
        </Modal.Body>
      </Modal>

      {/* MODAL EXCLUIR */}
      <Modal show={showDeleteModal} onHide={() => setShowDeleteModal(false)} centered>
        <Modal.Header closeButton><Modal.Title>{t('projects.modal_delete_title')}</Modal.Title></Modal.Header>
        <Modal.Body>
          {t('projects.modal_delete_message', { name: projectToDelete?.name })}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={() => setShowDeleteModal(false)}>{t('projects.modal_delete_cancel')}</Button>
          <Button variant="danger" onClick={confirmDelete}>{t('projects.modal_delete_confirm')}</Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
};

export default Projetos;
