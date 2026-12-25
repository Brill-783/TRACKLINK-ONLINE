import React, { useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import {
  Typography,
  Container,
  Box,
  Button,
  FormControl,
  Select,
  MenuItem,
  OutlinedInput,
  CircularProgress,
  Paper,
  Chip
} from '@mui/material';
import LinkOutlinedIcon from '@mui/icons-material/LinkOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import Swal from 'sweetalert2';

import { useTranslation } from '../../common/components/LocalizationProvider';
import SettingsMenu from '../../common/components/SettingsMenu';
import { formatNotificationTitle } from '../../common/util/formatter';
import PageLayout from '../../common/components/PageLayout';
import useFeatures from '../../common/util/useFeatures';
import useSettingsStyles from '../../common/theme/useSettingsStyles';
import fetchOrThrow from '../../common/util/fetchOrThrow';
import { BRAND } from '../../common/theme/brand';
import ObjectFormDialog, { scrollableSx } from '../../common/components/ObjectFormDialog';

const FONT_FAMILY = 'var(--tl-font-sans, Inter, sans-serif)';
const fontStyle = { fontFamily: `${FONT_FAMILY} !important` };

const TEXT = 'var(--tl-text-primary, #30313D)';
const TEXT_SECONDARY = 'var(--tl-text-secondary, #6B7485)';
const BORDER = 'var(--tl-border, #DDE3E8)';
const SURFACE = 'var(--tl-surface, #ffffff)';
const SURFACE_SOFT = 'var(--tl-surface-soft, #F8FAFD)';

// Ultra-fast SweetAlert2 helper without delayed animations
const showFastAlert = (options) =>
  Swal.fire({
    target: document.body,
    showClass: { popup: 'swal2-noanimation', backdrop: 'swal2-noanimation' },
    hideClass: { popup: '', backdrop: '' },
    customClass: { container: 'swal-top-layer' },
    didOpen: () => {
      const container = Swal.getContainer();
      if (container) {
        container.style.zIndex = '999999';
        container.style.fontFamily = FONT_FAMILY;
      }
    },
    ...options
  });

const GroupConnectionsPage = () => {
  const { classes } = useSettingsStyles();
  const t = useTranslation();
  const { id } = useParams();
  const features = useFeatures();

  const PRIMARY = BRAND.primary;
  const PRIMARY_DARK = BRAND.primaryDark;

  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const [geofences, setGeofences] = useState([]);
  const [selectedGeofences, setSelectedGeofences] = useState([]);

  const [notifications, setNotifications] = useState([]);
  const [selectedNotifications, setSelectedNotifications] = useState([]);

  const [drivers, setDrivers] = useState([]);
  const [selectedDrivers, setSelectedDrivers] = useState([]);

  const [attributes, setAttributes] = useState([]);
  const [selectedAttributes, setSelectedAttributes] = useState([]);

  const [commands, setCommands] = useState([]);
  const [selectedCommands, setSelectedCommands] = useState([]);

  const [maintenances, setMaintenances] = useState([]);
  const [selectedMaintenances, setSelectedMaintenances] = useState([]);

  const loadData = useCallback(async (isMountedRef) => {
    try {
      setLoading(true);

      const fetchPromises = [
        fetchOrThrow('/api/geofences'),
        fetchOrThrow(`/api/geofences?groupId=${id}`),
        fetchOrThrow('/api/notifications'),
        fetchOrThrow(`/api/notifications?groupId=${id}`),
      ];

      if (!features.disableDrivers) {
        fetchPromises.push(fetchOrThrow('/api/drivers'));
        fetchPromises.push(fetchOrThrow(`/api/drivers?groupId=${id}`));
      }
      if (!features.disableComputedAttributes) {
        fetchPromises.push(fetchOrThrow('/api/attributes/computed'));
        fetchPromises.push(fetchOrThrow(`/api/attributes/computed?groupId=${id}`));
      }
      if (!features.disableSavedCommands) {
        fetchPromises.push(fetchOrThrow('/api/commands'));
        fetchPromises.push(fetchOrThrow(`/api/commands?groupId=${id}`));
      }
      if (!features.disableMaintenance) {
        fetchPromises.push(fetchOrThrow('/api/maintenance'));
        fetchPromises.push(fetchOrThrow(`/api/maintenance?groupId=${id}`));
      }

      const responses = await Promise.all(fetchPromises);
      const jsonResults = await Promise.all(responses.map((res) => res.json()));

      if (isMountedRef && !isMountedRef.current) return;

      let index = 0;

      const allGeofences = jsonResults[index++];
      const linkedGeofences = jsonResults[index++];
      setGeofences(allGeofences);
      setSelectedGeofences(linkedGeofences.map((item) => item.id));

      const allNotifications = jsonResults[index++];
      const linkedNotifications = jsonResults[index++];
      setNotifications(allNotifications);
      setSelectedNotifications(linkedNotifications.map((item) => item.id));

      if (!features.disableDrivers) {
        const allDrivers = jsonResults[index++];
        const linkedDrivers = jsonResults[index++];
        setDrivers(allDrivers);
        setSelectedDrivers(linkedDrivers.map((item) => item.id));
      }

      if (!features.disableComputedAttributes) {
        const allAttributes = jsonResults[index++];
        const linkedAttributes = jsonResults[index++];
        setAttributes(allAttributes);
        setSelectedAttributes(linkedAttributes.map((item) => item.id));
      }

      if (!features.disableSavedCommands) {
        const allCommands = jsonResults[index++];
        const linkedCommands = jsonResults[index++];
        setCommands(allCommands);
        setSelectedCommands(linkedCommands.map((item) => item.id));
      }

      if (!features.disableMaintenance) {
        const allMaintenances = jsonResults[index++];
        const linkedMaintenances = jsonResults[index++];
        setMaintenances(allMaintenances);
        setSelectedMaintenances(linkedMaintenances.map((item) => item.id));
      }
    } catch (err) {
      console.error('Failed to load group connections:', err);
    } finally {
      if (!isMountedRef || isMountedRef.current) setLoading(false);
    }
  }, [id, features]);

  useEffect(() => {
    const isMountedRef = { current: true };
    loadData(isMountedRef);

    return () => {
      isMountedRef.current = false;
    };
  }, [loadData]);

  const updatePermissions = async (endpoint, paramKey, currentSelected) => {
    const payload = currentSelected.map((linkedId) => ({
      groupId: Number(id),
      [paramKey]: linkedId,
    }));

    await fetchOrThrow(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  };

  const handleSaveAll = async (e) => {
    if (e) e.preventDefault();
    if (submitting) return;
    setSubmitting(true);

    try {
      await Promise.all([
        updatePermissions('/api/permissions', 'geofenceId', selectedGeofences),
        updatePermissions('/api/permissions', 'notificationId', selectedNotifications),
        !features.disableDrivers && updatePermissions('/api/permissions', 'driverId', selectedDrivers),
        !features.disableComputedAttributes && updatePermissions('/api/permissions', 'attributeId', selectedAttributes),
        !features.disableSavedCommands && updatePermissions('/api/permissions', 'commandId', selectedCommands),
        !features.disableMaintenance && updatePermissions('/api/permissions', 'maintenanceId', selectedMaintenances),
      ].filter(Boolean));

      setDialogOpen(false);
      showFastAlert({
        icon: 'success',
        title: t('tlSuccess', 'Saved'),
        text: t('tlConnectionsSaved', 'Group connections updated successfully.'),
        timer: 1200,
        showConfirmButton: false
      });
    } catch {
      showFastAlert({
        icon: 'error',
        title: t('tlSaveFailedTitle', 'Save Failed'),
        text: 'Failed to update group connections. Please try again.',
        confirmButtonColor: PRIMARY
      });
    } finally {
      setSubmitting(false);
    }
  };

  const selectSx = {
    borderRadius: '8px',
    backgroundColor: SURFACE,
    fontSize: '12px',
    fontWeight: 550,
    color: TEXT,
    ...fontStyle,
    '& .MuiSelect-select': { padding: '8px 12px', fontSize: '12px', ...fontStyle },
    '& .MuiOutlinedInput-notchedOutline': { borderColor: BORDER },
    '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: PRIMARY },
    '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: PRIMARY }
  };

  const summaryItems = [
    { label: t('sharedGeofences'), count: selectedGeofences.length },
    { label: t('sharedNotifications'), count: selectedNotifications.length },
    ...(!features.disableDrivers ? [{ label: t('sharedDrivers'), count: selectedDrivers.length }] : []),
    ...(!features.disableComputedAttributes ? [{ label: t('sharedComputedAttributes'), count: selectedAttributes.length }] : []),
    ...(!features.disableSavedCommands ? [{ label: t('sharedSavedCommands'), count: selectedCommands.length }] : []),
    ...(!features.disableMaintenance ? [{ label: t('sharedMaintenance'), count: selectedMaintenances.length }] : []),
  ];

  return (
    <PageLayout
      menu={<SettingsMenu />}
      breadcrumbs={['settingsTitle', 'groupDialog', 'sharedConnections']}
    >
      <Container maxWidth="sm" className={classes.container} sx={{ py: 2 }}>
        <Paper
          elevation={0}
          sx={{
            p: 2.5,
            borderRadius: '10px',
            border: `1px solid ${BORDER}`,
            backgroundColor: SURFACE,
            ...fontStyle
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <LinkOutlinedIcon sx={{ color: PRIMARY, fontSize: '19px' }} />
              <Typography sx={{ fontWeight: 700, fontSize: '14px', color: TEXT, ...fontStyle }}>
                {t('sharedConnections')}
              </Typography>
            </Box>

            <Button
              variant="contained"
              disableElevation
              startIcon={<EditOutlinedIcon sx={{ fontSize: '15px !important' }} />}
              onClick={() => {
                setActiveTab(0);
                setDialogOpen(true);
              }}
              sx={{
                height: '32px',
                borderRadius: '8px',
                backgroundColor: PRIMARY,
                color: '#ffffff',
                textTransform: 'none',
                fontSize: '12px',
                fontWeight: 600,
                ...fontStyle,
                '&:hover': { backgroundColor: PRIMARY_DARK }
              }}
            >
              {t('tlConfigure', 'Configure Connections')}
            </Button>
          </Box>

          {loading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', my: 3 }}>
              <CircularProgress size={24} sx={{ color: PRIMARY }} />
            </Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {summaryItems.map((entry) => (
                <Box
                  key={entry.label}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    px: 1.5,
                    py: 1,
                    borderRadius: '8px',
                    backgroundColor: SURFACE_SOFT,
                    border: `1px solid ${BORDER}`
                  }}
                >
                  <Typography sx={{ fontSize: '12px', fontWeight: 600, color: TEXT, ...fontStyle }}>
                    {entry.label}
                  </Typography>
                  <Chip
                    label={`${entry.count} linked`}
                    size="small"
                    sx={{
                      height: '20px',
                      fontSize: '10.5px',
                      fontWeight: 650,
                      backgroundColor: entry.count > 0 ? `${PRIMARY}15` : SURFACE,
                      color: entry.count > 0 ? PRIMARY : TEXT_SECONDARY,
                      border: `1px solid ${entry.count > 0 ? `${PRIMARY}40` : BORDER}`,
                      borderRadius: '5px',
                      ...fontStyle
                    }}
                  />
                </Box>
              ))}
            </Box>
          )}
        </Paper>
      </Container>

      <ObjectFormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSubmit={handleSaveAll}
        title={t('sharedConnections')}
        icon={<LinkOutlinedIcon sx={{ color: PRIMARY, fontSize: '18px', flexShrink: 0 }} />}
        tabs={[
          { icon: <LinkOutlinedIcon />, label: 'Alerts & Zones' },
          { icon: <LinkOutlinedIcon />, label: 'Resources' },
        ]}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        submitting={submitting}
        submitLabel={t('sharedSave') || 'Save'}
        cancelLabel={t('tlCancel', 'Cancel')}
        primaryColor={PRIMARY}
        primaryDarkColor={PRIMARY_DARK}
      >
        {activeTab === 0 && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.4, ...scrollableSx }}>
            <Box>
              <Typography sx={{ fontWeight: 700, fontSize: '12px', color: TEXT, mb: 0.5, ...fontStyle }}>
                {t('sharedGeofences')}
              </Typography>
              <FormControl fullWidth size="small">
                <Select
                  multiple
                  value={selectedGeofences}
                  IconComponent={KeyboardArrowDownIcon}
                  onChange={(e) => setSelectedGeofences(e.target.value)}
                  input={<OutlinedInput />}
                  sx={selectSx}
                >
                  {geofences.map((item) => (
                    <MenuItem key={item.id} value={item.id} sx={{ fontSize: '12px', ...fontStyle }}>
                      {item.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Box>

            <Box>
              <Typography sx={{ fontWeight: 700, fontSize: '12px', color: TEXT, mb: 0.5, ...fontStyle }}>
                {t('sharedNotifications')}
              </Typography>
              <FormControl fullWidth size="small">
                <Select
                  multiple
                  value={selectedNotifications}
                  IconComponent={KeyboardArrowDownIcon}
                  onChange={(e) => setSelectedNotifications(e.target.value)}
                  input={<OutlinedInput />}
                  sx={selectSx}
                >
                  {notifications.map((item) => (
                    <MenuItem key={item.id} value={item.id} sx={{ fontSize: '12px', ...fontStyle }}>
                      {formatNotificationTitle(t, item)}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Box>
          </Box>
        )}

        {activeTab === 1 && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.4, ...scrollableSx }}>
            {!features.disableDrivers && (
              <Box>
                <Typography sx={{ fontWeight: 700, fontSize: '12px', color: TEXT, mb: 0.5, ...fontStyle }}>
                  {t('sharedDrivers')}
                </Typography>
                <FormControl fullWidth size="small">
                  <Select
                    multiple
                    value={selectedDrivers}
                    IconComponent={KeyboardArrowDownIcon}
                    onChange={(e) => setSelectedDrivers(e.target.value)}
                    input={<OutlinedInput />}
                    sx={selectSx}
                  >
                    {drivers.map((item) => (
                      <MenuItem key={item.id} value={item.id} sx={{ fontSize: '12px', ...fontStyle }}>
                        {`${item.name} (${item.uniqueId})`}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Box>
            )}

            {!features.disableComputedAttributes && (
              <Box>
                <Typography sx={{ fontWeight: 700, fontSize: '12px', color: TEXT, mb: 0.5, ...fontStyle }}>
                  {t('sharedComputedAttributes')}
                </Typography>
                <FormControl fullWidth size="small">
                  <Select
                    multiple
                    value={selectedAttributes}
                    IconComponent={KeyboardArrowDownIcon}
                    onChange={(e) => setSelectedAttributes(e.target.value)}
                    input={<OutlinedInput />}
                    sx={selectSx}
                  >
                    {attributes.map((item) => (
                      <MenuItem key={item.id} value={item.id} sx={{ fontSize: '12px', ...fontStyle }}>
                        {item.description}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Box>
            )}

            {!features.disableSavedCommands && (
              <Box>
                <Typography sx={{ fontWeight: 700, fontSize: '12px', color: TEXT, mb: 0.5, ...fontStyle }}>
                  {t('sharedSavedCommands')}
                </Typography>
                <FormControl fullWidth size="small">
                  <Select
                    multiple
                    value={selectedCommands}
                    IconComponent={KeyboardArrowDownIcon}
                    onChange={(e) => setSelectedCommands(e.target.value)}
                    input={<OutlinedInput />}
                    sx={selectSx}
                  >
                    {commands.map((item) => (
                      <MenuItem key={item.id} value={item.id} sx={{ fontSize: '12px', ...fontStyle }}>
                        {item.description}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Box>
            )}

            {!features.disableMaintenance && (
              <Box>
                <Typography sx={{ fontWeight: 700, fontSize: '12px', color: TEXT, mb: 0.5, ...fontStyle }}>
                  {t('sharedMaintenance')}
                </Typography>
                <FormControl fullWidth size="small">
                  <Select
                    multiple
                    value={selectedMaintenances}
                    IconComponent={KeyboardArrowDownIcon}
                    onChange={(e) => setSelectedMaintenances(e.target.value)}
                    input={<OutlinedInput />}
                    sx={selectSx}
                  >
                    {maintenances.map((item) => (
                      <MenuItem key={item.id} value={item.id} sx={{ fontSize: '12px', ...fontStyle }}>
                        {item.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Box>
            )}
          </Box>
        )}
      </ObjectFormDialog>
    </PageLayout>
  );
};

export default GroupConnectionsPage;