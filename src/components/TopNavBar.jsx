import { useState } from 'react';
import {
  AppBar,
  Avatar,
  Box,
  Button,
  IconButton,
  ListItemIcon,
  Menu,
  MenuItem,
  Toolbar,
  Typography,
} from '@mui/material';
import AppearanceMenuItem from './AppearanceMenuItem.jsx';
import SkyMark from './SkyMark.jsx';

/**
 * @param {{
 *  title: string,
 *  onTitleClick?: () => void,
 *  left?: import('react').ReactNode,
 *  avatarText?: string,
 *  avatarAriaLabel?: string,
 *  menuItems?: Array<{ key: string, label?: string, icon?: import('react').ReactNode, onClick?: () => void }> | null,
 * }} props - the item with key `appearance` renders the theme submenu
 */
export default function TopNavBar({
  title,
  onTitleClick,
  left,
  avatarText,
  avatarAriaLabel = 'open menu',
  menuItems,
}) {
  const [anchorEl, setAnchorEl] = useState(null);
  const closeMenu = () => setAnchorEl(null);

  const brandTitle = (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
      <SkyMark />
      <Typography variant="h6" component="span" noWrap sx={{ minWidth: 0 }}>
        {title}
      </Typography>
    </Box>
  );

  const avatar = (
    <Avatar
      sx={{
        bgcolor: 'secondary.main',
        color: 'secondary.contrastText',
        width: 36,
        height: 36,
        fontSize: '0.95rem',
        fontWeight: 600,
      }}
    >
      {avatarText}
    </Avatar>
  );

  return (
    <AppBar
      position="fixed"
      color="transparent"
      elevation={0}
      sx={{
        zIndex: (t) => t.zIndex.drawer + 1,
        bgcolor: 'background.default',
        borderBottom: 1,
        borderColor: 'divider',
        viewTransitionName: 'pj-appbar',
      }}
    >
      <Toolbar sx={{ gap: 1 }}>
        {left || null}

        <Box sx={{ flexGrow: 1, minWidth: 0, display: 'flex' }}>
          {onTitleClick ? (
            <Button color="inherit" onClick={onTitleClick} sx={{ px: 1, ml: -1, minWidth: 0 }}>
              {brandTitle}
            </Button>
          ) : (
            brandTitle
          )}
        </Box>

        {avatarText && menuItems?.length ? (
          <>
            <IconButton
              onClick={(e) => setAnchorEl(e.currentTarget)}
              aria-label={avatarAriaLabel}
              aria-haspopup="menu"
              aria-expanded={Boolean(anchorEl)}
              sx={{ mr: -1 }}
            >
              {avatar}
            </IconButton>
            <Menu
              anchorEl={anchorEl}
              open={Boolean(anchorEl)}
              onClose={closeMenu}
              // The appearance submenu takes focus outside of this menu's paper.
              disableEnforceFocus
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
              transformOrigin={{ vertical: 'top', horizontal: 'right' }}
              slotProps={{ paper: { sx: { minWidth: 190 } } }}
            >
              {menuItems.map((item) =>
                item.key === 'appearance' ? (
                  <AppearanceMenuItem key={item.key} onDone={closeMenu} />
                ) : (
                  <MenuItem
                    key={item.key}
                    onClick={() => {
                      closeMenu();
                      item.onClick();
                    }}
                  >
                    <ListItemIcon>{item.icon}</ListItemIcon>
                    {item.label}
                  </MenuItem>
                ),
              )}
            </Menu>
          </>
        ) : null}

        {avatarText && !menuItems?.length ? <Box aria-hidden="true">{avatar}</Box> : null}
      </Toolbar>
    </AppBar>
  );
}
