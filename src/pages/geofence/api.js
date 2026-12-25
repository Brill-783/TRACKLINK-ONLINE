const MESSAGES = {
  400: 'The details could not be accepted. Please check them and try again.',
  401: 'Your session has ended. Please sign in again.',
  403: 'You do not have permission to do this.',
  404: 'This item no longer exists. Please refresh the page.',
};
const FALLBACK = 'The service is temporarily unavailable. Please try again shortly.';

const fetchOrThrow = async (url, options = {}) => {
  let response;
  try {
    response = await fetch(url, { credentials: 'include', ...options });
  } catch {
    throw new Error('Unable to connect. Please check your internet connection.');
  }
  if (!response.ok) throw new Error(MESSAGES[response.status] || FALLBACK);
  return response;
};

export default fetchOrThrow;
