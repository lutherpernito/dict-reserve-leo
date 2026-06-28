export function getPortalUrls() {
  if (typeof window === 'undefined') {
    return {
      userUrl: process.env.NEXT_PUBLIC_USER_PORTAL_URL || 'http://localhost:3000',
      adminUrl: process.env.NEXT_PUBLIC_ADMIN_PORTAL_URL || 'http://localhost:3001',
      isUnified: !process.env.NEXT_PUBLIC_USER_PORTAL_URL && !process.env.NEXT_PUBLIC_ADMIN_PORTAL_URL,
    };
  }

  const hostname = window.location.hostname;
  const port = window.location.port;

  // Local development fallback
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    if (port === '3000' || port === '3001') {
      return {
        userUrl: 'http://localhost:3000',
        adminUrl: 'http://localhost:3001',
        isUnified: false,
      };
    }
  }

  // Production check
  const envUserUrl = process.env.NEXT_PUBLIC_USER_PORTAL_URL;
  const envAdminUrl = process.env.NEXT_PUBLIC_ADMIN_PORTAL_URL;

  if (envUserUrl && envAdminUrl) {
    return {
      userUrl: envUserUrl.replace(/\/$/, ''),
      adminUrl: envAdminUrl.replace(/\/$/, ''),
      isUnified: false,
    };
  }

  // Unified deployment (no separate URLs configured)
  return {
    userUrl: '',
    adminUrl: '',
    isUnified: true,
  };
}

export function getCurrentPortal() {
  if (typeof window === 'undefined') return 'user';

  const { userUrl, adminUrl, isUnified } = getPortalUrls();
  const pathname = window.location.pathname;

  if (isUnified) {
    if (pathname === '/dashboard' || pathname.startsWith('/admin')) {
      return 'admin';
    }
    return 'user';
  }

  const origin = window.location.origin;
  const port = window.location.port;

  if (port === '3001' || (adminUrl && origin === adminUrl)) {
    return 'admin';
  }
  if (port === '3000' || (userUrl && origin === userUrl)) {
    return 'user';
  }

  if (pathname === '/dashboard' || pathname.startsWith('/admin')) {
    return 'admin';
  }
  return 'user';
}

export function redirectToPortal(role, path = '') {
  if (typeof window === 'undefined') return;

  const { userUrl, adminUrl, isUnified } = getPortalUrls();

  if (isUnified) {
    if (role === 'Admin') {
      window.location.href = path ? `/admin${path}` : '/dashboard';
    } else {
      window.location.href = path || '/';
    }
    return;
  }

  // Separate deployments
  if (role === 'Admin') {
    window.location.href = `${adminUrl}${path || '/dashboard'}`;
  } else {
    window.location.href = `${userUrl}${path || '/'}`;
  }
}
