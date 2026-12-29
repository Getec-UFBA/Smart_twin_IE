// © 2024-2026 GETEC - Escola Politécnica da UFBA. Todos os direitos reservados. Veja o arquivo LICENSE.

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../contexts/AuthContext';
import UserHome from './UserHome';
import OrthoMarks from '../../components/OrthoMarks';
import full1000 from '../../assets/images/ortho/full-1000.webp';
import full2000 from '../../assets/images/ortho/full-2000.webp';
import slab from '../../assets/images/ortho/slab.webp';
import tiles from '../../assets/images/ortho/tiles.webp';
import './style.css';

const fullSrcSet = `${full1000} 1000w, ${full2000} 2000w`;

// Contorno das edificações e dos trechos, medidos sobre o ortomosaico com 1400 px de largura
const VIEW_BOX = '0 0 1400 1258';
const BUILDINGS = [
  'M155 347 340 186 548 428 625 357 656 357 664 556 553 655 478 726Z',
  'M782 381 1003 379 1003 445 1213 445 1216 676 1012 678 1010 745 882 745 842 735 840 500 785 498Z',
  'M203 768 325 668 425 783 1010 762 1132 880Q980 1010 800 1048 690 1062 570 1048L570 1005 510 1022Q310 950 203 768Z',
];

type Feature = { key: string; crop?: string; area?: [number, number, number, number]; outline?: boolean; marks?: boolean };

const FEATURES: Feature[] = [
  { key: 'ia', crop: slab, area: [250, 320, 240, 180] },
  { key: 'ortho', marks: true },
  { key: 'twins', outline: true },
  { key: 'analytics', crop: tiles, area: [215, 690, 240, 180] },
];

/** Apresentação para visitantes; quem entrou vê o resumo dos projetos. */
const Home: React.FC = () => {
  const { t } = useTranslation();
  const { user, loading } = useAuth();
  const [selected, setSelected] = useState(FEATURES[0]);

  // Evita mostrar a apresentação por um instante a quem já entrou
  if (loading) return null;
  if (user) return <UserHome name={user.name} />;

  return (
    <div className="landing">
      <section className="landing-hero">
        <div className="landing-hero-text">
          <h1>{t('home.hero_title')}</h1>
          <p>{t('home.hero_text')}</p>
          <div className="landing-actions">
            <Link to="/login" className="landing-button">{t('home.cta_button_guest')}</Link>
            <Link to="/register-user" className="landing-link">{t('home.create_account')}</Link>
          </div>
        </div>
        <figure className="landing-ortho">
          <img src={full1000} srcSet={fullSrcSet} sizes="(max-width: 899px) 120vw, 75vw" width="2000" height="1797" alt={t('home.ortho_alt')} />
          <figcaption>{t('home.ortho_caption')}</figcaption>
        </figure>
      </section>

      <section className="landing-features">
        <h2>{t('home.features_title')}</h2>
        <div className="landing-features-grid">
          <ul className="feature-list">
            {FEATURES.map(feature => (
              <li key={feature.key}>
                <button
                  type="button"
                  aria-pressed={feature === selected}
                  onClick={() => setSelected(feature)}
                >
                  <strong>{t(`home.feature_${feature.key}_title`)}</strong>
                  <span>{t(`home.feature_${feature.key}_desc`)}</span>
                </button>
              </li>
            ))}
          </ul>

          <div className={`feature-stage ${selected.crop ? 'is-crop' : ''}`}>
            {selected.crop && <img key={selected.key} className="feature-crop" src={selected.crop} width="1200" height="900" alt={t(`home.feature_${selected.key}_alt`)} />}
            {/* Ortomosaico inteiro; nos recortes, encolhe e mostra de onde o trecho saiu */}
            <div className="feature-map">
              <img src={full1000} width="1000" height="899" alt={selected.crop ? '' : t('home.ortho_alt')} />
              <svg viewBox={VIEW_BOX} aria-hidden="true">
                {selected.outline && BUILDINGS.map(path => <path key={path} d={path} pathLength={1} />)}
                {selected.area && <rect x={selected.area[0]} y={selected.area[1]} width={selected.area[2]} height={selected.area[3]} />}
              </svg>
              {selected.marks && <OrthoMarks />}
            </div>
          </div>
        </div>
      </section>

      <section className="landing-close">
        <div>
          <h2>{t('home.cta_welcome_guest')}</h2>
          <p>{t('home.cta_desc_guest')}</p>
        </div>
        <Link to="/login" className="landing-button">{t('home.cta_button_guest')}</Link>
      </section>
    </div>
  );
};

export default Home;
