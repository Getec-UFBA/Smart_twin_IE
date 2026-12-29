// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

export interface IOAE {
  id: string;
  name: string;
  bimModelUrl: string;
}

export interface IDetection {
  id: string;
  class_name: string;
  confidence: number;
  box: { x1: number; y1: number; x2: number; y2: number };
  maintenanceAt?: string;
  maintenanceResponsible?: string;
  maintenanceNotes?: string;
  maintenanceCost?: number;
  status?: 'pending' | 'resolved';
}

export interface IGeoDetection {
  id: string;
  class_name: string;
  confidence: number;
  pixel_box: { x1: number; y1: number; x2: number; y2: number };
  geo_box: { lat1: number; lon1: number; lat2: number; lon2: number };
  center: { lat: number; lon: number };
  maintenanceAt?: string;
  maintenanceResponsible?: string;
  maintenanceNotes?: string;
  maintenanceCost?: number;
  status?: 'pending' | 'resolved';
}

export interface IImage {
  url: string;
  detections?: IDetection[];
  originalName?: string;
  hash?: string;
  size?: number;
}

export interface IOrthoResult {
  url: string;
  previewUrl?: string;
  detections: IGeoDetection[];
  originalName?: string;
  hash?: string;
}

export interface IOrthoJob {
  id: string;
  originalName: string;
  /** Arquivo enviado, apagado no fim da análise. */
  source: string;
  startedAt: string;
  /** Etapa atual e andamento, de 0 a 100: lidos do Storage, não ficam no banco. */
  status?: string;
  progress?: number;
}

/** Dados do laudo informados na inspeção. Os vazios usam o valor do projeto, quando existe. */
export interface IInspectionReportInfo {
  dronePilot?: string;
  observer?: string;
  requester?: string;
  unitResponsible?: string;
  unitContact?: string;
  buildingYear?: string;
  builtArea?: string;
  roofTypology?: string;
  address?: string;
}

export interface IInspection {
  id: string;
  inspectionType: string;
  inspectionObjective: string;
  inspectionDate: string;
  inspectionResponsible: string;
  images: IImage[];
  orthoResults?: IOrthoResult[];
  /** Ortomosaico em análise. */
  orthoJob?: IOrthoJob | null;
  /** Motivo da falha da última análise. */
  orthoError?: string | null;
  isPast?: boolean;
  reportInfo?: IInspectionReportInfo;
}
export interface IProject {
  id: string;
  userId: string;
  name: string;
  address: string;
  type: string;
  responsible: string;
  coverImageUrl: string;
  modules: {
    progress: boolean;
    security: boolean;
    maintenance: boolean;
  };
  bimModelUrl: string;
  oae?: IOAE[];
  omniverseLink?: string;
  processedImages?: string[];
  buildingYear?: string;
  builtArea?: string;
  facadeTypology?: string;
  roofTypology?: string;
  buildingAcronym?: string;
  unitDirector?: string;
  inspections?: IInspection[];
  cadFiles?: ILibraryFile[];
  bimFiles?: ILibraryFile[];
  extraFiles?: ILibraryFile[];
  photogrammetryProducts?: IPhotogrammetryBatch[];
  onlyLibrary?: boolean;
}

export interface ILibraryFile {
  id: string;
  name: string;
  url: string;
  size?: number;
  uploadedAt: string;
  format?: string;
  category?: string;
}

export interface IPhotogrammetryBatch {
  id: string;
  date: string;
  title: string;
  responsible?: string;
  description?: string;
  files: ILibraryFile[];
}
