import React from 'react';
import { Box, Typography } from '@mui/material';
import NotificationsIcon from '@mui/icons-material/Notifications';
import WorkspaceSplitLayout from '../../layout/WorkspaceSplitLayout';
import WorkspacePanelHeader from '../../layout/WorkspacePanelHeader';
import WorkspaceEmpty from '../../layout/WorkspaceEmpty';
import WorkspaceRow from '../../layout/WorkspaceRow';
const AlertsPage = ({ alerts, selectedId, search, onSearchChange, onFilter, onMenu, onAdd, onBack, onMore, detail, onSelect, collapsed, onToggleCollapse }) => (
  <WorkspaceSplitLayout collapsed={collapsed} onToggleCollapse={onToggleCollapse} panel={(
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <WorkspacePanelHeader title="Alerts" icon={<NotificationsIcon sx={{ fontSize: 20 }} />} onBack={onBack} onMore={onMore} search={search} onSearchChange={onSearchChange} onFilter={onFilter} onMenu={onMenu} onAdd={onAdd} />
      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
        {alerts?.length ? alerts.map((a) => (<WorkspaceRow key={a.id} title={a.type || a.name || 'Alert'} subtitle={a.deviceName || a.message} selected={selectedId === a.id} onSelect={() => onSelect?.(a)} />)) : <WorkspaceEmpty title="No alerts found." hint="Try a different search or status filter." />}
      </Box>
    </Box>
  )} mapPane={detail || <Box sx={{ p: 3 }}><Typography sx={{ color: '#64748B', fontSize: 14 }}>Select an alert to see it here.</Typography></Box>} />
);
export default AlertsPage;
