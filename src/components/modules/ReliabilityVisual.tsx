import React from 'react';
import { ModuleVisualFrame } from './ModuleVisualFrame';
import { ReliabilityLogo } from '../logos';
import { RAILWAY_PHOTOS } from '../../utils/media';

interface Props {
  badges?: React.ReactNode;
  actions?: React.ReactNode;
}

export const ReliabilityVisual: React.FC<Props> = ({ badges, actions }) => (
  <ModuleVisualFrame
    moduleNum="05"
    title="Prediction Uncertainty & Reliability Centre"
    description="Communicating prediction uncertainty through split conformal intervals, reliability diagrams, and Brier calibration scores."
    imageSrc="/assets/railway/reliability/indian-tracks.jpg"
    fallbackSrc={RAILWAY_PHOTOS.indianTracks.fallbackUrl}
    imageAlt="Broad-gauge Indian Railways tracks at Panipat corridor"
    sourceLabel="Panipat Broad-Gauge Track Corridor • Wikimedia Commons"
    sourcePage={RAILWAY_PHOTOS.indianTracks.sourcePage}
    license={RAILWAY_PHOTOS.indianTracks.license}
    accentHex="#22C55E"
    logoSlot={<ReliabilityLogo size={66} theme="dark" autoPlay />}
    badges={badges}
    actions={actions}
  />
);
