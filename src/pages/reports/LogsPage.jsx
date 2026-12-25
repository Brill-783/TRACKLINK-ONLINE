import React from 'react';
import ReportLayout, { reportFormat as f } from './ReportLayout';

const columns = [
  { label: 'Time', value: (r) => f.date(r.time || r.actionTime) },
  { label: 'Action', value: (r) => f.text(r.actionType) },
  { label: 'Object', value: (r) => f.text(r.objectType) }
];

export default function LogsPage() {
  return <ReportLayout title="Logs" endpoint="/api/logs" columns={columns} needsDevice={false} />;
}
