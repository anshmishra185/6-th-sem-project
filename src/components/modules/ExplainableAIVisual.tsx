import React from 'react';
import { ModuleVisualFrame } from './ModuleVisualFrame';
import { ExplainableAILogo } from '../logos';
import { RAILWAY_PHOTOS } from '../../utils/media';

interface Props {
  badges?: React.ReactNode;
  actions?: React.ReactNode;
}

export const ExplainableAIVisual: React.FC<Props> = ({ badges, actions }) => (
  <ModuleVisualFrame
    moduleNum="01"
    title="Explainable AI Centre"
    description="Inspect SHAP waterfall contributions, global feature importance, and model explanations behind RailAI 2.0 delay outputs."
    imageSrc="/assets/railway/explainable-ai/control-room.jpg"
    fallbackSrc={RAILWAY_PHOTOS.controlRoom.fallbackUrl}
    imageAlt="Indian Railways west control room at Dehri-on-Sone railway station"
    sourceLabel="Dehri-on-Sone Station West Control Room • Wikimedia Commons"
    sourcePage={RAILWAY_PHOTOS.controlRoom.sourcePage}
    license={RAILWAY_PHOTOS.controlRoom.license}
    accentHex="#00D4FF"
    logoSlot={<ExplainableAILogo size={66} theme="dark" autoPlay />}
    badges={badges}
    actions={actions}
  />
);
