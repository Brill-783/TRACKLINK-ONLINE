import React from 'react';
import {
  TrackLinkSpinnerScreen,
  RouteSkeleton,
} from '../brand';

/**
 * Shared loading screen.
 *   <AppLoader />                    spinner only (session check + first data)
 *   <AppLoader variant="content" />  skeleton of the page that is opening, inside the content
 *                                    area (used while a page chunk is still downloading)
 */
const AppLoader = ({ variant = 'shell' }) => {
  if (variant === 'content') {
    const path = typeof window === 'undefined' ? '' : window.location.pathname;
    return <RouteSkeleton path={path} />;
  }

  return <TrackLinkSpinnerScreen />;
};

export default AppLoader;
