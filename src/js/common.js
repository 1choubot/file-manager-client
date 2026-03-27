// common.js - 前端公共工具
const APP_COMMON_AXIOS = require('axios');

const APP_COMMON_ICONS = {
  success: `<svg class="icon" viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12zm13.36-1.814a.75.75 0 10-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.14-.094l3.75-5.25z" clip-rule="evenodd" /></svg>`,
  error: `<svg class="icon" viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25zm-1.72 6.97a.75.75 0 10-1.06 1.06L10.94 12l-1.72 1.72a.75.75 0 101.06 1.06L12 13.06l1.72 1.72a.75.75 0 101.06-1.06L13.06 12l1.72-1.72a.75.75 0 10-1.06-1.06L12 10.94l-1.72-1.72z" clip-rule="evenodd" /></svg>`,
  info: `<svg class="icon" viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12zm8.706-1.442c1.146-.573 2.437.463 2.126 1.706l-.709 2.836.042-.02a.75.75 0 01.67 1.34l-.04.022c-1.147.573-2.438-.463-2.127-1.706l.71-2.836-.042.02a.75.75 0 11-.671-1.34l.041-.022zM12 9a.75.75 0 100-1.5.75.75 0 000 1.5z" clip-rule="evenodd" /></svg>`,
  warning: `<svg class="icon" viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M9.401 3.003c1.155-2 4.043-2 5.197 0l7.355 12.748c1.154 2-.29 4.5-2.599 4.5H4.645c-2.309 0-3.752-2.5-2.598-4.5L9.4 3.003zM12 8.25a.75.75 0 01.75.75v3.75a.75.75 0 01-1.5 0V9a.75.75 0 01.75-.75zm0 8.25a.75.75 0 100-1.5.75.75 0 000 1.5z" clip-rule="evenodd" /></svg>`
};

function escapeHtml(value) {
  if (value === null || value === undefined) {
    return '';
  }

  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getCurrentUser() {
  return JSON.parse(localStorage.getItem('user') || 'null');
}

function setCurrentUser(user) {
  if (!user) {
    localStorage.removeItem('user');
    return null;
  }

  localStorage.setItem('user', JSON.stringify(user));
  return user;
}

function getToken() {
  return localStorage.getItem('token') || '';
}

function getServerUrl() {
  return (localStorage.getItem('serverUrl') || '').trim();
}

function isSuperAdmin(user = getCurrentUser()) {
  return Boolean(user && user.is_super_admin);
}

function isAdmin(user = getCurrentUser()) {
  return Boolean(user && (user.is_admin || user.is_super_admin));
}

function isEmployee(user = getCurrentUser()) {
  return Boolean(user) && !isAdmin(user);
}

function getRoleDisplayName(user = getCurrentUser()) {
  if (!user) {
    return '';
  }

  if (isSuperAdmin(user)) {
    return '系统管理员';
  }

  if (isAdmin(user)) {
    return '管理员';
  }

  return '员工';
}

function canAccessRole(targetRole, user = getCurrentUser()) {
  switch (targetRole) {
    case 'super_admin':
      return isSuperAdmin(user);
    case 'admin':
      return isAdmin(user);
    case 'normal_admin':
      return Boolean(user && user.is_admin && !user.is_super_admin);
    case 'employee':
      return isEmployee(user);
    case 'logged_in':
    case 'all':
    default:
      return Boolean(user);
  }
}

function setUserInfo(elementId = 'userInfo', user = getCurrentUser()) {
  const element = document.getElementById(elementId);
  if (!element || !user) {
    return;
  }

  element.textContent = `${user.display_name}（${getRoleDisplayName(user)}）`;
}

function setElementVisible(target, visible, display = '') {
  const element = typeof target === 'string' ? document.getElementById(target) : target;
  if (!element) {
    return;
  }

  element.style.display = visible ? display : 'none';
}

function applyRoleVisibility(rules = [], user = getCurrentUser()) {
  rules.forEach((rule) => {
    const roles = Array.isArray(rule.roles) ? rule.roles : [rule.roles || 'all'];
    const visible = roles.some((role) => canAccessRole(role, user));
    setElementVisible(rule.id || rule.element, visible, rule.display || '');
  });
}

function clearSession() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
}

