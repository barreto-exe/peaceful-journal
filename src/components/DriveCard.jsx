import { useEffect } from 'react';
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardHeader,
  Divider,
  Link,
  Stack,
  Typography,
} from '@mui/material';
import { Trans, useTranslation } from 'react-i18next';
import TwoStepConfirmDialog from './TwoStepConfirmDialog.jsx';
import { useTwoStepDialog } from '../hooks/useTwoStepDialog.js';

const AI_KEYS = ['claude', 'chatgpt', 'gemini'];

function DriveStatus({ drive }) {
  const { t, i18n } = useTranslation();

  switch (drive.status) {
    case 'syncing':
      return (
        <Alert severity="info">
          {drive.progress ? t('drive.syncingProgress', drive.progress) : t('drive.syncing')}
        </Alert>
      );
    case 'synced': {
      const date = drive.lastSyncAt
        ? new Date(drive.lastSyncAt).toLocaleString(i18n.language, { dateStyle: 'medium', timeStyle: 'short' })
        : '';
      return (
        <Alert severity="success">{date ? t('drive.syncedAt', { date }) : t('drive.synced')}</Alert>
      );
    }
    case 'needsClick':
      return <Alert severity="warning">{t('drive.pending')}</Alert>;
    case 'error':
      // The error message is shown by the card.
      return null;
    default:
      return <Alert severity="info">{t('drive.checking')}</Alert>;
  }
}

/** @param {{ drive: ReturnType<typeof import('../hooks/useDriveSync.js').useDriveSync> }} props */
export default function DriveCard({ drive }) {
  const { t } = useTranslation();
  const { preload } = drive;
  const {
    open: trashOpen,
    step: trashStep,
    openDialog: openTrash,
    closeDialog: closeTrash,
    continueToStep2: continueTrash,
  } = useTwoStepDialog();

  useEffect(() => {
    preload();
  }, [preload]);

  const busy = drive.status === 'syncing';

  return (
    <Card>
      <CardHeader title={t('drive.title')} />
      <CardContent sx={{ py: 0 }}>
        <Stack spacing={2}>
          <Typography variant="body2" color="text.secondary">
            {t('drive.intro')}
          </Typography>

          {!drive.connected ? (
            <>
              <Typography variant="body2" color="text.secondary">
                {t('drive.consent')}
              </Typography>
              {drive.error && <Alert severity="error">{drive.error}</Alert>}
              <Button variant="contained" onClick={drive.connect}>
                {t('drive.connect')}
              </Button>
            </>
          ) : (
            <>
              {drive.email && (
                <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                  {t('drive.account', { email: drive.email })}
                </Typography>
              )}
              <DriveStatus drive={drive} />
              {drive.error && <Alert severity="error">{drive.error}</Alert>}

              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                <Button variant="contained" onClick={drive.syncNow} disabled={busy} sx={{ flex: 1 }}>
                  {t('drive.syncNow')}
                </Button>
                {drive.folderUrl && (
                  <Button
                    variant="outlined"
                    component={Link}
                    href={drive.folderUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={{ flex: 1 }}
                  >
                    {t('drive.openFolder')}
                  </Button>
                )}
              </Stack>
              <Typography variant="body2" color="text.secondary">
                {t('drive.hint')}
              </Typography>

              <Divider />

              <Typography variant="subtitle2">{t('drive.howTo')}</Typography>
              <Stack component="ul" spacing={1} sx={{ pl: 2, m: 0 }}>
                {AI_KEYS.map((key) => (
                  <Typography key={key} component="li" variant="body2">
                    <Trans t={t} i18nKey={`drive.${key}`} components={[<strong key="name" />]} />
                  </Typography>
                ))}
              </Stack>
              <Typography variant="body2" color="text.secondary">
                {t('drive.example')}
              </Typography>

              <Divider />

              <Typography variant="body2" color="text.secondary">
                {t('drive.history')}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                {t('drive.revokeHint')}
              </Typography>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                <Button color="inherit" onClick={drive.disconnect} sx={{ flex: 1 }}>
                  {t('drive.disconnect')}
                </Button>
                <Button color="error" onClick={openTrash} disabled={busy} sx={{ flex: 1 }}>
                  {t('drive.disconnectAndTrash')}
                </Button>
              </Stack>
            </>
          )}
        </Stack>
      </CardContent>

      <TwoStepConfirmDialog
        open={trashOpen}
        step={trashStep}
        titleStep1={t('drive.trashStep1Title')}
        bodyStep1={t('drive.trashStep1Body')}
        titleStep2={t('drive.trashStep2Title')}
        bodyStep2={t('drive.trashStep2Body')}
        cancelLabel={t('journal.cancel')}
        continueLabel={t('journal.continue')}
        confirmLabel={t('journal.confirm')}
        onCancel={closeTrash}
        onContinue={continueTrash}
        onConfirm={() => {
          closeTrash();
          void drive.disconnectAndTrash();
        }}
      />
    </Card>
  );
}
