import React from 'react';
import ReportLayout, { reportFormat as f } from './ReportLayout';

const columns = [
  { label: 'Time', value: (r) => f.date(r.actionTime) },
  { label: 'User', value: (r) => r.userId || '-' },
  { label: 'Action', value: (r) => f.text(r.actionType) },
  { label: 'Object', value: (r) => f.text(r.objectType) },
  { label: 'Object ID', value: (r) => r.objectId || '-' }
];

export default function AuditPage() {
  return <ReportLayout title="Audit" endpoint="/api/audit" columns={columns} needsDevice={false} />;
}
