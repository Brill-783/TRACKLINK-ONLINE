import React, { useCallback, useState } from 'react';
import ConfirmDialog from './ConfirmDialog';

/**
 * Promise style confirm, for pages that do not want to keep dialog state themselves:
 *
 *   const { confirm, confirmDialog } = useConfirm();
 *   if (await confirm({ title: 'Delete geofence?', danger: true, confirmLabel: 'Delete' })) { ... }
 *   return <>{...}{confirmDialog}</>;
 */
const useConfirm = () => {
  const [request, setRequest] = useState(null);

  const confirm = useCallback(
    (options) =>
      new Promise((resolve) => {
        setRequest({
          ...options,
          onConfirm: async () => {
            await options.onConfirm?.();
            resolve(true);
          },
          onSecondary: options.onSecondary
            ? async () => {
                await options.onSecondary();
                resolve('secondary');
              }
            : undefined,
          onCancel: () => {
            options.onCancel?.();
            resolve(false);
          },
        });
      }),
    [],
  );

  const confirmDialog = <ConfirmDialog request={request} onClose={() => setRequest(null)} />;

  return { confirm, confirmDialog };
};

export default useConfirm;