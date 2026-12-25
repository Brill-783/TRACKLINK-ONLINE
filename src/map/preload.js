/* Image preloading shared by PreloadController, LoginLayout and AppLoader.
   Every result is cached, so an image is only ever requested once. */

export const WALLPAPERS = [
  '/wallpaper.jpg',
  '/wallpaper.png',
  '/background.jpg',
  '/wallpaper.jpeg',
  '/wallpaper.webp',
];

export const LOGOS = ['/logo.png', '/logo.svg'];

const imageCache = new Map();

/* Loads one image. Resolves { src, width, height } or null when it does not exist. */
export const preloadImage = (src) => {
  if (!imageCache.has(src)) {
    imageCache.set(
      src,
      new Promise((resolve) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () =>
          resolve({
            src,
            width: img.naturalWidth,
            height: img.naturalHeight,
          });
        img.onerror = () => resolve(null);
        img.src = src;
      }),
    );
  }
  return imageCache.get(src);
};

let wallpaperPromise = null;

/* Loads every wallpaper candidate and resolves with the sharpest (largest) one, or null. */
export const getBestWallpaper = () => {
  if (!wallpaperPromise) {
    wallpaperPromise = Promise.all(WALLPAPERS.map(preloadImage)).then(
      (results) => {
        const found = results
          .filter(Boolean)
          .sort((a, b) => b.width * b.height - a.width * a.height);
        return found.length ? found[0].src : null;
      },
    );
  }
  return wallpaperPromise;
};

/* Warms the browser cache for everything the login and loader screens need. */
export const preloadAll = () =>
  Promise.all([getBestWallpaper(), ...LOGOS.map(preloadImage)]);
