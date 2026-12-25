import React, { useMemo, useState } from 'react';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material';
import LanguageRoundedIcon from '@mui/icons-material/LanguageRounded';
import { useLocalization } from './LanguageProvider';
import { BRAND, FONT_FAMILY } from '../brand';
import AlertToast from '../pages/alerts/AlertToast';
import { PageShell, Toolbar, PageBody, DataTable, EDIT_COLOR } from '../layout/PageKit';

const PRIMARY = BRAND.primary || '#20AAB2';
const PRIMARY_DARK = BRAND.primaryDark || '#178E97';


const LanguagesPage = () => {
  const { languages, language, setLanguage, t } = useLocalization();

  const [search, setSearch] = useState('');
  const [pendingLang, setPendingLang] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return Object.entries(languages || {})
      .map(([code, meta]) => ({
        code,
        name: meta?.name || code,
        country: meta?.country || '',
        active: code === language,
      }))
      .filter((item) => {
        if (!query) return true;
        return (
          item.name.toLowerCase().includes(query) ||
          item.code.toLowerCase().includes(query) ||
          item.country.toLowerCase().includes(query)
        );
      })
      .sort((a, b) => {
        if (a.active !== b.active) return a.active ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
  }, [languages, language, search]);


  const handleConfirmChange = async () => {
    if (!pendingLang || saving) return;
    setSaving(true);
    const target = pendingLang;
    try {
      const result = await setLanguage(target.code);
      setPendingLang(null);
      const saved = Boolean(result?.saved);
      setToast({
        key: Date.now(),
        name: target.name,
        message: saved
          ? t('tlLangSaved', 'Language updated to {name}.', { name: target.name })
          : t('tlLangLocalOnly', 'Language changed for this session, but it could not be saved to your account.'),
        notificationColor: saved ? '#16A34A' : '#D97706',
        popupSeconds: saved ? 5 : 10,
        sound: '',
      });
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { label: t('tlLangColName', 'Language Name'), render: (row) => row.name },
    { label: t('tlLangColLocale', 'Locale Code'), hideOnSmall: true, render: (row) => row.code },
    { label: t('tlLangColCountry', 'Country Code'), hideOnSmall: true, render: (row) => row.country || '-' },
    { label: t('tlLangColStatus', 'Status'), render: (row) => (row.active ? <Box component="span" sx={{ color: EDIT_COLOR, fontWeight: 600 }}>{t('tlLangStatusActive', 'Active')}</Box> : t('tlLangStatusAvailable', 'Available')) },
  ];

  return (
    <PageShell icon={LanguageRoundedIcon} title={t('tlLangTitle', 'System Language Settings')}>
      <Toolbar search={search} onSearch={setSearch} placeholder={t('tlLangSearch', 'Search language by name or code...')} />
      <PageBody>
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(row) => row.code}
          actions={(row) => (row.active ? [] : [[t('tlLangSelect', 'Select Language'), PRIMARY_DARK, setPendingLang]])}
          empty="-"
        />
      </PageBody>
      <Dialog open={Boolean(pendingLang)} onClose={() => !saving && setPendingLang(null)}>
        <DialogTitle sx={{ fontWeight: 700, fontFamily: FONT_FAMILY }}>
          {t('tlLangChangeTitle', 'Change Language?')}
        </DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ fontFamily: FONT_FAMILY }}>
            {pendingLang
              ? t('tlLangChangeConfirm', 'Change account language to {name} ({code})?', {
                  name: pendingLang.name,
                  code: pendingLang.code,
                })
              : ''}
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button
            onClick={() => setPendingLang(null)}
            disabled={saving}
            sx={{ textTransform: 'none', fontFamily: FONT_FAMILY }}
          >
            {t('tlCancel', 'Cancel')}
          </Button>
          <Button
            variant="contained"
            onClick={handleConfirmChange}
            disabled={saving}
            sx={{
              textTransform: 'none',
              bgcolor: PRIMARY,
              fontFamily: FONT_FAMILY,
              '&:hover': { bgcolor: PRIMARY_DARK },
            }}
          >
            {saving ? t('tlSaving', 'Saving...') : t('tlSave', 'Save')}
          </Button>
        </DialogActions>
      </Dialog>

      {toast && <AlertToast key={toast.key} alert={toast} onClose={() => setToast(null)} />}
    </PageShell>
  );
};

export default LanguagesPage;