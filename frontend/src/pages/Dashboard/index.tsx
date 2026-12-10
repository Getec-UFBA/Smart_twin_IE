import React, { useEffect, useState, useMemo, useRef } from 'react';
import { 
  Row, Col, Card, Button, Form, ProgressBar, Alert, Badge 
} from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { 
  FaFolder, 
  FaChartLine, 
  FaTachometerAlt,
  FaCheckCircle,
  FaCube,
  FaCloudUploadAlt,
  FaDownload,
  FaExternalLinkAlt,
  FaExpand,
  FaCompress,
  FaLayerGroup,
  FaInfoCircle,
  FaEye,
  FaArrowRight
} from 'react-icons/fa';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { storage } from '../../config/firebase';
import api from '../../services/api';
import type { IProject, ILibraryFile } from '../../models/IProject';
import './style.css';

interface FlattenedBimModel {
  id: string;
  name: string;
  url: string;
  size?: number;
  uploadedAt: string;
  format: string;
  projectId: string;
  projectName: string;
  omniverseLink?: string;
}

const POWER_BI_URL = 'https://app.powerbi.com/view?r=eyJrIjoiZDVmMjJjZDktN2VkNy00MWQxLTk3OWEtZDM5ODg3ZTI5N2Q4IiwidCI6ImRmNzFmNmJiLWUzY2MtNGY1Yi1iNTMyLTc5ZGUyNjFiNTFhMiJ9';

