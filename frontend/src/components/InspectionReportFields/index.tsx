// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import React from 'react';
import { useTranslation } from 'react-i18next';
import { Row, Col, Form } from 'react-bootstrap';
import type { IInspectionReportInfo, IProject } from '../../models/IProject';

interface Props {
  value: IInspectionReportInfo;
  onChange: (value: IInspectionReportInfo) => void;
  project: IProject | null;
}

const ROOF_TYPES = ['Fibrocimento', 'Cerâmico', 'Concreto', 'Metálico', 'Misto'];

/** Dados do laudo em PDF. Campo vazio usa o valor do projeto, mostrado como sugestão. */
const InspectionReportFields: React.FC<Props> = ({ value, onChange, project }) => {
  const { t } = useTranslation();

  const fields: { key: keyof IInspectionReportInfo; label: string; fromProject?: string; type?: string }[] = [
    { key: 'dronePilot', label: t('report_fields.drone_pilot') },
    { key: 'observer', label: t('report_fields.observer') },
    { key: 'requester', label: t('report_fields.requester'), fromProject: project?.responsible },
    { key: 'unitResponsible', label: t('report_fields.unit_responsible'), fromProject: project?.unitDirector },
    { key: 'unitContact', label: t('report_fields.unit_contact'), type: 'tel' },
    { key: 'buildingYear', label: t('report_fields.building_year'), fromProject: project?.buildingYear },
    { key: 'builtArea', label: t('report_fields.built_area'), fromProject: project?.builtArea },
    { key: 'roofTypology', label: t('report_fields.roof_typology'), fromProject: project?.roofTypology },
    { key: 'address', label: t('report_fields.address'), fromProject: project?.address },
  ];

  return (
    <fieldset className="border-top pt-3 mb-3">
      <legend className="fs-6 fw-bold mb-1">{t('report_fields.title')}</legend>
      <p className="text-muted small">{t('report_fields.hint')}</p>
      <Row>
        {fields.map(({ key, label, fromProject, type }) => (
          <Col md={6} key={key}>
            <Form.Group className="mb-3" controlId={`report-${key}`}>
              <Form.Label>{label}</Form.Label>
              <Form.Control
                type={type || 'text'}
                maxLength={200}
                list={key === 'roofTypology' ? 'report-roof-types' : undefined}
                value={value[key] || ''}
                placeholder={fromProject ? t('report_fields.from_project', { value: fromProject }) : ''}
                onChange={e => onChange({ ...value, [key]: e.target.value })}
              />
            </Form.Group>
          </Col>
        ))}
      </Row>
      <datalist id="report-roof-types">
        {ROOF_TYPES.map(roof => <option key={roof} value={roof} />)}
      </datalist>
    </fieldset>
  );
};

export default InspectionReportFields;
