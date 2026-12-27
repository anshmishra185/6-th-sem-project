import React from 'react';
import { ModuleVisualFrame } from './ModuleVisualFrame';
import { PropagationNetworkLogo } from '../logos';
import { RAILWAY_PHOTOS } from '../../utils/media';

interface Props {
  badges?: React.ReactNode;
  actions?: React.ReactNode;
}

export const PropagationNetworkVisual: React.FC<Props> = ({ badges, actions }) => (
  <ModuleVisualFrame
    moduleNum="04"
    title="Railway Delay Propagation Network"
    description="Interactive graph exploring connected train services, stations, shared-rake proxies, and downstream risk tiers with explicit scientific caveats."
    imageSrc="/assets/railway/propagation-network/junction-overbridge.jpg"
    fallbackSrc={RAILWAY_PHOTOS.junctionOverbridge.fallbackUrl}
    imageAlt="Multiple tracks and interlocking yard at Barharwa Railway Junction"
    sourceLabel="Barharwa Junction Multi-Track Yard • Wikimedia Commons"
    sourcePage={RAILWAY_PHOTOS.junctionOverbridge.sourcePage}
    license={RAILWAY_PHOTOS.junctionOverbridge.license}
    accentHex="#FFB020"
    logoSlot={<PropagationNetworkLogo size={66} theme="dark" autoPlay />}
    badges={badges}
    actions={actions}
  />
);
