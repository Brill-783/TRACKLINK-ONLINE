import { createContext, use, useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector, useStore } from 'react-redux';
import { sessionActions } from '../store';
import tracklinkStrings from './tracklinkStrings';

const DEFAULT_LANGUAGE = 'en';
const GUEST_STORAGE_KEY = 'tl_lang_guest';
const userStorageKey = (userId) => `tl_lang_user_${userId}`;
const RTL_LANGUAGES = /^(ar|he|fa)$/;

const languages = {
  af: { country: 'ZA', name: 'Afrikaans' },
  ar: { country: 'AE', name: 'العربية' },
  az: { country: 'AZ', name: 'Azərbaycanca' },
  bg: { country: 'BG', name: 'Български' },
  bn: { country: 'IN', name: 'বাংলা' },
  ca: { country: 'ES', name: 'Català' },
  cs: { country: 'CZ', name: 'Čeština' },
  de: { country: 'DE', name: 'Deutsch' },
  da: { country: 'DK', name: 'Dansk' },
  el: { country: 'GR', name: 'Ελληνικά' },
  en: { country: 'GB', name: 'English' },
  es: { country: 'ES', name: 'Español' },
  fa: { country: 'IR', name: 'فارسی' },
  fi: { country: 'FI', name: 'Suomi' },
  fr: { country: 'FR', name: 'Français' },
  gl: { country: 'ES', name: 'Galego' },
  he: { country: 'IL', name: 'עברית' },
  hi: { country: 'IN', name: 'हिन्दी' },
  hr: { country: 'HR', name: 'Hrvatski' },
  hu: { country: 'HU', name: 'Magyar' },
  id: { country: 'ID', name: 'Bahasa Indonesia' },
  it: { country: 'IT', name: 'Italiano' },
  ja: { country: 'JP', name: '日本語' },
  ka: { country: 'GE', name: 'ქართული' },
  kk: { country: 'KZ', name: 'Қазақша' },
  ko: { country: 'KR', name: '한국어' },
  km: { country: 'KH', name: 'ភាសាខ្មែរ' },
  lo: { country: 'LA', name: 'ລາວ' },
  lt: { country: 'LT', name: 'Lietuvių' },
  lv: { country: 'LV', name: 'Latviešu' },
  mk: { country: 'MK', name: 'Македонски' },
  ml: { country: 'IN', name: 'മലയാളം' },
  mn: { country: 'MN', name: 'Монгол хэл' },
  ms: { country: 'MY', name: 'بهاس ملايو' },
  nb: { country: 'NO', name: 'Norsk bokmål' },
  ne: { country: 'NP', name: 'नेपाली' },
  nl: { country: 'NL', name: 'Nederlands' },
  nn: { country: 'NO', name: 'Norsk nynorsk' },
  pl: { country: 'PL', name: 'Polski' },
  pt: { country: 'PT', name: 'Português' },
  pt_BR: { country: 'BR', name: 'Português (Brasil)' },
  ro: { country: 'RO', name: 'Română' },
  ru: { country: 'RU', name: 'Русский' },
  si: { country: 'LK', name: 'සිංහල' },
  sk: { country: 'SK', name: 'Slovenčina' },
  sl: { country: 'SI', name: 'Slovenščina' },
  sq: { country: 'AL', name: 'Shqip' },
  sr: { country: 'RS', name: 'Srpski' },
  sv: { country: 'SE', name: 'Svenska' },
  ta: { country: 'IN', name: 'தமிழ்' },
  th: { country: 'TH', name: 'ไทย' },
  tr: { country: 'TR', name: 'Türkçe' },
  uk: { country: 'UA', name: 'Українська' },
  uz: { country: 'UZ', name: 'Oʻzbekcha' },
  vi: { country: 'VN', name: 'Tiếng Việt' },
  zh: { country: 'CN', name: '中文' },
  zh_TW: { country: 'TW', name: '中文 (台灣)' },
};

const isSupportedLanguage = (code) => Boolean(code) && code in languages;

const normalizeLangCode = (code) => {
  if (!code || typeof code !== 'string') return null;
  const normalized = code.trim().replace('-', '_');
  if (isSupportedLanguage(normalized)) return normalized;
  const base = normalized.split('_')[0].toLowerCase();
  if (isSupportedLanguage(base)) return base;
  return null;
};

const readStored = (key) => {
  try {
    const raw = localStorage.getItem(key);
    return normalizeLangCode(raw);
  } catch {
    return null;
  }
};

const writeStored = (key, value) => {
  try {
    if (value) {
      localStorage.setItem(key, value);
    } else {
      localStorage.removeItem(key);
    }
  } catch {}
};

const extraStrings = tracklinkStrings;

const getExtra = (lang) =>
  extraStrings[lang] || extraStrings[lang.split('_')[0]] || extraStrings.en || {};

const buildDictionary = (lang) => ({
  ...(extraStrings.en || {}),
  ...getExtra(lang),
});

const interpolate = (text, params) =>
  params && typeof params === 'object'
    ? text.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match))
    : text;

const LocalizationContext = createContext({
  languages,
  language: DEFAULT_LANGUAGE,
  setLocalLanguage: () => {},
  setLanguage: async () => ({ saved: false, local: false }),
  t: (key, fallback) => (typeof fallback === 'string' ? fallback : key),
  direction: 'ltr',
});