function redirectToLogin() {
  clearSession();
  window.location.href = 'login.html';
}

async function ensurePageAccess(options = {}) {
  const user = getCurrentUser();
  const token = getToken();

  if (!token || !user) {
    window.location.href = 'login.html';
    return null;
  }

  if (options.superAdminOnly && !isSuperAdmin(user)) {
    await showAlert('仅系统管理员可以访问该页面', 'error');
    window.location.href = 'main.html';
    return null;
  }

  if (options.adminOnly && !isAdmin(user)) {
    await showAlert('仅管理员可以访问该页面', 'error');
    window.location.href = 'main.html';
    return null;
  }

  return user;
}

async function refreshCurrentUser() {
  const response = await apiRequest({
    method: 'get',
    url: '/api/me'
  });

  return setCurrentUser(response.data.user || null);
}

function showConfirm(title, message, type = 'warning') {
  return new Promise((resolve) => {
    const dialog = document.createElement('div');
    dialog.className = 'confirm-dialog';
    dialog.innerHTML = `
      <div class="confirm-dialog-content">
        <div class="confirm-dialog-header">
          <h3>
            <span class="confirm-dialog-icon ${type}">${APP_COMMON_ICONS.warning}</span>
            ${escapeHtml(title)}
          </h3>
        </div>
        <div class="confirm-dialog-body">${escapeHtml(message).replace(/\n/g, '<br>')}</div>
        <div class="confirm-dialog-footer">
          <button class="btn-confirm-cancel">取消</button>
          <button class="btn-confirm-ok">确定</button>
        </div>
      </div>
    `;

    document.body.appendChild(dialog);

    const cleanup = () => dialog.remove();

    dialog.querySelector('.btn-confirm-cancel').onclick = () => {
      cleanup();
      resolve(false);
    };

    dialog.querySelector('.btn-confirm-ok').onclick = () => {
      cleanup();
      resolve(true);
    };

    dialog.onclick = (event) => {
      if (event.target === dialog) {
        cleanup();
        resolve(false);
      }
    };
  });
}

function showAlert(message, type = 'success') {
  return new Promise((resolve) => {
    const icon = APP_COMMON_ICONS[type] || APP_COMMON_ICONS.info;
    const titleMap = {
      success: '成功',
      error: '错误',
      info: '提示',
      warning: '提醒'
    };

    const dialog = document.createElement('div');
    dialog.className = 'alert-dialog';
    dialog.innerHTML = `
      <div class="alert-dialog-content">
        <div class="alert-dialog-header">
          <h3>
            <span class="alert-dialog-icon ${type}">${icon}</span>
            ${titleMap[type] || '提示'}
          </h3>
        </div>
        <div class="alert-dialog-body">${escapeHtml(message).replace(/\n/g, '<br>')}</div>
        <div class="alert-dialog-footer">
          <button class="btn-alert-ok">确定</button>
        </div>
      </div>
    `;

    document.body.appendChild(dialog);

    const cleanup = () => dialog.remove();

    dialog.querySelector('.btn-alert-ok').onclick = () => {
      cleanup();
      resolve();
    };

    dialog.onclick = (event) => {
      if (event.target === dialog) {
        cleanup();
        resolve();
      }
    };
  });
}

async function apiRequest(config) {
  const token = getToken();
  const serverUrl = getServerUrl();

  try {
    const response = await APP_COMMON_AXIOS({
      ...config,
      url: `${serverUrl}${config.url}`,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(config.headers || {})
      }
    });

    return response;
  } catch (error) {
    if (error.response && (error.response.status === 401 || error.response.status === 403)) {
      if (error.response.status === 401) {
        await showAlert('登录状态已失效，请重新登录', 'error');
        redirectToLogin();
      }
    }
    throw error;
  }
}

window.appCommon = {
  applyRoleVisibility,
  apiRequest,
  canAccessRole,
  clearSession,
  ensurePageAccess,
  escapeHtml,
  getCurrentUser,
  getRoleDisplayName,
  getServerUrl,
  getToken,
  isAdmin,
  isEmployee,
  isSuperAdmin,
  redirectToLogin,
  refreshCurrentUser,
  setCurrentUser,
  setElementVisible,
  setUserInfo,
  showAlert,
  showConfirm
};
