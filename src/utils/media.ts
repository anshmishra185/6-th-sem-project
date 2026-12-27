/**
 * Authentic Indian Railways photography sourced from Wikimedia Commons
 * and stored locally in /public/images/railways for fast, reliable loading.
 * Exact license tags fetched from the Wikimedia Commons API.
 */
export interface RailwayPhoto {
  id: string;
  title: string;
  category: string;
  url: string;
  fallbackUrl: string;
  sourcePage: string;
  license: string;
  caption: string;
}

export const RAILWAY_PHOTOS = {
  vandeBharatHero: {
    id: 'vande-bharat-hero',
    title: 'Vande Bharat Express around Mumbai',
    category: 'Vande Bharat Express',
    url: '/images/railways/vande-bharat-hero.jpg',
    fallbackUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Vande_Bharat_Express_around_Mumbai.jpg?width=1600',
    sourcePage: 'https://commons.wikimedia.org/wiki/File:Vande_Bharat_Express_around_Mumbai.jpg',
    license: 'CC BY-SA 4.0',
    caption: 'Indian Railways Vande Bharat Express operating on the Mumbai corridor',
  },
  vandeBharatArrival: {
    id: 'vande-bharat-train',
    title: 'Vande Bharat Express at Station',
    category: 'Arrivals & Platforms',
    url: '/images/railways/vande-bharat-train.jpg',
    fallbackUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Vande_Bharat_train.jpg?width=1280',
    sourcePage: 'https://commons.wikimedia.org/wiki/File:Vande_Bharat_train.jpg',
    license: 'CC BY-SA 4.0',
    caption: 'Vande Bharat Express passenger train at station platform',
  },
  rajdhaniWap7: {
    id: 'rajdhani-wap7',
    title: 'WAP-7 Hauling Rajdhani Express',
    category: 'Rajdhani Express',
    url: '/images/railways/rajdhani-wap7.jpg',
    fallbackUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/WAP7_Rajdhani_03092017.jpg?width=1280',
    sourcePage: 'https://commons.wikimedia.org/wiki/File:WAP7_Rajdhani_03092017.jpg',
    license: 'CC BY 3.0',
    caption: 'Bengaluru – Hazrat Nizamuddin Rajdhani Express hauled by a WAP-7 electric locomotive',
  },
  shatabdiExpress: {
    id: 'shatabdi-express',
    title: 'Shatabdi Express',
    category: 'Shatabdi Express',
    url: '/images/railways/shatabdi-express.jpg',
    fallbackUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Shatabdi_Express.jpg?width=1280',
    sourcePage: 'https://commons.wikimedia.org/wiki/File:Shatabdi_Express.jpg',
    license: 'CC BY 2.0',
    caption: 'Indian Railways Shatabdi Express awaiting departure',
  },
  csmtExterior: {
    id: 'csmt-exterior',
    title: 'Chhatrapati Shivaji Maharaj Terminus',
    category: 'Station Architecture',
    url: '/images/railways/csmt-exterior.jpg',
    fallbackUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Chhatrapati_Shivaji_Terminus_(Victoria_Terminus).jpg?width=1280',
    sourcePage:
      'https://commons.wikimedia.org/wiki/File:Chhatrapati_Shivaji_Terminus_(Victoria_Terminus).jpg',
    license: 'CC BY-SA 3.0',
    caption: 'Iconic Chhatrapati Shivaji Maharaj Terminus architecture in Mumbai',
  },
  csmtPlatform: {
    id: 'csmt-platform',
    title: 'CSMT Station Platform',
    category: 'Station Platforms',
    url: '/images/railways/csmt-platform.jpg',
    fallbackUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/CSMT_Platform.jpg?width=1280',
    sourcePage: 'https://commons.wikimedia.org/wiki/File:CSMT_Platform.jpg',
    license: 'CC BY-SA 4.0',
    caption: 'Chhatrapati Shivaji Maharaj Terminus railway platform, Mumbai',
  },
  howrahExterior: {
    id: 'howrah-exterior',
    title: 'Howrah Junction Railway Station',
    category: 'Station Architecture',
    url: '/images/railways/howrah-exterior.jpg',
    fallbackUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Howrah_Railway_Station.jpg?width=1280',
    sourcePage: 'https://commons.wikimedia.org/wiki/File:Howrah_Railway_Station.jpg',
    license: 'CC BY-SA 4.0',
    caption: 'Howrah Junction terminal exterior — Eastern Railway hub',
  },
  howrahPlatform: {
    id: 'howrah-platform',
    title: 'Howrah Junction Platform 1',
    category: 'Station Platforms',
    url: '/images/railways/howrah-platform.jpg',
    fallbackUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Platform_1_of_Howrah_Junction_Railway_Station.jpg?width=1280',
    sourcePage:
      'https://commons.wikimedia.org/wiki/File:Platform_1_of_Howrah_Junction_Railway_Station.jpg',
    license: 'CC BY-SA 4.0',
    caption: 'Platform 1 of Howrah Junction Railway Station',
  },
  ndlsPlatform: {
    id: 'ndls-platform',
    title: 'New Delhi Railway Station Platform 1',
    category: 'Station Platforms',
    url: '/images/railways/ndls-platform.jpg',
    fallbackUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/New_Delhi_railway_station_Platform_1.jpg?width=1280',
    sourcePage:
      'https://commons.wikimedia.org/wiki/File:New_Delhi_railway_station_Platform_1.jpg',
    license: 'CC BY-SA 4.0',
    caption: 'Platform 1 at New Delhi Railway Station (NDLS)',
  },
  wap7Track: {
    id: 'wap7-track',
    title: 'WAP-7 Electric Locomotive on Tracks',
    category: 'Electric Locomotives',
    url: '/images/railways/wap7-track.jpg',
    fallbackUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/WAP-7_class_electric_locomotive_of_Indian_Railways.jpg?width=1280',
    sourcePage:
      'https://commons.wikimedia.org/wiki/File:WAP-7_class_electric_locomotive_of_Indian_Railways.jpg',
    license: 'CC BY-SA 3.0',
    caption: 'Indian Railways WAP-7 electric locomotive hauling express coaches on mainline tracks',
  },
  wag12Loco: {
    id: 'wag12-loco',
    title: 'WAG-12 Electric Locomotive',
    category: 'Electric Locomotives',
    url: '/images/railways/wag12-loco.jpg',
    fallbackUrl: 'https://commons.wikimedia.org/wiki/Special:FilePath/WAG-12.jpg?width=1280',
    sourcePage: 'https://commons.wikimedia.org/wiki/File:WAG-12.jpg',
    license: 'CC BY-SA 4.0',
    caption: 'Indian Railways 12,000 HP WAG-12 twin-section electric locomotive',
  },
  indianTracks: {
    id: 'indian-tracks',
    title: 'Indian Railway Tracks',
    category: 'Tracks & Corridors',
    url: '/images/railways/indian-tracks.jpg',
    fallbackUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Indian_railway_tracks.jpg?width=1280',
    sourcePage: 'https://commons.wikimedia.org/wiki/File:Indian_railway_tracks.jpg',
    license: 'CC BY-SA 3.0',
    caption: 'Broad-gauge Indian Railways tracks at Panipat corridor',
  },
  junctionOverbridge: {
    id: 'junction-overbridge',
    title: 'Barharwa Railway Junction Yard',
    category: 'Junctions & Tracks',
    url: '/images/railways/junction-overbridge.jpg',
    fallbackUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Barharwa_Junction_taken_from_overbridge.jpg?width=1280',
    sourcePage:
      'https://commons.wikimedia.org/wiki/File:Barharwa_Junction_taken_from_overbridge.jpg',
    license: 'CC BY-SA 3.0',
    caption: 'Multiple tracks and interlocking yard at Barharwa Junction seen from overbridge',
  },
  controlRoom: {
    id: 'control-room',
    title: 'Indian Railways Station Control Room',
    category: 'Operations & Control',
    url: '/images/railways/control-room.jpg',
    fallbackUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Dehri-on-Sone_railway_station_west_control_room.JPG?width=1280',
    sourcePage:
      'https://commons.wikimedia.org/wiki/File:Dehri-on-Sone_railway_station_west_control_room.JPG',
    license: 'CC BY-SA 4.0',
    caption: 'West control room at Dehri-on-Sone railway station, Indian Railways',
  },
  chenabBridge: {
    id: 'chenab-bridge',
    title: 'Chenab Rail Bridge',
    category: 'Tracks & Bridges',
    url: '/images/railways/chenab-bridge.jpg',
    fallbackUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Chenab_Rail_Bridge,_Reasi_district,_Jammu_and_Kashmir,_India.jpg?width=1280',
    sourcePage:
      'https://commons.wikimedia.org/wiki/File:Chenab_Rail_Bridge,_Reasi_district,_Jammu_and_Kashmir,_India.jpg',
    license: 'GODL-India',
    caption: 'Chenab Rail Bridge in Reasi district, Jammu and Kashmir',
  },
  konkanLandscape: {
    id: 'konkan-landscape',
    title: 'Konkan Railway Route',
    category: 'Railway Landscapes',
    url: '/images/railways/konkan-landscape.jpg',
    fallbackUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Konkan_Landscape.jpg?width=1280',
    sourcePage: 'https://commons.wikimedia.org/wiki/File:Konkan_Landscape.jpg',
    license: 'Public domain',
    caption: 'Scenic corridor along India’s Konkan Railway route',
  },
  signalCabin: {
    id: 'signal-cabin',
    title: 'Historic Signal Cabin',
    category: 'Signalling & Control',
    url: '/images/railways/signal-cabin.jpg',
    fallbackUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Old_Signal_Cabin_near_Mahalaxmi_Railway_Station.jpg?width=1280',
    sourcePage:
      'https://commons.wikimedia.org/wiki/File:Old_Signal_Cabin_near_Mahalaxmi_Railway_Station.jpg',
    license: 'CC0',
    caption: 'Historic Indian Railways signal & traffic control cabin near Mahalaxmi',
  },
} satisfies Record<string, RailwayPhoto>;

export const ALL_RAILWAY_PHOTOS: RailwayPhoto[] = Object.values(RAILWAY_PHOTOS);

/**
 * Returns a verified category thumbnail ONLY when the train family matches
 * an authentic photo; otherwise returns a clearly labelled station reference.
 */
export function getVerifiedTrainThumbnail(trainName: string): {
  photo: RailwayPhoto;
  label: string;
  isExactFamily: boolean;
} {
  const lower = trainName.toLowerCase();
  if (lower.includes('vande bharat')) {
    return {
      photo: RAILWAY_PHOTOS.vandeBharatArrival,
      label: 'Vande Bharat',
      isExactFamily: true,
    };
  }
  if (lower.includes('rajdhani')) {
    return {
      photo: RAILWAY_PHOTOS.rajdhaniWap7,
      label: 'Rajdhani Express',
      isExactFamily: true,
    };
  }
  if (lower.includes('shatabdi')) {
    return {
      photo: RAILWAY_PHOTOS.shatabdiExpress,
      label: 'Shatabdi Express',
      isExactFamily: true,
    };
  }
  return {
    photo: RAILWAY_PHOTOS.howrahPlatform,
    label: 'Station ref.',
    isExactFamily: false,
  };
}
