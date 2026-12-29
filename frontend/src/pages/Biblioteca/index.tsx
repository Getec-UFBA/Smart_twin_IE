// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Row, Col, Button, Form, Modal } from 'react-bootstrap';
import { FaPlus, FaSearch, FaEdit, FaTrashAlt } from 'react-icons/fa';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../../config/firebase';
import type { IProject } from '../../models/IProject';
import EditLibraryProjectModal from '../../components/EditLibraryProjectModal';
import BuildingPhoto from '../../components/BuildingPhoto';
import './style.css';

/** Biblioteca: edificações com arquivos guardados, sem passar pela IA. */
const Biblioteca: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const navigate = useNavigate();

  const [projects, setProjects] = useState<IProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Edição e exclusão
  const [editingProject, setEditingProject] = useState<IProject | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState<IProject | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Formulário de nova edificação
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [type, setType] = useState('Edifício');
  const [responsible, setResponsible] = useState(user?.name || '');
  const [buildingAcronym, setBuildingAcronym] = useState('');
  const [unitDirector, setUnitDirector] = useState('');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const coverFileInputRef = useRef<HTMLInputElement>(null);
  const [buildingYear, setBuildingYear] = useState('');
  const [builtArea, setBuiltArea] = useState('');
  const [facadeTypology, setFacadeTypology] = useState('');
  const [roofTypology, setRoofTypology] = useState('');
  const [customFacade, setCustomFacade] = useState(false);
  const [customRoof, setCustomRoof] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const fetchProjects = async () => {
    setLoading(true);
    try {
      const response = await api.get('/projects');
      setProjects(response.data);
    } catch (err) {
      console.error('Erro ao buscar projetos para a biblioteca:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  const handleCoverFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setCoverFile(file);
      setCoverPreview(URL.createObjectURL(file));
    } else {
      setCoverFile(null);
      setCoverPreview(null);
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      let uploadedCoverUrl = '';
      if (coverFile) {
        const sanitizedName = coverFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const storagePath = `library/covers/${Date.now()}_${sanitizedName}`;
        const storageRef = ref(storage, storagePath);
        const snapshot = await uploadBytes(storageRef, coverFile);
        uploadedCoverUrl = await getDownloadURL(snapshot.ref);
      }

      const defaultFallback = 'https://images.unsplash.com/photo-1541888946425-d0fbb1861564?auto=format&fit=crop&w=800&q=80';

      const payload = {
        name,
        address,
        type,
        responsible: responsible || user?.name || 'Responsável',
        buildingAcronym,
        unitDirector,
        coverImageUrl: uploadedCoverUrl || defaultFallback,
        modules: { progress: true, security: true, maintenance: true },
        bimModelUrl: '',
        inspections: [],
        buildingYear,
        builtArea,
        facadeTypology,
        roofTypology,
        onlyLibrary: true
      };

      const response = await api.post('/projects', payload);
      setShowCreateModal(false);
      setName('');
      setAddress('');
      setResponsible(user?.name || '');
      setBuildingAcronym('');
      setUnitDirector('');
      setCoverFile(null);
      setCoverPreview(null);
      if (coverFileInputRef.current) coverFileInputRef.current.value = '';
      setBuildingYear('');
      setBuiltArea('');
      setFacadeTypology('');
      setRoofTypology('');
      setCustomFacade(false);
      setCustomRoof(false);
      fetchProjects();
      navigate(`/biblioteca/${response.data.id}`);
    } catch (err) {
      console.error('Erro ao criar projeto:', err);
      alert('Erro ao criar projeto.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!projectToDelete) return;
    setDeleting(true);
    try {
      await api.delete(`/projects/${projectToDelete.id}`);
      setProjects(prev => prev.filter(p => p.id !== projectToDelete.id));
      setShowDeleteModal(false);
      setProjectToDelete(null);
    } catch (err) {
      console.error('Erro ao excluir edificação:', err);
      alert('Erro ao excluir a edificação.');
    } finally {
      setDeleting(false);
    }
  };

  const filteredProjects = useMemo(() => {
    return projects.filter(p => {
      const matchesSearch = !searchTerm || 
        p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.address.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.responsible?.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesType = !typeFilter || p.type === typeFilter;
      return matchesSearch && matchesType;
    });
  }, [projects, searchTerm, typeFilter]);

  const stats = useMemo(() => {
    let totalInspections = 0;
    let totalPhotos = 0;

    projects.forEach(p => {
      const inspList = p.inspections || [];
      totalInspections += inspList.length;
      inspList.forEach(i => {
        totalPhotos += i.images?.length || 0;
      });
    });

    return {
      totalProjects: projects.length,
      totalInspections,
      totalPhotos
    };
  }, [projects]);

  const uniqueTypes = useMemo(() => {
    const setTypes = new Set<string>();
    projects.forEach(p => { if (p.type) setTypes.add(p.type); });
    return Array.from(setTypes);
  }, [projects]);

  return (
    <div>
        <div className="page-head">
          <div>
            <h1>{t('library.title')}</h1>
            <p className="page-lead">{t('library.banner_info')}</p>
          </div>
          <Button onClick={() => setShowCreateModal(true)}>
            <FaPlus className="me-2" aria-hidden="true" />{t('library.new_building')}
          </Button>
        </div>

        <div className="list-tools">
          <label className="list-search">
            <FaSearch aria-hidden="true" />
            <input
              type="search"
              aria-label={t('library.search_projects')}
              placeholder={t('library.search_projects')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </label>
          {uniqueTypes.length > 1 && (
            <div className="list-filters" role="group" aria-label={t('library.filter_type')}>
              {['', ...uniqueTypes].map(option => (
                <button key={option} type="button" aria-pressed={typeFilter === option} onClick={() => setTypeFilter(option)}>
                  {option || t('library.all_types')}
                </button>
              ))}
            </div>
          )}
        </div>

        {loading ? (
          <div className="archive-list" aria-busy="true">
            {[1, 2, 3, 4].map(n => <div key={n} className="skeleton" style={{ height: 320 }} />)}
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="empty-note">
            <h2>{t('library.empty_title')}</h2>
            <p>{t('library.empty_text')}</p>
          </div>
        ) : (
          <>
            <p className="archive-total">
              {[
                t('library.count_buildings', { count: stats.totalProjects }),
                t('library.count_inspections', { count: stats.totalInspections }),
                t('library.count_photos', { count: stats.totalPhotos }),
              ].join(', ')}
            </p>
            <ul className="archive-list">
              {filteredProjects.map((project) => {
                const inspections = project.inspections || [];
                const photos = inspections.reduce((sum, i) => sum + (i.images?.length || 0), 0);
                const facts = [
                  project.type,
                  project.buildingYear && t('library.fact_year', { year: project.buildingYear }),
                  project.builtArea && `${project.builtArea} m²`,
                  project.roofTypology && t('library.fact_roof', { roof: project.roofTypology }),
                  project.facadeTypology && t('library.fact_facade', { facade: project.facadeTypology }),
                ].filter(Boolean).join(', ');

                return (
                  <li key={project.id}>
                    <Link to={`/biblioteca/${project.id}`} className="archive-card">
                      <span className="archive-photo"><BuildingPhoto src={project.coverImageUrl} /></span>
                      <span className="archive-text">
                        <strong>{project.name}{project.buildingAcronym && ` (${project.buildingAcronym})`}</strong>
                        <span>{project.address || t('library.no_address')}</span>
                        <span>{facts}</span>
                        <span>{project.responsible}</span>
                        {project.unitDirector && <span>{t('library.director', { name: project.unitDirector })}</span>}
                      </span>
                      <span className="archive-counts">
                        {t('library.count_inspections', { count: inspections.length })}, {t('library.count_photos', { count: photos }).toLowerCase()}
                      </span>
                    </Link>
                    <span className="archive-actions">
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={t('library.edit_label', { name: project.name })}
                        onClick={() => {
                          setEditingProject(project);
                          setShowEditModal(true);
                        }}
                      >
                        <FaEdit aria-hidden="true" />
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          className="icon-button danger"
                          aria-label={t('library.delete_label', { name: project.name })}
                          onClick={() => {
                            setProjectToDelete(project);
                            setShowDeleteModal(true);
                          }}
                        >
                          <FaTrashAlt aria-hidden="true" />
                        </button>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {/* Janela de nova edificação */}
        <Modal show={showCreateModal} onHide={() => setShowCreateModal(false)} centered size="lg">
          <Form onSubmit={handleCreateProject}>
            <Modal.Header closeButton>
              <Modal.Title className="fw-bold">
                {t('library.new_building')}
              </Modal.Title>
            </Modal.Header>
            <Modal.Body>
              <Row>
                <Col md={8}>
                  <Form.Group className="mb-3">
                    <Form.Label>Nome do Projeto / Edificação *</Form.Label>
                    <Form.Control 
                      type="text" 
                      placeholder="Ex: Pavilhão de Aulas da Federação" 
                      value={name} 
                      onChange={(e) => setName(e.target.value)} 
                      required 
                    />
                  </Form.Group>
                </Col>

                <Col md={4}>
                  <Form.Group className="mb-3">
                    <Form.Label>Sigla da Edificação <span className="text-muted fw-normal small">(opcional)</span></Form.Label>
                    <Form.Control 
                      type="text" 
                      placeholder="Ex: PAF I" 
                      value={buildingAcronym} 
                      onChange={(e) => setBuildingAcronym(e.target.value)} 
                    />
                  </Form.Group>
                </Col>
              </Row>

              <Row>
                <Col md={8}>
                  <Form.Group className="mb-3">
                    <Form.Label>Endereço / Localização *</Form.Label>
                    <Form.Control 
                      type="text" 
                      placeholder="Ex: Rua Aristides Novis, 02 - Federação" 
                      value={address} 
                      onChange={(e) => setAddress(e.target.value)} 
                      required 
                    />
                  </Form.Group>
                </Col>

                <Col md={4}>
                  <Form.Group className="mb-3">
                    <Form.Label>Diretor / Unidade <span className="text-muted fw-normal small">(opcional)</span></Form.Label>
                    <Form.Control 
                      type="text" 
                      placeholder="Ex: Prof. Dr. Silva" 
                      value={unitDirector} 
                      onChange={(e) => setUnitDirector(e.target.value)} 
                    />
                  </Form.Group>
                </Col>
              </Row>

              <Row>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Geral</Form.Label>
                    <Form.Select value={type} onChange={(e) => setType(e.target.value)}>
                      <option value="Edifício">Edifício</option>
                      <option value="Residencial">Residencial</option>
                      <option value="Comercial">Comercial</option>
                      <option value="Institucional">Institucional</option>
                      <option value="Industrial">Industrial</option>
                      <option value="Ponte / Viaduto">Ponte / Viaduto</option>
                      <option value="Passarela / Túnel">Passarela / Túnel</option>
                      <option value="Outro">Outro</option>
                    </Form.Select>
                  </Form.Group>
                </Col>

                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Responsável Técnico</Form.Label>
                    <Form.Control 
                      type="text" 
                      placeholder="Nome do Engenheiro / Inspetor" 
                      value={responsible} 
                      onChange={(e) => setResponsible(e.target.value)} 
                    />
                  </Form.Group>
                </Col>
              </Row>

              <Row>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Ano Construído <span className="text-muted fw-normal small">(opcional)</span></Form.Label>
                    <Form.Control 
                      type="text" 
                      placeholder="Ex: 2018" 
                      value={buildingYear} 
                      onChange={(e) => setBuildingYear(e.target.value)} 
                    />
                  </Form.Group>
                </Col>

                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Área Quadrada (m²) <span className="text-muted fw-normal small">(opcional)</span></Form.Label>
                    <Form.Control 
                      type="text" 
                      placeholder="Ex: 1500" 
                      value={builtArea} 
                      onChange={(e) => setBuiltArea(e.target.value)} 
                    />
                  </Form.Group>
                </Col>
              </Row>

              {/* Sistemas: fachada e cobertura */}
              <div className="border-top pt-3 mt-2 mb-2">
                <h6 className="fw-bold mb-3 d-flex align-items-center gap-2" style={{ color: 'var(--brand)' }}>
                  Sistemas
                </h6>
                <Row>
                  <Col md={6}>
                    <Form.Group className="mb-3">
                      <Form.Label>Fachada <span className="text-muted fw-normal small">(opcional)</span></Form.Label>
                      <Form.Select 
                        value={['Argamassa / Pintura', 'Pastilha', 'Cerâmica', 'Concreto Aparente', 'Vidro / Pele de Vidro', 'Metálica / ACM', 'Mista', ''].includes(facadeTypology) && !customFacade ? facadeTypology : 'Outro'} 
                        onChange={(e) => {
                          if (e.target.value === 'Outro') {
                            setCustomFacade(true);
                            setFacadeTypology('');
                          } else {
                            setCustomFacade(false);
                            setFacadeTypology(e.target.value);
                          }
                        }}
                      >
                        <option value="">Selecione a tipologia de fachada...</option>
                        <option value="Argamassa / Pintura">Argamassa / Pintura</option>
                        <option value="Pastilha">Pastilha</option>
                        <option value="Cerâmica">Cerâmica</option>
                        <option value="Concreto Aparente">Concreto Aparente</option>
                        <option value="Vidro / Pele de Vidro">Vidro / Pele de Vidro</option>
                        <option value="Metálica / ACM">Metálica / ACM</option>
                        <option value="Mista">Mista</option>
                        <option value="Outro">Outro (especificar)</option>
                      </Form.Select>
                      {customFacade && (
                        <Form.Control
                          type="text"
                          className="mt-2"
                          placeholder="Digite a tipologia de fachada"
                          value={facadeTypology}
                          onChange={(e) => setFacadeTypology(e.target.value)}
                          autoFocus
                        />
                      )}
                    </Form.Group>
                  </Col>

                  <Col md={6}>
                    <Form.Group className="mb-3">
                      <Form.Label>Telhado e Cobertura <span className="text-muted fw-normal small">(opcional)</span></Form.Label>
                      <Form.Select 
                        value={['Fibrocimento', 'Cerâmico', 'Concreto', 'Metálico', 'Misto', ''].includes(roofTypology) && !customRoof ? roofTypology : 'Outro'} 
                        onChange={(e) => {
                          if (e.target.value === 'Outro') {
                            setCustomRoof(true);
                            setRoofTypology('');
                          } else {
                            setCustomRoof(false);
                            setRoofTypology(e.target.value);
                          }
                        }}
                      >
                        <option value="">Selecione a tipologia de telhado/cobertura...</option>
                        <option value="Fibrocimento">Fibrocimento</option>
                        <option value="Cerâmico">Cerâmico / Telha Cerâmica</option>
                        <option value="Concreto">Concreto / Laje</option>
                        <option value="Metálico">Metálico / Telha Metálica</option>
                        <option value="Misto">Misto</option>
                        <option value="Outro">Outro (especificar)</option>
                      </Form.Select>
                      {customRoof && (
                        <Form.Control
                          type="text"
                          className="mt-2"
                          placeholder="Digite a tipologia de telhado/cobertura"
                          value={roofTypology}
                          onChange={(e) => setRoofTypology(e.target.value)}
                          autoFocus
                        />
                      )}
                    </Form.Group>
                  </Col>
                </Row>
              </div>

              {/* Foto de capa */}
              <div className="border-top pt-3 mt-2">
                <Form.Group className="mb-3">
                  <Form.Label>Imagem de Capa <span className="text-muted fw-normal small">(opcional)</span></Form.Label>
                  <Form.Control 
                    type="file" 
                    accept="image/*"
                    ref={coverFileInputRef}
                    onChange={handleCoverFileChange} 
                  />
                  <Form.Text className="text-muted small">
                    Faça o upload de uma imagem do seu computador para a capa da edificação
                  </Form.Text>
                  {coverPreview && (
                    <div className="mt-2 position-relative d-inline-block">
                      <img 
                        src={coverPreview} 
                        alt="Prévia da capa" 
                        style={{ maxHeight: '140px', maxWidth: '100%', borderRadius: '8px', objectFit: 'cover' }} 
                        className="border shadow-sm"
                      />
                      <Button 
                        variant="danger" 
                        size="sm" 
                        className="position-absolute top-0 end-0 m-1 p-0 d-flex align-items-center justify-content-center"
                        style={{ width: '22px', height: '22px', borderRadius: '50%' }}
                        onClick={() => {
                          setCoverFile(null);
                          setCoverPreview(null);
                          if (coverFileInputRef.current) coverFileInputRef.current.value = '';
                        }}
                        title="Remover imagem"
                      >
                        &times;
                      </Button>
                    </div>
                  )}
                </Form.Group>
              </div>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="secondary" onClick={() => setShowCreateModal(false)}>
                Cancelar
              </Button>
              <Button variant="primary" type="submit" disabled={submitting}>
                {submitting ? 'Criando...' : 'Criar Projeto'}
              </Button>
            </Modal.Footer>
          </Form>
        </Modal>

        {/* Janela de edição */}
        <EditLibraryProjectModal
          show={showEditModal}
          onHide={() => {
            setShowEditModal(false);
            setEditingProject(null);
          }}
          project={editingProject}
          onSuccess={(updatedProject) => {
            setProjects(prev => prev.map(p => p.id === updatedProject.id ? { ...p, ...updatedProject } : p));
          }}
        />

        {/* Confirmação de exclusão */}
        <Modal show={showDeleteModal} onHide={() => !deleting && setShowDeleteModal(false)} centered size="sm">
          <Modal.Header closeButton>
            <Modal.Title className="fs-6 fw-bold text-danger">Excluir Edificação</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            Tem certeza que deseja excluir a edificação <strong>{projectToDelete?.name}</strong>?
            Esta ação removerá todos os dados, inspeções e arquivos vinculados.
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" size="sm" onClick={() => setShowDeleteModal(false)} disabled={deleting}>
              Cancelar
            </Button>
            <Button variant="danger" size="sm" onClick={handleConfirmDelete} disabled={deleting}>
              {deleting ? 'Excluindo...' : 'Excluir'}
            </Button>
          </Modal.Footer>
        </Modal>
    </div>
  );
};

export default Biblioteca;
