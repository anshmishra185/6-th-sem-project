# RailAI 2.0 — Authentic Railway Image Sources & Licensing

Every photograph used in RailAI 2.0 is a **real Indian Railways photograph** stored locally in this repository — no AI-generated trains, no fictional locomotives, no foreign railway photography, and no watermarked stock assets.

## Seven Primary Module Visual Identities

| Module | Component | Local Asset Path | Original Source URL (Wikimedia Commons) | License | Notes |
|---|---|---|---|---|---|
| **01 — Explainable AI Centre** | `ExplainableAIVisual.tsx` | `public/assets/railway/explainable-ai/control-room.jpg` | https://commons.wikimedia.org/wiki/File:Dehri-on-Sone_railway_station_west_control_room.JPG | CC BY-SA 4.0 | Authentic Indian Railways west control room at Dehri-on-Sone |
| **02 — Multi-Model Intelligence Centre** | `MultiModelVisual.tsx` | `public/assets/railway/multi-model/signal-cabin.jpg` | https://commons.wikimedia.org/wiki/File:Old_Signal_Cabin_near_Mahalaxmi_Railway_Station.jpg | CC0 | Indian Railways signalling & traffic control cabin near Mahalaxmi |
| **03 — Railway Delay Forecasting** | `DelayForecastVisual.tsx` | `public/assets/railway/delay-forecast/vande-bharat-train.jpg` | https://commons.wikimedia.org/wiki/File:Vande_Bharat_train.jpg | CC BY-SA 4.0 | Vande Bharat Express passenger train at station platform |
| **04 — Railway Delay Propagation Network** | `PropagationNetworkVisual.tsx` | `public/assets/railway/propagation-network/junction-overbridge.jpg` | https://commons.wikimedia.org/wiki/File:Barharwa_Junction_taken_from_overbridge.jpg | CC BY-SA 3.0 | Multi-track yard and interlocking junction at Barharwa |
| **05 — Prediction Reliability Centre** | `ReliabilityVisual.tsx` | `public/assets/railway/reliability/indian-tracks.jpg` | https://commons.wikimedia.org/wiki/File:Indian_railway_tracks.jpg | CC BY-SA 3.0 | Broad-gauge Indian Railways tracks on Panipat corridor |
| **06 — Historical Railway Intelligence** | `HistoricalIntelligenceVisual.tsx` | `public/assets/railway/historical-intelligence/csmt-exterior.jpg` | https://commons.wikimedia.org/wiki/File:Chhatrapati_Shivaji_Terminus_(Victoria_Terminus).jpg | CC BY-SA 3.0 | Historic Chhatrapati Shivaji Maharaj Terminus heritage station |
| **07 — Unified Railway Intelligence Platform** | `UnifiedPlatformVisual.tsx` | `public/assets/railway/unified-platform/vande-bharat-hero.jpg` | https://commons.wikimedia.org/wiki/File:Vande_Bharat_Express_around_Mumbai.jpg | CC BY-SA 4.0 | Vande Bharat Express operating on Mumbai corridor |

## Additional Verified Local Photographs (`public/images/railways/`)

| File | Original Source URL | License |
|---|---|---|
| `rajdhani-wap7.jpg` | https://commons.wikimedia.org/wiki/File:WAP7_Rajdhani_03092017.jpg | CC BY 3.0 |
| `shatabdi-express.jpg` | https://commons.wikimedia.org/wiki/File:Shatabdi_Express.jpg | CC BY 2.0 |
| `wap7-track.jpg` | https://commons.wikimedia.org/wiki/File:WAP-7_class_electric_locomotive_of_Indian_Railways.jpg | CC BY-SA 3.0 |
| `wag12-loco.jpg` | https://commons.wikimedia.org/wiki/File:WAG-12.jpg | CC BY-SA 4.0 |
| `csmt-platform.jpg` | https://commons.wikimedia.org/wiki/File:CSMT_Platform.jpg | CC BY-SA 4.0 |
| `howrah-exterior.jpg` | https://commons.wikimedia.org/wiki/File:Howrah_Railway_Station.jpg | CC BY-SA 4.0 |
| `howrah-platform.jpg` | https://commons.wikimedia.org/wiki/File:Platform_1_of_Howrah_Junction_Railway_Station.jpg | CC BY-SA 4.0 |
| `ndls-platform.jpg` | https://commons.wikimedia.org/wiki/File:New_Delhi_railway_station_Platform_1.jpg | CC BY-SA 4.0 |
| `chenab-bridge.jpg` | https://commons.wikimedia.org/wiki/File:Chenab_Rail_Bridge,_Reasi_district,_Jammu_and_Kashmir,_India.jpg | GODL-India |
| `konkan-landscape.jpg` | https://commons.wikimedia.org/wiki/File:Konkan_Landscape.jpg | Public domain |

## Official Indian Railways Logo & Independence Policy

- **No official emblem is forged, redrawn, or bundled without authorization.**
- RailAI 2.0 is an **independent academic project** and is **not** an official Indian Railways or CRIS product.
- Official Indian Railways reference portals:
  - https://indianrailways.gov.in/
  - https://rb.indianrailways.gov.in/
  - https://ncr.indianrailways.gov.in/ministry/our-department/preview/153
- If you obtain authorization to display the official emblem for your academic presentation, place the unmodified original file at `public/assets/branding/indian-railways-official-logo.svg`. `MainProjectBrand.tsx` automatically detects and displays it separately from the RailAI 2.0 brand logo with original proportions preserved.
- *Before commercial deployment*, verify each Wikimedia Commons file's exact author credit and share-alike terms on its linked source page.