const Dashboard: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  // Abas Principais: 'indicators' (Dashboard 1) | 'bim' (Dashboard 2)
  const [mainTab, setMainTab] = useState<'indicators' | 'bim'>('indicators');

  // Sub-abas do Dashboard 2 (BIM): 'models' (Visualização/Listagem) | 'register' (Cadastro)
  const [bimSubTab, setBimSubTab] = useState<'models' | 'register'>('models');

  // Dados dos Projetos
  const [projects, setProjects] = useState<IProject[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Modelo BIM Selecionado para Detalhes / Prévia
  const [selectedBim, setSelectedBim] = useState<FlattenedBimModel | null>(null);

  // Filtro por Projeto na listagem BIM
  const [projectFilter, setProjectFilter] = useState<string>('all');

  // Estado de Tela Cheia do PowerBI
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const powerBiWrapperRef = useRef<HTMLDivElement>(null);

  // Estados do Formulário de Cadastro de Modelo BIM
  const [formProjectId, setFormProjectId] = useState<string>('');
  const [formModelName, setFormModelName] = useState<string>('');
  const [formBimFile, setFormBimFile] = useState<File | null>(null);
  const [formOmniverseLink, setFormOmniverseLink] = useState<string>('');
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Busca projetos cadastrados
  const fetchProjects = async () => {
    try {
      setLoading(true);
      const response = await api.get('/projects');
      const data: IProject[] = response.data || [];
      setProjects(data);

      if (data.length > 0 && !formProjectId) {
        setFormProjectId(data[0].id);
      }
    } catch (err) {
      console.error('Erro ao carregar projetos no DashBoard:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  // Lista agregada de todos os modelos BIM cadastrados
  const allBimModels: FlattenedBimModel[] = useMemo(() => {
    const list: FlattenedBimModel[] = [];

    projects.forEach((proj) => {
      // 1. Arquivos BIM cadastrados na biblioteca
      if (proj.bimFiles && proj.bimFiles.length > 0) {
        proj.bimFiles.forEach((f) => {
          list.push({
            id: f.id,
            name: f.name,
            url: f.url,
            size: f.size,
            uploadedAt: f.uploadedAt || 'N/D',
            format: f.format || f.name.split('.').pop()?.toUpperCase() || 'IFC',
            projectId: proj.id,
            projectName: proj.name,
            omniverseLink: proj.omniverseLink
          });
        });
      }

      // 2. Modelo BIM principal do projeto (se houver url e não estiver nos bimFiles)
      if (proj.bimModelUrl && (!proj.bimFiles || !proj.bimFiles.some(f => f.url === proj.bimModelUrl))) {
        list.push({
          id: `main-${proj.id}`,
          name: `${proj.name} - Modelo BIM Principal`,
          url: proj.bimModelUrl,
          uploadedAt: 'Principal',
          format: 'IFC',
          projectId: proj.id,
          projectName: proj.name,
          omniverseLink: proj.omniverseLink
        });
      }
    });

    return list;
  }, [projects]);

  // Modelos filtrados
  const filteredBimModels = useMemo(() => {
    if (projectFilter === 'all') return allBimModels;
    return allBimModels.filter(m => m.projectId === projectFilter);
  }, [allBimModels, projectFilter]);

  // Se nenhum modelo estiver selecionado e houver modelos, pré-seleciona o primeiro
  useEffect(() => {
    if (!selectedBim && filteredBimModels.length > 0) {
      setSelectedBim(filteredBimModels[0]);
    }
  }, [filteredBimModels, selectedBim]);

  // Estatísticas
  const maintenanceCount = useMemo(() => {
    return projects.filter(p => p.modules?.maintenance).length;
  }, [projects]);

  const projectsWithBimCount = useMemo(() => {
    return projects.filter(p => p.bimModelUrl || (p.bimFiles && p.bimFiles.length > 0)).length;
  }, [projects]);

  // Alternar Tela Cheia do PowerBI
  const handleToggleFullscreen = () => {
    if (!powerBiWrapperRef.current) return;

    if (!document.fullscreenElement) {
      powerBiWrapperRef.current.requestFullscreen().then(() => {
        setIsFullscreen(true);
      }).catch(err => {
        console.error('Erro ao entrar em tela cheia:', err);
      });
    } else {
      document.exitFullscreen().then(() => {
        setIsFullscreen(false);
      }).catch(err => {
        console.error('Erro ao sair de tela cheia:', err);
      });
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  // Formatação de tamanho de arquivo
  const formatFileSize = (bytes?: number) => {
    if (!bytes) return 'N/D';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  // Submissão do Cadastro de Modelo BIM
  const handleBimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    setUploadSuccess(null);

    if (!formProjectId) {
      setUploadError('Selecione um projeto para associar o modelo BIM.');
      return;
    }

    if (!formBimFile) {
      setUploadError('Selecione um arquivo de modelo BIM (.ifc, .bim, .rvt, .dwg, etc.).');
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);

    try {
      const fileExt = formBimFile.name.split('.').pop()?.toUpperCase() || 'IFC';
      const uniqueFileName = `${crypto.randomUUID()}_${formBimFile.name}`;
      const storagePath = `projects/${formProjectId}/library/bim/${uniqueFileName}`;
      const storageReference = ref(storage, storagePath);

      const uploadTask = uploadBytesResumable(storageReference, formBimFile);

      uploadTask.on(
        'state_changed',
        (snapshot) => {
          const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
          setUploadProgress(Math.round(progress));
        },
        (error) => {
          console.error('Erro no upload Firebase:', error);
          setUploadError('Falha durante o upload do arquivo para o servidor de armazenamento.');
          setIsUploading(false);
        },
        async () => {
          try {
            const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);

            const newBimFile: ILibraryFile = {
              id: crypto.randomUUID(),
              name: formModelName.trim() || formBimFile.name,
              url: downloadUrl,
              size: formBimFile.size,
              uploadedAt: new Date().toLocaleDateString('pt-BR'),
              format: fileExt
            };

            // Salva via API no backend do projeto
            await api.post(`/projects/${formProjectId}/library/bim`, { file: newBimFile });

            setUploadSuccess(`Modelo BIM "${newBimFile.name}" cadastrado com sucesso!`);
            setFormModelName('');
            setFormBimFile(null);
            setFormOmniverseLink('');
            if (fileInputRef.current) fileInputRef.current.value = '';

            // Recarrega lista de projetos e redireciona para a aba de modelos
            await fetchProjects();
            setBimSubTab('models');
          } catch (apiErr) {
            console.error('Erro ao salvar no banco:', apiErr);
            setUploadError('Arquivo enviado, mas houve erro ao salvar o registro no projeto.');
          } finally {
            setIsUploading(false);
          }
        }
      );
    } catch (err) {
      console.error('Erro geral ao cadastrar modelo BIM:', err);
      setUploadError('Ocorreu um erro inesperado ao cadastrar o modelo BIM.');
      setIsUploading(false);
    }
  };

  return (
    <div className="dashboard-container animate-fade-in">
      {/* Cabeçalho do Painel */}
      <div className="dashboard-header">
        <h1>
          <FaTachometerAlt style={{ color: '#10b981' }} />
          {t('sidebar.dashboard', 'DashBoard')}
        </h1>
        <p className="dashboard-subtitle">
          Plataforma Integrada de Inteligência: Indicadores em Tempo Real e Modelos BIM
        </p>
      </div>

      {/* Navegação Principal das Duas Áreas Solicitadas */}
      <div className="dashboard-main-nav">
        <button
          type="button"
          className={`dashboard-main-tab-btn ${mainTab === 'indicators' ? 'active' : ''}`}
          onClick={() => setMainTab('indicators')}
        >
          <FaChartLine />
          <span>Indicadores (PowerBI)</span>
          <span className="tab-badge">SUMAI - R3</span>
        </button>

        <button
          type="button"
          className={`dashboard-main-tab-btn ${mainTab === 'bim' ? 'active' : ''}`}
          onClick={() => setMainTab('bim')}
        >
          <FaCube />
          <span>Modelo BIM</span>
          <span className="tab-badge">{allBimModels.length} Modelos</span>
        </button>
      </div>

      {/* Cards de Métricas Rápidas Globais */}
      <div className="dashboard-stats-grid">
        <div className="dashboard-stat-card">
          <div className="dashboard-stat-icon projects">
            <FaFolder />
          </div>
          <div className="dashboard-stat-info">
            <span className="dashboard-stat-label">Total de Projetos</span>
            <p className="dashboard-stat-value">{loading ? '...' : projects.length}</p>
          </div>
        </div>

        <div className="dashboard-stat-card">
          <div className="dashboard-stat-icon powerbi">
            <FaChartLine />
          </div>
          <div className="dashboard-stat-info">
            <span className="dashboard-stat-label">Painel PowerBI</span>
            <p className="dashboard-stat-value text-warning">Ativo</p>
          </div>
        </div>

        <div className="dashboard-stat-card">
          <div className="dashboard-stat-icon bim">
            <FaCube />
          </div>
          <div className="dashboard-stat-info">
            <span className="dashboard-stat-label">Modelos BIM Cadastrados</span>
            <p className="dashboard-stat-value text-success">
              {allBimModels.length}
              <span className="fs-6 fw-normal text-muted ms-2">({projectsWithBimCount} obras)</span>
            </p>
          </div>
        </div>

        <div className="dashboard-stat-card">
          <div className="dashboard-stat-icon system">
            <FaCheckCircle />
          </div>
          <div className="dashboard-stat-info">
            <span className="dashboard-stat-label">Módulo Manutenção</span>
            <p className="dashboard-stat-value">{loading ? '...' : maintenanceCount}</p>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* CONTEÚDO DO DASHBOARD 1: INDICADORES (POWERBI)            */}
      {/* ========================================================= */}
      {mainTab === 'indicators' && (
        <div className="animate-fade-in">
          <div className="powerbi-card" ref={powerBiWrapperRef}>
            <div className="powerbi-card-header">
              <div className="powerbi-title-group">
                <h5>
                  <FaChartLine style={{ color: '#f59e0b' }} />
                  Painel SUMAI - R3 (PowerBI)
                </h5>
                <Badge bg="success" className="px-2 py-1">Online</Badge>
                <Badge bg="secondary" className="px-2 py-1">Interativo</Badge>
              </div>

              <div className="powerbi-actions">
                <Button
                  variant="outline-secondary"
                  size="sm"
                  onClick={() => window.open(POWER_BI_URL, '_blank')}
                  title="Abrir em Nova Aba"
                  className="d-flex align-items-center gap-1"
                >
                  <FaExternalLinkAlt />
                  <span className="d-none d-sm-inline">Abrir no PowerBI</span>
                </Button>

                <Button
                  variant="outline-primary"
                  size="sm"
                  onClick={handleToggleFullscreen}
                  title={isFullscreen ? 'Sair da Tela Cheia' : 'Tela Cheia'}
                  className="d-flex align-items-center gap-1"
                >
                  {isFullscreen ? <FaCompress /> : <FaExpand />}
                  <span className="d-none d-sm-inline">
                    {isFullscreen ? 'Sair da Tela Cheia' : 'Tela Cheia'}
                  </span>
                </Button>
              </div>
            </div>

            <div className="powerbi-iframe-container">
              <iframe
                title="Painel_SUMAI - R3"
                className="powerbi-iframe"
                src={POWER_BI_URL}
                allowFullScreen={true}
              />
            </div>
          </div>

          {/* Dica / Info sobre o painel */}
          <Alert variant="info" className="d-flex align-items-center gap-3">
            <FaInfoCircle className="fs-4 flex-shrink-0" />
            <div>
              <strong>Indicadores Dinâmicos de Manutenção e Edificações:</strong> Você pode clicar nos gráficos e filtros dentro do painel PowerBI para analisar os dados segmentados por unidade, severidade ou tipo de patologia.
            </div>
          </Alert>
        </div>
      )}

      {/* ========================================================= */}
      {/* CONTEÚDO DO DASHBOARD 2: MODELO BIM                       */}
      {/* ========================================================= */}
      {mainTab === 'bim' && (
        <div className="animate-fade-in">
          {/* Sub-navegação do Dashboard 2: Visualização vs Cadastro */}
          <div className="bim-subnav">
            <button
              type="button"
              className={`bim-subnav-btn ${bimSubTab === 'models' ? 'active' : ''}`}
              onClick={() => setBimSubTab('models')}
            >
              <FaLayerGroup />
              <span>Modelos Cadastrados ({allBimModels.length})</span>
            </button>

            <button
              type="button"
              className={`bim-subnav-btn ${bimSubTab === 'register' ? 'active' : ''}`}
              onClick={() => setBimSubTab('register')}
            >
              <FaCloudUploadAlt />
              <span>Cadastrar Novo Modelo BIM</span>
            </button>
          </div>

          {/* Notificação de Sucesso se cadastrou recentemente */}
          {uploadSuccess && (
            <Alert variant="success" dismissible onClose={() => setUploadSuccess(null)} className="mb-3">
              <FaCheckCircle className="me-2" />
              {uploadSuccess}
            </Alert>
          )}

          {/* SUB-ABA 1: VISUALIZAÇÃO E LISTAGEM DE MODELOS BIM */}
          {bimSubTab === 'models' && (
            <div>
              {/* Barra de Filtro e Ação Rápida */}
              <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                <div className="d-flex align-items-center gap-2">
                  <span className="text-muted small fw-semibold">Filtrar por Projeto:</span>
                  <Form.Select
                    size="sm"
                    style={{ width: '240px' }}
                    value={projectFilter}
                    onChange={(e) => setProjectFilter(e.target.value)}
                  >
                    <option value="all">Todos os Projetos ({allBimModels.length})</option>
                    {projects.map((proj) => (
                      <option key={proj.id} value={proj.id}>
                        {proj.name}
                      </option>
                    ))}
                  </Form.Select>
                </div>

                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setBimSubTab('register')}
                  className="d-flex align-items-center gap-2"
                >
                  <FaCloudUploadAlt />
                  Cadastrar Modelo BIM
                </Button>
              </div>

              {filteredBimModels.length === 0 ? (
                <div className="dashboard-empty-state">
                  <FaCube className="empty-icon" />
                  <h4>Nenhum Modelo BIM Encontrado</h4>
                  <p>
                    {projectFilter === 'all'
                      ? 'Nenhum modelo BIM (.ifc, .bim, etc.) foi cadastrado ainda na plataforma.'
                      : 'Este projeto selecionado ainda não possui modelos BIM vinculados.'}
                  </p>
                  <Button
                    variant="success"
                    onClick={() => setBimSubTab('register')}
                    className="mt-2"
                  >
                    <FaCloudUploadAlt className="me-2" />
                    Cadastrar Primeiro Modelo BIM
                  </Button>
                </div>
              ) : (
                <Row className="g-4">
                  {/* Coluna 1: Lista/Cards de Modelos */}
                  <Col lg={7}>
                    <div className="bim-models-grid">
                      {filteredBimModels.map((item) => (
                        <div
                          key={item.id}
                          className={`bim-model-card ${selectedBim?.id === item.id ? 'selected' : ''}`}
                          onClick={() => setSelectedBim(item)}
                        >
                          <div>
                            <div className="bim-model-header">
                              <div className="bim-model-icon">
                                <FaCube />
                              </div>
                              <Badge bg="primary">{item.format}</Badge>
                            </div>

                            <h6 className="bim-model-title">{item.name}</h6>
                            <div className="bim-model-project">
                              <FaFolder style={{ color: '#10b981' }} />
                              <span>{item.projectName}</span>
                            </div>

                            <div className="bim-model-meta">
                              <span className="bim-meta-pill">
                                Tamanho: {formatFileSize(item.size)}
                              </span>
                              <span className="bim-meta-pill">
                                Enviado: {item.uploadedAt}
                              </span>
                            </div>
                          </div>

                          <div className="bim-model-actions" onClick={(e) => e.stopPropagation()}>
                            <Button
                              variant="outline-primary"
                              size="sm"
                              href={item.url}
                              target="_blank"
                              rel="noreferrer"
                              className="d-flex align-items-center gap-1 flex-fill justify-content-center"
                            >
                              <FaDownload />
                              Baixar
                            </Button>

                            <Button
                              variant="outline-secondary"
                              size="sm"
                              onClick={() => navigate(`/projetos/${item.projectId}`)}
                              className="d-flex align-items-center gap-1"
                              title="Ir para o Projeto"
                            >
                              <FaExternalLinkAlt />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Col>

                  {/* Coluna 2: Detalhes e Visualizador 3D do Modelo Selecionado */}
                  <Col lg={5}>
                    {selectedBim && (
                      <div className="bim-preview-card">
                        <div className="bim-preview-header">
                          <div>
                            <h6 className="mb-0 fw-bold">{selectedBim.name}</h6>
                            <small className="text-muted">{selectedBim.projectName}</small>
                          </div>
                          <Badge bg="success">{selectedBim.format}</Badge>
                        </div>

                        {/* Viewport 3D estilizado com Grid de Geometria */}
                        <div className="bim-3d-viewport">
                          <div className="bim-3d-grid-lines" />
                          <div className="bim-viewport-center">
                            <FaCube className="bim-cube-icon" />
                            <h5>Gêmeo Digital & Modelo BIM</h5>
                            <p className="text-light small mb-3">
                              Visualização e integração do modelo tridimensional estruturado.
                            </p>

                            <div className="d-flex justify-content-center gap-2 flex-wrap">
                              <Button
                                variant="light"
                                size="sm"
                                href={selectedBim.url}
                                target="_blank"
                                rel="noreferrer"
                                className="d-inline-flex align-items-center gap-2"
                              >
                                <FaDownload /> Download IFC/BIM
                              </Button>

                              {selectedBim.omniverseLink ? (
                                <Button
                                  variant="success"
                                  size="sm"
                                  href={selectedBim.omniverseLink}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="d-inline-flex align-items-center gap-2"
                                >
                                  <FaEye /> Abrir no Omniverse
                                </Button>
                              ) : (
                                <Button
                                  variant="outline-light"
                                  size="sm"
                                  onClick={() => navigate(`/projetos/${selectedBim.projectId}`)}
                                  className="d-inline-flex align-items-center gap-2"
                                >
                                  Ver no Projeto <FaArrowRight />
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Ficha Técnica do Modelo */}
                        <Card.Body className="p-3">
                          <h6 className="fw-bold mb-2">Informações Técnicas</h6>
                          <div className="table-responsive">
                            <table className="table table-sm table-borderless mb-0 small">
                              <tbody>
                                <tr>
                                  <td className="text-muted" style={{ width: '130px' }}>Projeto:</td>
                                  <td className="fw-semibold">{selectedBim.projectName}</td>
                                </tr>
                                <tr>
                                  <td className="text-muted">Formato:</td>
                                  <td>{selectedBim.format}</td>
                                </tr>
                                <tr>
                                  <td className="text-muted">Tamanho:</td>
                                  <td>{formatFileSize(selectedBim.size)}</td>
                                </tr>
                                <tr>
                                  <td className="text-muted">Data de Envio:</td>
                                  <td>{selectedBim.uploadedAt}</td>
                                </tr>
                                <tr>
                                  <td className="text-muted">Armazenamento:</td>
                                  <td>Firebase Cloud Storage (Seguro)</td>
                                </tr>
                              </tbody>
                            </table>
                          </div>
                        </Card.Body>
                      </div>
                    )}
                  </Col>
                </Row>
              )}
            </div>
          )}

          {/* SUB-ABA 2: FORMULÁRIO DE CADASTRO DO MODELO BIM */}
          {bimSubTab === 'register' && (
            <div className="bim-upload-card">
              <div className="text-center mb-4">
                <div className="bim-model-icon mx-auto mb-2" style={{ width: '56px', height: '56px', fontSize: '1.8rem' }}>
                  <FaCube />
                </div>
                <h4 className="fw-bold">Cadastrar Novo Modelo BIM</h4>
                <p className="text-muted small">
                  Associe arquivos de modelos 3D (.ifc, .bim, .rvt, .dwg) ao projeto desejado na plataforma.
                </p>
              </div>

              {uploadError && (
                <Alert variant="danger" dismissible onClose={() => setUploadError(null)}>
                  {uploadError}
                </Alert>
              )}

              <Form onSubmit={handleBimSubmit}>
                {/* 1. Seleção do Projeto */}
                <Form.Group className="mb-3">
                  <Form.Label className="fw-semibold">1. Projeto Associado *</Form.Label>
                  <Form.Select
                    value={formProjectId}
                    onChange={(e) => setFormProjectId(e.target.value)}
                    required
                  >
                    <option value="" disabled>Selecione um projeto...</option>
                    {projects.map((proj) => (
                      <option key={proj.id} value={proj.id}>
                        {proj.name} ({proj.type || 'Edificação'})
                      </option>
                    ))}
                  </Form.Select>
                  <Form.Text className="text-muted">
                    O modelo BIM será vinculado à biblioteca e documentação deste projeto.
                  </Form.Text>
                </Form.Group>

                {/* 2. Nome do Modelo */}
                <Form.Group className="mb-3">
                  <Form.Label className="fw-semibold">2. Nome / Identificação do Modelo</Form.Label>
                  <Form.Control
                    type="text"
                    placeholder="Ex: Modelo Arquitetônico - Bloco A (IFC)"
                    value={formModelName}
                    onChange={(e) => setFormModelName(e.target.value)}
                  />
                  <Form.Text className="text-muted">
                    Se deixar em branco, o nome original do arquivo será utilizado.
                  </Form.Text>
                </Form.Group>

                {/* 3. Arquivo do Modelo BIM */}
                <Form.Group className="mb-3">
                  <Form.Label className="fw-semibold">3. Arquivo do Modelo 3D / BIM *</Form.Label>
                  
                  <div 
                    className="bim-upload-dropzone"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <FaCloudUploadAlt className="bim-dropzone-icon" />
                    <h6>Clique para selecionar o arquivo BIM</h6>
                    <p className="text-muted small mb-0">
                      Suporta formatos: <strong>.ifc, .bim, .rvt, .dwg, .nwd, .gltf, .glb</strong>
                    </p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".ifc,.bim,.rvt,.dwg,.nwd,.gltf,.glb,.obj"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        setFormBimFile(file);
                        if (file && !formModelName) {
                          setFormModelName(file.name);
                        }
                      }}
                    />
                  </div>

                  {formBimFile && (
                    <div className="bim-selected-file-badge">
                      <div className="d-flex align-items-center gap-2">
                        <FaCube />
                        <strong>{formBimFile.name}</strong>
                        <span>({formatFileSize(formBimFile.size)})</span>
                      </div>
                      <Button
                        variant="link"
                        size="sm"
                        className="text-danger p-0 text-decoration-none"
                        onClick={() => {
                          setFormBimFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                      >
                        Remover
                      </Button>
                    </div>
                  )}
                </Form.Group>

                {/* 4. Link Opcional do Visualizador Web / Omniverse */}
                <Form.Group className="mb-4">
                  <Form.Label className="fw-semibold">4. Link do Visualizador Web / Omniverse (Opcional)</Form.Label>
                  <Form.Control
                    type="url"
                    placeholder="https://exemplo.com/viewer ou link NVIDIA Omniverse"
                    value={formOmniverseLink}
                    onChange={(e) => setFormOmniverseLink(e.target.value)}
                  />
                  <Form.Text className="text-muted">
                    Se você possuir um link de visualização web externa, ele será integrado ao modelo.
                  </Form.Text>
                </Form.Group>

                {/* Barra de Progresso durante upload */}
                {isUploading && (
                  <div className="mb-4">
                    <div className="d-flex justify-content-between small mb-1">
                      <span>Enviando modelo BIM para o servidor...</span>
                      <strong>{uploadProgress}%</strong>
                    </div>
                    <ProgressBar now={uploadProgress} animated variant="success" />
                  </div>
                )}

                {/* Botões de Ação */}
                <div className="d-flex justify-content-end gap-2">
                  <Button
                    variant="outline-secondary"
                    onClick={() => setBimSubTab('models')}
                    disabled={isUploading}
                  >
                    Cancelar
                  </Button>

                  <Button
                    variant="success"
                    type="submit"
                    disabled={isUploading || !formBimFile || !formProjectId}
                    className="d-flex align-items-center gap-2 px-4"
                  >
                    <FaCloudUploadAlt />
                    {isUploading ? 'Enviando...' : 'Cadastrar Modelo BIM'}
                  </Button>
                </div>
              </Form>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default Dashboard;
