import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from '@mui/material';
import HoldButton from './HoldButton.jsx';

/** Single-step confirmation for destructive actions: the hold replaces a second dialog. */
export default function HoldConfirmDialog({
  open,
  title,
  body,
  cancelLabel,
  confirmLabel,
  onCancel,
  onConfirm,
}) {
  return (
    <Dialog open={open} onClose={onCancel} maxWidth="xs" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <DialogContentText>{body}</DialogContentText>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, flexWrap: 'wrap', gap: 1 }}>
        <Button onClick={onCancel} autoFocus>
          {cancelLabel}
        </Button>
        <HoldButton onConfirm={onConfirm}>{confirmLabel}</HoldButton>
      </DialogActions>
    </Dialog>
  );
}
