const CALLBACK = '__tracklinkGoogleMapsReady';

let loader = null;
let markerLoader = null;
let geocoderLoader = null;

const hasImportLibrary = () =>
  typeof window.google?.maps?.importLibrary === 'function';

export const loadGoogleMaps = () => {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('No window'));
  }

  if (loader) return loader;

  if (hasImportLibrary()) {
    loader = window.google.maps.importLibrary('maps').catch((error) => {
      loader = null;
      throw error;
    });
    return loader;
  }

  const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

  if (!key) {
    return Promise.reject(
      new Error('Missing VITE_GOOGLE_MAPS_API_KEY in your .env file.'),
    );
  }

  loader = new Promise((resolve, reject) => {
    window.gm_authFailure = () => {
      window.dispatchEvent(new CustomEvent('tracklink:gmaps-auth-failure'));
    };

    window[CALLBACK] = async () => {
      try {
        const maps = window.google?.maps;

        if (!maps || typeof maps.importLibrary !== 'function') {
          throw new Error('Google Maps loaded without its importLibrary function.');
        }

        const library = await maps.importLibrary('maps');

        if (typeof library?.Map !== 'function') {
          throw new Error('Google Maps did not provide the Map constructor.');
        }

        resolve(library);
      } catch (error) {
        loader = null;
        reject(error);
      } finally {
        delete window[CALLBACK];
      }
    };

    const script = document.createElement('script');
    script.src =
      'https://maps.googleapis.com/maps/api/js' +
      `?key=${encodeURIComponent(key)}&v=weekly&loading=async&callback=${CALLBACK}`;
    script.async = true;

    script.onerror = () => {
      loader = null;
      delete window[CALLBACK];
      script.remove();
      reject(new Error('Could not reach Google Maps. Check your internet connection.'));
    };

    document.head.appendChild(script);
  });

  return loader;
};

export const loadMarkerLibrary = async () => {
  await loadGoogleMaps();

  if (!markerLoader) {
    markerLoader = window.google.maps.importLibrary('marker').catch((error) => {
      markerLoader = null;
      throw error;
    });
  }

  return markerLoader;
};

export const loadGeocodingLibrary = async () => {
  await loadGoogleMaps();

  if (!geocoderLoader) {
    geocoderLoader = window.google.maps.importLibrary('geocoding').catch((error) => {
      geocoderLoader = null;
      throw error;
    });
  }

  return geocoderLoader;
};

const addHint = (rel, href, crossOrigin = false) => {
  if (typeof document === 'undefined') return;
  if (document.head.querySelector(`link[rel="${rel}"][href="${href}"]`)) return;
  const link = document.createElement('link');
  link.rel = rel;
  link.href = href;
  if (crossOrigin) link.crossOrigin = 'anonymous';
  document.head.appendChild(link);
};

export const preloadGoogleMaps = () => {
  if (typeof window === 'undefined') return;

  addHint('preconnect', 'https://maps.googleapis.com');
  addHint('preconnect', 'https://maps.gstatic.com', true);
  addHint('preconnect', 'https://khms0.google.com');
  addHint('preconnect', 'https://mt0.google.com');

  loadGoogleMaps().catch(() => {});
};

if (typeof window !== 'undefined' && import.meta.env?.VITE_GOOGLE_MAPS_API_KEY) {
  preloadGoogleMaps();
}