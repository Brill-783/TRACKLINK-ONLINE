import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { GlobalStyles } from '@mui/material';
import App from './App';
import AppThemeProvider from './AppThemeProvider';
import { LanguageProvider } from './languages';
import ErrorBoundary from './ErrorBoundary';
import DocumentTitleSync from './DocumentTitleSync';
import store from './store';
import './styles/styles.css';

const fullHeight = {
  'html, body, #root': {
    margin: 0,
    padding: 0,
    width: '100%',
    height: '100%',
  },
};

const rootElement = document.getElementById('root');

if (rootElement) {
  if (!rootElement.__tlRoot) {
    rootElement.__tlRoot = ReactDOM.createRoot(rootElement);
  }
  rootElement.__tlRoot.render(
    <React.StrictMode>
      <ErrorBoundary>
        <Provider store={store}>
          <AppThemeProvider>
            <LanguageProvider>
              <GlobalStyles styles={fullHeight} />
              <BrowserRouter>
                <DocumentTitleSync />
                <App />
              </BrowserRouter>
            </LanguageProvider>
          </AppThemeProvider>
        </Provider>
      </ErrorBoundary>
    </React.StrictMode>,
  );
}
