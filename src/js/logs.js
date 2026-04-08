const axios = require('axios');

const appCommon = window.appCommon || {};

const ICONS = {
    file: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" /></svg>`,
    folder: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15A2.25 2.25 0 0121.75 12v.75m-8.69-6.44l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z" /></svg>`,
    user: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" /></svg>`,
    permission: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" /></svg>`,
    department: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3.75 21h16.5M5.25 21V7.5m4.5 13.5V7.5m4.5 13.5V7.5m4.5 13.5V7.5M4.5 7.5h15M7.5 4.5h9l3 3H4.5l3-3z" /></svg>`
};

let token = '';
let user = null;
let serverUrl = '';
let users = [];
let currentPage = 1;
let pageSize = 50;
let totalLogs = 0;

const actionNames = {
    upload: '上传文件',
    download: '查看文件',
    delete: '删除文件',
    rename_file: '重命名文件',
    create_project: '创建项目',
    create_folder: '创建文件夹',
    delete_folder: '删除文件夹',
    rename_folder: '重命名文件夹',
    assign_permission: '分配权限',
    update_permission: '修改权限',
    delete_permission: '删除权限',
    create_department: '创建部门',
    update_department: '修改部门',
    create_user: '创建用户',
    update_user: '修改用户',
    reset_password: '重置密码',
    delete_user: '删除用户'
};

const actionStyles = {
    upload: 'action-upload',
    download: 'action-download',
    delete: 'action-delete',
    delete_folder: 'action-delete',
    delete_permission: 'action-delete',
    delete_user: 'action-delete',
    create_project: 'action-create',
    create_folder: 'action-create',
    create_department: 'action-create',
    create_user: 'action-create',
    assign_permission: 'action-permission',
    update_permission: 'action-permission',
    update_department: 'action-update',
    update_user: 'action-update',
    reset_password: 'action-update',
    rename_file: 'action-update',
    rename_folder: 'action-update'
};

const targetIcons = {
    file: ICONS.file,
    folder: ICONS.folder,
    user: ICONS.user,
    permission: ICONS.permission,
    department: ICONS.department
};

