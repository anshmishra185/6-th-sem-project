import React from 'react';
import { ModuleVisualFrame } from './ModuleVisualFrame';
import { DelayForecastLogo } from '../logos';
import { RAILWAY_PHOTOS } from '../../utils/media';

interface Props {
  title?: string;
  description?: string;
  badges?: React.ReactNode;
  actions?: React.ReactNode;
}

export const DelayForecastVisual: React.FC<Props> = ({
  title = 'Two-Stage AI Delay Prediction',
  description = 'Stage 1 classifies On-Time vs Delayed; if Delayed, Stage 2 estimates expected delay duration in minutes and links directly to SHAP explanations & uncertainty intervals.',
  badges,
  actions,
}) => (
  <ModuleVisualFrame
    moduleNum="03"
    title={title}
    description={description}
    imageSrc="/assets/railway/delay-forecast/vande-bharat-train.jpg"
    fallbackSrc={RAILWAY_PHOTOS.vandeBharatArrival.fallbackUrl}
    imageAlt="Indian Railways Vande Bharat Express passenger train at station platform"
    sourceLabel="Vande Bharat Express at Station • Wikimedia Commons"
    sourcePage={RAILWAY_PHOTOS.vandeBharatArrival.sourcePage}
    license={RAILWAY_PHOTOS.vandeBharatArrival.license}
    accentHex="#0EA5E9"
    logoSlot={<DelayForecastLogo size={66} theme="dark" autoPlay />}
    badges={badges}
    actions={actions}
  />
);
