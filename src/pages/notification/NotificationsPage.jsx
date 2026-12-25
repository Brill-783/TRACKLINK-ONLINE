import React from 'react';
import { Box, Typography } from '@mui/material';
import NotificationsIcon from '@mui/icons-material/Notifications';
import WorkspaceSplitLayout from '../../layout/WorkspaceSplitLayout';
import WorkspacePanelHeader from '../../layout/WorkspacePanelHeader';
import WorkspaceEmpty from '../../layout/WorkspaceEmpty';
import WorkspaceRow from '../../layout/WorkspaceRow';
const NotificationsPage = ({ notifications, selectedId, search, onSearchChange, onFilter, onMenu, onAdd, onBack, onMore, detail, onSelect, collapsed, onToggleCollapse }) => (
  <WorkspaceSplitLayout collapsed={collapsed} onToggleCollapse={onToggleCollapse} panel={(
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <WorkspacePanelHeader title="Notifications" icon={<NotificationsIcon sx={{ fontSize: 20 }} />} onBack={onBack} onMore={onMore} search={search} onSearchChange={onSearchChange} onFilter={onFilter} onMenu={onMenu} onAdd={onAdd} />
      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
        {notifications?.length ? notifications.map((n) => (<WorkspaceRow key={n.id} title={n.title || n.type || 'Notification'} subtitle={n.message || n.deviceName || n.createdAt} selected={selectedId === n.id} onSelect={() => onSelect?.(n)} />)) : <WorkspaceEmpty title="No notifications found." hint="Try a different search or status filter." />}
      </Box>
    </Box>
  )} mapPane={detail || <Box sx={{ p: 3 }}><Typography sx={{ color: '#64748B', fontSize: 14 }}>Select a notification to see it here.</Typography></Box>} />
);
export default NotificationsPage;

export { NotificationsPage };
