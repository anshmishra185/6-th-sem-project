import React from 'react';
import { ModuleVisualFrame } from './ModuleVisualFrame';
import { UnifiedPlatformLogo } from '../logos';
import { RAILWAY_PHOTOS } from '../../utils/media';

interface Props {
  badges?: React.ReactNode;
  actions?: React.ReactNode;
  footerMeta?: React.ReactNode;
}

export const UnifiedPlatformVisual: React.FC<Props> = ({ badges, actions, footerMeta }) => (
  <ModuleVisualFrame
    moduleNum="07"
    title="Predicting Delays. Explaining Intelligence. Powering Smarter Railways."
    description="Unified command workspace combining SHAP explainability, multi-model ML comparison, two-stage forecasting, conformal uncertainty, and historical railway intelligence."
    imageSrc="/assets/railway/unified-platform/vande-bharat-hero.jpg"
    fallbackSrc={RAILWAY_PHOTOS.vandeBharatHero.fallbackUrl}
    imageAlt="Indian Railways Vande Bharat Express operating on the Mumbai corridor"
    sourceLabel="Vande Bharat Express, Mumbai Corridor • Wikimedia Commons"
    sourcePage={RAILWAY_PHOTOS.vandeBharatHero.sourcePage}
    license={RAILWAY_PHOTOS.vandeBharatHero.license}
    accentHex="#00D4FF"
    minHeightClass="min-h-[300px] sm:min-h-[330px]"
    logoSlot={<UnifiedPlatformLogo size={74} theme="dark" autoPlay />}
    badges={badges}
    actions={actions}
    footerMeta={footerMeta}
  />
);
