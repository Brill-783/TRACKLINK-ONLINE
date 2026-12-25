import React from 'react';
import ReportLayout, { reportFormat as f } from './ReportLayout';

const columns = [
  { label: 'Time', value: (r) => f.date(r.captureTime) },
  { label: 'Active Users', value: (r) => r.activeUsers ?? '-' },
  { label: 'Active Devices', value: (r) => r.activeDevices ?? '-' },
  { label: 'Requests', value: (r) => r.requests ?? '-' },
  { label: 'Messages Received', value: (r) => r.messagesReceived ?? '-' },
  { label: 'Messages Stored', value: (r) => r.messagesStored ?? '-' },
  { label: 'Mail Sent', value: (r) => r.mailSent ?? '-' }
];

export default function StatisticsPage() {
  return <ReportLayout title="Statistics" endpoint="/api/statistics" columns={columns} needsDevice={false} />;
}
