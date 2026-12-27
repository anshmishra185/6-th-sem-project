import React from 'react';
import { ModuleVisualFrame } from './ModuleVisualFrame';
import { HistoricalIntelligenceLogo } from '../logos';
import { RAILWAY_PHOTOS } from '../../utils/media';

interface Props {
  badges?: React.ReactNode;
  actions?: React.ReactNode;
}

export const HistoricalIntelligenceVisual: React.FC<Props> = ({ badges, actions }) => (
  <ModuleVisualFrame
    moduleNum="06"
    title="Historical Railway Intelligence"
    description="Historical delay distributions, seasonal curves, zone comparisons, departure windows, and data-derived pattern insights."
    imageSrc="/assets/railway/historical-intelligence/csmt-exterior.jpg"
    fallbackSrc={RAILWAY_PHOTOS.csmtExterior.fallbackUrl}
    imageAlt="Historic Chhatrapati Shivaji Maharaj Terminus railway architecture in Mumbai"
    sourceLabel="Chhatrapati Shivaji Maharaj Terminus • Wikimedia Commons"
    sourcePage={RAILWAY_PHOTOS.csmtExterior.sourcePage}
    license={RAILWAY_PHOTOS.csmtExterior.license}
    accentHex="#60A5FA"
    logoSlot={<HistoricalIntelligenceLogo size={66} theme="dark" autoPlay />}
    badges={badges}
    actions={actions}
  />
);