export const LanguageProvider = ({ children }) => {
  const dispatch = useDispatch();
  const store = useStore();

  const currentUser = useSelector((state) => state.session?.user ?? null);
  const userId = currentUser?.id ?? null;
  const serverUserLang = normalizeLangCode(currentUser?.attributes?.language);

  const [guestLanguage, setGuestLanguage] = useState(
    () => readStored(GUEST_STORAGE_KEY) || DEFAULT_LANGUAGE,
  );
  const [userOverrides, setUserOverrides] = useState({});

  const activeLanguage = useMemo(() => {
    if (userId == null) {
      return guestLanguage || DEFAULT_LANGUAGE;
    }
    if (serverUserLang) {
      return serverUserLang;
    }
    const inMemoryOverride = normalizeLangCode(userOverrides[userId]);
    if (inMemoryOverride) {
      return inMemoryOverride;
    }
    const storedForUser = readStored(userStorageKey(userId));
    if (storedForUser) {
      return storedForUser;
    }
    return DEFAULT_LANGUAGE;
  }, [userId, serverUserLang, userOverrides, guestLanguage]);

  useEffect(() => {
    if (userId != null && serverUserLang) {
      writeStored(userStorageKey(userId), serverUserLang);
    }
  }, [userId, serverUserLang]);

  const setLocalLanguage = useCallback(
    (next) => {
      const normalized = normalizeLangCode(next);
      if (!normalized) return;

      if (userId == null) {
        setGuestLanguage(normalized);
        writeStored(GUEST_STORAGE_KEY, normalized);
      } else {
        setUserOverrides((prev) => ({ ...prev, [userId]: normalized }));
        writeStored(userStorageKey(userId), normalized);
      }
    },
    [userId],
  );

  const setLanguage = useCallback(
    async (next) => {
      const normalized = normalizeLangCode(next);
      if (!normalized) return { saved: false, local: false };

      setLocalLanguage(normalized);

      if (userId == null) {
        return { saved: false, local: true };
      }

      try {
        const latestUser = store.getState().session?.user;
        if (!latestUser || latestUser.id !== userId) {
          return { saved: false, local: true };
        }

        const updatedPayload = {
          ...latestUser,
          attributes: {
            ...(latestUser.attributes || {}),
            language: normalized,
          },
        };

        const response = await fetch(`/api/users/${userId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(updatedPayload),
        });

        if (!response.ok) {
          throw new Error(await response.text());
        }

        const savedUser = await response.json();
        if (store.getState().session?.user?.id === userId) {
          dispatch(sessionActions.updateUser(savedUser));
        }

        return { saved: true, local: true };
      } catch {
        return { saved: false, local: true };
      }
    },
    [userId, dispatch, store, setLocalLanguage],
  );

  const dictionary = useMemo(() => buildDictionary(activeLanguage), [activeLanguage]);
  const direction = RTL_LANGUAGES.test(activeLanguage) ? 'rtl' : 'ltr';

  const t = useCallback(
    (key, fallbackOrParams, maybeParams) => {
      const hasFallback = typeof fallbackOrParams === 'string';
      const params = hasFallback ? maybeParams : fallbackOrParams;
      const text =
        dictionary[key] ??
        extraStrings[activeLanguage]?.[key] ??
        extraStrings[activeLanguage.split('_')[0]]?.[key] ??
        extraStrings.en?.[key];

      if (text === undefined) {
        return hasFallback ? interpolate(fallbackOrParams, params) : key;
      }
      return interpolate(text, params);
    },
    [dictionary, activeLanguage],
  );

  useEffect(() => {
    document.documentElement.lang = activeLanguage.replace('_', '-');
    document.dir = direction;
  }, [activeLanguage, direction]);

  const value = useMemo(
    () => ({
      languages: {
        ...languages,
        [activeLanguage]: {
          ...(languages[activeLanguage] || { code: activeLanguage }),
          data: dictionary,
        },
      },
      language: activeLanguage,
      setLocalLanguage,
      setLanguage,
      t,
      direction,
    }),
    [activeLanguage, dictionary, setLocalLanguage, setLanguage, t, direction],
  );

  return <LocalizationContext value={value}>{children}</LocalizationContext>;
};

export const LocalizationProvider = LanguageProvider;
export const useLocalization = () => use(LocalizationContext);
export const useTranslation = () => use(LocalizationContext).t;
export const useTranslationKeys = (predicate) => {
  const context = use(LocalizationContext);
  const { data } = context.languages[context.language] || {};
  return data ? Object.keys(data).filter(predicate) : [];
};

const DEFAULT_LOGO = '/logo.png';

const cleanLogo = (value) => {
  const raw = typeof value === 'string' ? value.trim() : '';
  return raw && !raw.startsWith('/api/server/file') ? raw : '';
};

export const withBrandingVersion = (url, version) => {
  if (!url || !version || url.startsWith('data:') || url.startsWith('blob:')) return url;
  const clean = url.replace(/([?&])v=\d+(&|$)/, '$1').replace(/[?&]$/, '');
  return `${clean}${clean.includes('?') ? '&' : '?'}v=${version}`;
};

const useBrandingAttributes = () => {
  const server = useSelector((state) => state.session?.server) || {};
  return server?.attributes || {};
};

export const useHeaderLogo = () => {
  const attributes = useBrandingAttributes();
  const logo =
    cleanLogo(attributes.frontpageLogo) ||
    cleanLogo(attributes.headerLogo) ||
    cleanLogo(attributes.logo) ||
    DEFAULT_LOGO;
  return withBrandingVersion(logo, attributes.brandingUpdatedAt);
};

export const useLoginLogo = () => {
  const attributes = useBrandingAttributes();
  const logo =
    cleanLogo(attributes.loginLogo) ||
    cleanLogo(attributes.frontpageLogo) ||
    cleanLogo(attributes.headerLogo) ||
    cleanLogo(attributes.logo) ||
    DEFAULT_LOGO;
  return withBrandingVersion(logo, attributes.brandingUpdatedAt);
};