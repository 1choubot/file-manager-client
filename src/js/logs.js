// logs.js - 操作日志页面逻辑
const axios = require('axios');

// HTML转义函数（防止XSS注入）
function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// 图标常量
const ICONS = {
    file: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" /></svg>`,
    folder: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15A2.25 2.25 0 0121.75 12v.75m-8.69-6.44l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z" /></svg>`,
    user: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" /></svg>`,
    permission: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" /></svg>`
};

// 全局变量
let token = '';
let user = null;
let serverUrl = '';
let users = [];
let currentPage = 1;
let pageSize = 50;
let totalLogs = 0;

// 操作类型中文映射
const actionNames = {
    'upload': '上传文件',
    'download': '下载文件',
    'delete': '删除文件',
    'rename_file': '重命名文件',
    'create_folder': '创建文件夹',
    'delete_folder': '删除文件夹',
    'rename_folder': '重命名文件夹',
    'assign_permission': '分配权限',
    'update_permission': '修改权限',
    'delete_permission': '删除权限',
    'create_user': '创建用户',
    'update_user': '修改用户',
    'reset_password': '重置密码',
    'delete_user': '删除用户'
};

// 操作类型样式映射
const actionStyles = {
    'upload': 'action-upload',
    'download': 'action-download',
    'delete': 'action-delete',
    'delete_folder': 'action-delete',
    'delete_user': 'action-delete',
    'delete_permission': 'action-delete',
    'create_folder': 'action-create',
    'create_user': 'action-create',
    'assign_permission': 'action-permission',
    'update_permission': 'action-permission',
    'update_user': 'action-update',
    'reset_password': 'action-update',
    'rename_file': 'action-update',
    'rename_folder': 'action-update'
};

// 目标类型图标映射
const targetIcons = {
    'file': ICONS.file,
    'folder': ICONS.folder,
    'user': ICONS.user,
    'permission': ICONS.permission
};

// 初始化
window.addEventListener('DOMContentLoaded', () => {
    // 检查登录状态
    token = localStorage.getItem('token');
    user = JSON.parse(localStorage.getItem('user') || 'null');
    serverUrl = localStorage.getItem('serverUrl');

    if (!token || !user) {
        window.location.href = 'login.html';
        return;
    }

    // 检查是否是管理员
    if (!user.is_admin) {
        alert('只有管理员可以查看操作日志');
        window.location.href = 'main.html';
        return;
    }

    // 显示用户信息
    let roleText = '';
    if (user.is_super_admin) {
        roleText = '(超级管理员)';
    } else if (user.is_admin) {
        roleText = '(管理员)';
    }
    document.getElementById('userInfo').textContent = `${user.display_name} ${roleText}`;

    // 绑定事件
    bindEvents();

    // 加载用户列表（用于筛选）
    loadUsers();

    // 加载日志
    loadLogs();
});

// 绑定事件
function bindEvents() {
    // 返回按钮
    document.getElementById('backBtn').addEventListener('click', () => {
        window.location.href = 'main.html';
    });

    // 查询按钮
    document.getElementById('searchBtn').addEventListener('click', () => {
        currentPage = 1;
        loadLogs();
    });

    // 重置按钮
    document.getElementById('resetBtn').addEventListener('click', () => {
        document.getElementById('filterUser').value = '';
        document.getElementById('filterAction').value = '';
        document.getElementById('filterStartDate').value = '';
        document.getElementById('filterEndDate').value = '';
        currentPage = 1;
        loadLogs();
    });

    // 刷新按钮
    document.getElementById('refreshBtn').addEventListener('click', () => {
        loadLogs();
    });

    // 分页按钮
    document.getElementById('prevPage').addEventListener('click', () => {
        if (currentPage > 1) {
            currentPage--;
            loadLogs();
        }
    });

    document.getElementById('nextPage').addEventListener('click', () => {
        const totalPages = Math.ceil(totalLogs / pageSize);
        if (currentPage < totalPages) {
            currentPage++;
            loadLogs();
        }
    });
}

// 加载用户列表
async function loadUsers() {
    try {
        const response = await axios.get(`${serverUrl}/api/admin/users`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.data.success) {
            users = response.data.users;
            renderUserFilter(users);
        }
    } catch (error) {
        console.error('加载用户列表失败:', error);
    }
}

// 渲染用户筛选下拉框
function renderUserFilter(users) {
    const filterUser = document.getElementById('filterUser');

    users.forEach(u => {
        const option = document.createElement('option');
        option.value = u.id;
        option.textContent = `${u.display_name} (${u.username})`;
        filterUser.appendChild(option);
    });
}

// 加载日志
async function loadLogs() {
    const logsContent = document.getElementById('logsContent');
    logsContent.innerHTML = '<div class="loading">加载中...</div>';

    try {
        // 获取筛选条件
        const user_id = document.getElementById('filterUser').value;
        const action = document.getElementById('filterAction').value;
        const start_date = document.getElementById('filterStartDate').value;
        const end_date = document.getElementById('filterEndDate').value;

        // 构建查询参数
        const params = new URLSearchParams();
        if (user_id) params.append('user_id', user_id);
        if (action) params.append('action', action);
        if (start_date) params.append('start_date', start_date);
        if (end_date) params.append('end_date', end_date);
        params.append('limit', pageSize);
        params.append('offset', (currentPage - 1) * pageSize);

        const response = await axios.get(`${serverUrl}/api/admin/logs?${params.toString()}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.data.success) {
            totalLogs = response.data.total;
            renderLogs(response.data.logs);
            updatePagination();
        }
    } catch (error) {
        console.error('加载日志失败:', error);
        logsContent.innerHTML = '<div class="loading">加载失败</div>';
    }
}

// 渲染日志列表
function renderLogs(logs) {
    const logsContent = document.getElementById('logsContent');
    const logsCount = document.getElementById('logsCount');

    logsCount.textContent = `共 ${totalLogs} 条记录`;

    if (logs.length === 0) {
        logsContent.innerHTML = '<div class="empty-state"><p>暂无日志记录</p></div>';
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

    logs.forEach(log => {
        const actionName = actionNames[log.action] || escapeHtml(log.action);
        const actionStyle = actionStyles[log.action] || '';
        const targetIcon = targetIcons[log.target_type] || '';
        const userName = log.user_name || log.username || '未知用户';

        // 组合目标信息
        let targetHtml = '-';
        if (log.target_type && log.target_name) {
             targetHtml = `<div class="target-info"><span class="target-icon">${targetIcon}</span><span>${escapeHtml(log.target_name)}</span></div>`;
        } else if (log.target_name) {
             targetHtml = escapeHtml(log.target_name);
        }

        html += `
            <tr>
                <td><div class="user-info"><span class="user-avatar">${escapeHtml(userName.charAt(0).toUpperCase())}</span><span>${escapeHtml(userName)}</span></div></td>
                <td><span class="action-badge ${actionStyle}">${actionName}</span></td>
                <td>${targetHtml}</td>
                <td class="text-muted">${log.created_at}</td>
            </tr>
        `;
    });

    html += `
            </tbody>
        </table>
    `;

    logsContent.innerHTML = html;
}

// 更新分页信息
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
