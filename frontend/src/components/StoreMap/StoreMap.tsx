import { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import { Icon } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useLocale } from '../../contexts/LocaleContext';
import styles from './StoreMap.module.css';

// Fix for default marker icons in Leaflet
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete (Icon.Default.prototype as any)._getIconUrl;
Icon.Default.mergeOptions({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
});

export interface StoreMapProps {
  latitude: number;
  longitude: number;
  zoom?: number;
  storeName: string;
  address: string;
}

type MapMode = 'map' | 'satellite';

export function StoreMap({ latitude, longitude, zoom = 16, storeName, address }: StoreMapProps) {
  const [mapMode, setMapMode] = useState<MapMode>('map');
  const [isClient, setIsClient] = useState(false);
  const { t } = useLocale();

  // Only render map on client side
  useEffect(() => {
    setIsClient(true);
  }, []);

  if (!isClient) {
    return (
      <div className={styles.mapPlaceholder}>
        <div className={styles.loader}>{t('contacts.map.loading')}</div>
      </div>
    );
  }

  const getTileLayer = () => {
    if (mapMode === 'satellite') {
      // Esri World Imagery (satellite view)
      return {
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community',
      };
    }

    // OpenStreetMap (default map view)
    return {
      url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    };
  };

  const tileLayer = getTileLayer();

  return (
    <div className={styles.mapWrapper}>
      <div className={styles.mapControls}>
        <button
          className={`${styles.modeButton} ${mapMode === 'map' ? styles.active : ''}`}
          onClick={() => setMapMode('map')}
          type="button"
        >
          {t('contacts.map.mode.map')}
        </button>
        <button
          className={`${styles.modeButton} ${mapMode === 'satellite' ? styles.active : ''}`}
          onClick={() => setMapMode('satellite')}
          type="button"
        >
          {t('contacts.map.mode.satellite')}
        </button>
      </div>

      <MapContainer
        center={[latitude, longitude]}
        zoom={zoom}
        className={styles.mapContainer}
        scrollWheelZoom={true}
        key={mapMode} // Force re-render when mode changes
      >
        <TileLayer
          url={tileLayer.url}
          attribution={tileLayer.attribution}
        />
        <Marker position={[latitude, longitude]}>
          <Popup>
            <div className={styles.popup}>
              <strong>{storeName}</strong>
              <p>{address}</p>
            </div>
          </Popup>
        </Marker>
      </MapContainer>
    </div>
  );
}
