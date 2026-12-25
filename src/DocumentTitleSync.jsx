import { useEffect } from 'react';
import { useSelector } from 'react-redux';

const DocumentTitleSync = () => {
  const serverTitle = useSelector(
    (state) =>
      state.session?.server?.attributes?.title ||
      state.session?.server?.name ||
      state.server?.attributes?.title ||
      state.server?.name ||
      'TrackLink',
  );

  useEffect(() => {
    const nextTitle = String(serverTitle || 'TrackLink').trim() || 'TrackLink';
    if (document.title !== nextTitle) {
      document.title = nextTitle;
    }
  }, [serverTitle]);

  return null;
};

export default DocumentTitleSync;