function escapeHtml(value) {
    if (appCommon.escapeHtml) {
        return appCommon.escapeHtml(value);
    }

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

function showAlert(message, type = 'info') {
    if (appCommon.showAlert) {
        return appCommon.showAlert(message, type);
    }

    window.alert(message);
    return Promise.resolve();
}

window.addEventListener('DOMContentLoaded', async () => {
    token = appCommon.getToken ? appCommon.getToken() : localStorage.getItem('token');
    user = appCommon.getCurrentUser
        ? appCommon.getCurrentUser()
        : JSON.parse(localStorage.getItem('user') || 'null');
    serverUrl = appCommon.getServerUrl ? appCommon.getServerUrl() : localStorage.getItem('serverUrl');

    if (!token || !user) {
        window.location.href = 'login.html';
        return;
    }

    if (appCommon.ensurePageAccess) {
        const accessUser = await appCommon.ensurePageAccess({ systemAdminOnly: true });
        if (!accessUser) {
            return;
        }
        user = accessUser;
    }

    if (appCommon.refreshCurrentUser) {
        try {
            const refreshedUser = await appCommon.refreshCurrentUser();
            if (refreshedUser) {
                user = refreshedUser;
                if (!appCommon.isSystemAdmin || !appCommon.isSystemAdmin(user)) {
                    appCommon.redirectToHome(user);
                    return;
                }
            }
        } catch (error) {
            if (error.response && (error.response.status === 401 || error.response.status === 403)) {
                return;
            }
        }
    }

    if (appCommon.setUserInfo) {
        appCommon.setUserInfo('userInfo', user);
    }

    bindEvents();
    await loadUsers();
    await loadLogs();
});

function bindEvents() {
    document.getElementById('backBtn').addEventListener('click', () => {
        window.location.href = appCommon.getHomePage ? appCommon.getHomePage(user) : 'admin-home.html';
    });

    document.getElementById('searchBtn').addEventListener('click', () => {
        currentPage = 1;
        loadLogs();
    });

    document.getElementById('resetBtn').addEventListener('click', () => {
        document.getElementById('filterUser').value = '';
        document.getElementById('filterAction').value = '';
        document.getElementById('filterStartDate').value = '';
        document.getElementById('filterEndDate').value = '';
        currentPage = 1;
        loadLogs();
    });

    document.getElementById('refreshBtn').addEventListener('click', async () => {
        await loadUsers();
        await loadLogs();
    });

    document.getElementById('prevPage').addEventListener('click', () => {
        if (currentPage > 1) {
            currentPage -= 1;
            loadLogs();
        }
    });

    document.getElementById('nextPage').addEventListener('click', () => {
        const totalPages = Math.ceil(totalLogs / pageSize);
        if (currentPage < totalPages) {
            currentPage += 1;
            loadLogs();
        }
    });
}

async function loadUsers() {
    try {
        const response = await axios.get(`${serverUrl}/api/admin/users`, {
            headers: { Authorization: `Bearer ${token}` }
        });

        users = response.data.users || [];
        renderUserFilter(users);
    } catch (error) {
        console.error('加载用户列表失败:', error);
        await showAlert('加载日志筛选用户失败: ' + (error.response?.data?.error || error.message), 'error');
    }
}

function renderUserFilter(userItems) {
    const filterUser = document.getElementById('filterUser');
    const currentValue = filterUser.value;
    filterUser.innerHTML = '<option value="">全部用户</option>';

    userItems.forEach((item) => {
        const option = document.createElement('option');
        option.value = item.id;
        option.textContent = `${item.display_name} (${item.username})`;
        filterUser.appendChild(option);
    });

    if (currentValue) {
        filterUser.value = currentValue;
    }
}

async function loadLogs() {
    const logsContent = document.getElementById('logsContent');
    logsContent.innerHTML = '<div class="loading">加载中...</div>';

    try {
        const params = new URLSearchParams();
        const userId = document.getElementById('filterUser').value;
        const action = document.getElementById('filterAction').value;
        const startDate = document.getElementById('filterStartDate').value;
        const endDate = document.getElementById('filterEndDate').value;

        if (userId) {
            params.append('user_id', userId);
        }
        if (action) {
            params.append('action', action);
        }
        if (startDate) {
            params.append('start_date', startDate);
        }
        if (endDate) {
            params.append('end_date', endDate);
        }

        params.append('limit', pageSize);
        params.append('offset', (currentPage - 1) * pageSize);

        const response = await axios.get(`${serverUrl}/api/admin/logs?${params.toString()}`, {
            headers: { Authorization: `Bearer ${token}` }
        });

        totalLogs = response.data.total || 0;
        renderLogs(response.data.logs || []);
        updatePagination();
    } catch (error) {
        console.error('加载日志失败:', error);
        logsContent.innerHTML = '<div class="loading">加载失败</div>';
        await showAlert('加载日志失败: ' + (error.response?.data?.error || error.message), 'error');
    }
}

function renderLogs(logs) {
    const logsContent = document.getElementById('logsContent');
    const logsCount = document.getElementById('logsCount');

    logsCount.textContent = `共 ${totalLogs} 条记录`;
    if (!logs.length) {
        logsContent.innerHTML = '<div class="loading">暂无日志记录</div>';
        return;
    }

    let html = `
        <table class="logs-table">
            <thead>
                <tr>
                    <th>用户</th>
                    <th>操作类型</th>
                    <th>目标</th>
                    <th>时间</th>
                </tr>
            </thead>
            <tbody>
    `;

    logs.forEach((log) => {
        const actionName = actionNames[log.action] || escapeHtml(log.action);
        const actionStyle = actionStyles[log.action] || 'action-update';
        const targetIcon = targetIcons[log.target_type] || '';
        const userName = log.user_name || log.username || '未知用户';

        let targetHtml = '-';
        if (log.target_type && log.target_name) {
            targetHtml = `
                <div class="target-info">
                    <span class="target-icon">${targetIcon}</span>
                    <span>${escapeHtml(log.target_name)}</span>
                </div>
            `;
        } else if (log.target_name) {
            targetHtml = escapeHtml(log.target_name);
        }

        html += `
            <tr>
                <td>
                    <div class="user-info">
                        <span class="user-avatar">${escapeHtml(userName.charAt(0).toUpperCase())}</span>
                        <span>${escapeHtml(userName)}</span>
                    </div>
                </td>
                <td><span class="action-badge ${actionStyle}">${actionName}</span></td>
                <td>${targetHtml}</td>
                <td class="text-muted">${escapeHtml(log.created_at || '')}</td>
            </tr>
        `;
    });

    html += `
            </tbody>
        </table>
    `;

    logsContent.innerHTML = html;
}

function updatePagination() {
    const pagination = document.getElementById('pagination');
    const prevPage = document.getElementById('prevPage');
    const nextPage = document.getElementById('nextPage');
    const pageInfo = document.getElementById('pageInfo');
    const totalPages = Math.ceil(totalLogs / pageSize);

    if (totalPages <= 1) {
        pagination.style.display = 'none';
        return;
    }

    pagination.style.display = 'flex';
    pageInfo.textContent = `第 ${currentPage} / ${totalPages} 页`;
    prevPage.disabled = currentPage === 1;
    nextPage.disabled = currentPage === totalPages;
}
