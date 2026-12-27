import React from 'react';
import { ModuleVisualFrame } from './ModuleVisualFrame';
import { MultiModelLogo } from '../logos';
import { RAILWAY_PHOTOS } from '../../utils/media';

interface Props {
  badges?: React.ReactNode;
  actions?: React.ReactNode;
}

export const MultiModelVisual: React.FC<Props> = ({ badges, actions }) => (
  <ModuleVisualFrame
    moduleNum="02"
    title="Multi-Model Intelligence Centre"
    description="Compare CatBoost, XGBoost, and LightGBM across classification and regression using chronological validation data — never fabricated scores."
    imageSrc="/assets/railway/multi-model/signal-cabin.jpg"
    fallbackSrc={RAILWAY_PHOTOS.signalCabin.fallbackUrl}
    imageAlt="Indian Railways signal and traffic control cabin near Mahalaxmi"
    sourceLabel="Signal Cabin near Mahalaxmi Station • Wikimedia Commons"
    sourcePage={RAILWAY_PHOTOS.signalCabin.sourcePage}
    license={RAILWAY_PHOTOS.signalCabin.license}
    accentHex="#A78BFA"
    logoSlot={<MultiModelLogo size={66} theme="dark" autoPlay />}
    badges={badges}
    actions={actions}
  />
);
