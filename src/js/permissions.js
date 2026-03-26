// permissions.js - 权限管理页面逻辑
const axios = require('axios');

// 图标常量
const ICONS = {
    user: `<svg class="icon" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" /></svg>`,
    folder: `<svg class="icon" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15A2.25 2.25 0 0121.75 12v.75m-8.69-6.44l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z" /></svg>`,
    chevronRight: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" /></svg>`,
    chevronDown: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" /></svg>`,
    check: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>`,
    xMark: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>`,
    warning: `<svg class="icon" viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M9.401 3.003c1.155-2 4.043-2 5.197 0l7.355 12.748c1.154 2-.29 4.5-2.599 4.5H4.645c-2.309 0-3.752-2.5-2.598-4.5L9.4 3.003zM12 8.25a.75.75 0 01.75.75v3.75a.75.75 0 01-1.5 0V9a.75.75 0 01.75-.75zm0 8.25a.75.75 0 100-1.5.75.75 0 000 1.5z" clip-rule="evenodd" /></svg>`,
    success: `<svg class="icon" viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12zm13.36-1.814a.75.75 0 10-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.14-.094l3.75-5.25z" clip-rule="evenodd" /></svg>`,
    error: `<svg class="icon" viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25zm-1.72 6.97a.75.75 0 10-1.06 1.06L10.94 12l-1.72 1.72a.75.75 0 101.06 1.06L12 13.06l1.72 1.72a.75.75 0 101.06-1.06L13.06 12l1.72-1.72a.75.75 0 10-1.06-1.06L12 10.94l-1.72-1.72z" clip-rule="evenodd" /></svg>`,
    info: `<svg class="icon" viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12zm8.706-1.442c1.146-.573 2.437.463 2.126 1.706l-.709 2.836.042-.02a.75.75 0 01.67 1.34l-.04.022c-1.147.573-2.438-.463-2.127-1.706l.71-2.836-.042.02a.75.75 0 11-.671-1.34l.041-.022zM12 9a.75.75 0 100-1.5.75.75 0 000 1.5z" clip-rule="evenodd" /></svg>`
};

// 美化的确认对话框
function showConfirm(title, message, type = 'warning') {
    return new Promise((resolve) => {
        const dialog = document.createElement('div');
        dialog.className = 'confirm-dialog';
        dialog.innerHTML = `
            <div class="confirm-dialog-content">
                <div class="confirm-dialog-header">
                    <h3>
                        <span class="confirm-dialog-icon ${type}">${ICONS.warning}</span>
                        ${title}
                    </h3>
                </div>
                <div class="confirm-dialog-body">
                    ${message.replace(/\n/g, '<br>')}
                </div>
                <div class="confirm-dialog-footer">
                    <button class="btn-confirm-cancel">取消</button>
                    <button class="btn-confirm-ok">确定</button>
                </div>
            </div>
        `;

        document.body.appendChild(dialog);

        const cancelBtn = dialog.querySelector('.btn-confirm-cancel');
        const okBtn = dialog.querySelector('.btn-confirm-ok');

        const cleanup = () => {
            dialog.remove();
        };

        cancelBtn.onclick = () => {
            cleanup();
            resolve(false);
        };

        okBtn.onclick = () => {
            cleanup();
            resolve(true);
        };

        // 点击背景关闭
        dialog.onclick = (e) => {
            if (e.target === dialog) {
                cleanup();
                resolve(false);
            }
        };
    });
}

// 美化的通知对话框
function showAlert(message, type = 'success') {
    return new Promise((resolve) => {
        const iconMap = {
            success: ICONS.success,
            error: ICONS.error,
            info: ICONS.info
        };

        const titleMap = {
            success: '成功',
            error: '错误',
            info: '提示'
        };

        const dialog = document.createElement('div');
        dialog.className = 'alert-dialog';
        dialog.innerHTML = `
            <div class="alert-dialog-content">
                <div class="alert-dialog-header">
                    <h3>
                        <span class="alert-dialog-icon ${type}">${iconMap[type]}</span>
                        ${titleMap[type]}
                    </h3>
                </div>
                <div class="alert-dialog-body">
                    ${message.replace(/\n/g, '<br>')}
                </div>
                <div class="alert-dialog-footer">
                    <button class="btn-alert-ok">确定</button>
                </div>
            </div>
        `;

        document.body.appendChild(dialog);

        const okBtn = dialog.querySelector('.btn-alert-ok');

        const cleanup = () => {
            dialog.remove();
        };

        okBtn.onclick = () => {
            cleanup();
            resolve();
        };

        // 点击背景关闭
        dialog.onclick = (e) => {
            if (e.target === dialog) {
                cleanup();
                resolve();
            }
        };

        // ESC键关闭
        const handleEsc = (e) => {
            if (e.key === 'Escape') {
                cleanup();
                resolve();
                document.removeEventListener('keydown', handleEsc);
            }
        };
        document.addEventListener('keydown', handleEsc);
    });
}

// 全局变量
let token = '';
let user = null;
let serverUrl = '';
let users = [];
let folders = [];
let selectedUser = null;
let selectedFolder = null;
let currentPermissions = [];
let editingPermissionId = null;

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
        showAlert('只有管理员可以访问权限管理页面', 'error');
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

    // 加载数据
    loadUsers();
    loadFolders();
});

// 绑定事件
function bindEvents() {
    // 返回按钮
    document.getElementById('backBtn').addEventListener('click', () => {
        window.location.href = 'main.html';
    });

    // 刷新按钮
    document.getElementById('refreshUsers').addEventListener('click', loadUsers);
    document.getElementById('refreshFolders').addEventListener('click', loadFolders);

    // 添加权限
    document.getElementById('addPermissionBtn').addEventListener('click', showAddPermissionModal);
    document.getElementById('closeAddPermissionModal').addEventListener('click', hideAddPermissionModal);
    document.getElementById('cancelAddPermission').addEventListener('click', hideAddPermissionModal);
    document.getElementById('confirmAddPermission').addEventListener('click', addPermission);

    // 编辑权限
    document.getElementById('closeEditPermissionModal').addEventListener('click', hideEditPermissionModal);
    document.getElementById('cancelEditPermission').addEventListener('click', hideEditPermissionModal);
    document.getElementById('confirmEditPermission').addEventListener('click', updatePermission);
}

// 加载用户列表
async function loadUsers() {
    const userList = document.getElementById('userList');
    userList.innerHTML = '<div class="loading">加载中...</div>';

    try {
        const response = await axios.get(`${serverUrl}/api/admin/users`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.data.success) {
            users = response.data.users;
            renderUserList(users);
        }
    } catch (error) {
        console.error('加载用户失败:', error);
        userList.innerHTML = '<div class="loading">加载失败</div>';
    }
}

// 渲染用户列表
function renderUserList(users) {
    const userList = document.getElementById('userList');

    // 过滤掉管理员和超级管理员（他们拥有所有权限，无需单独分配）
    const normalUsers = users.filter(u => !u.is_admin && !u.is_super_admin);

    if (normalUsers.length === 0) {
        userList.innerHTML = '<div class="loading">暂无普通用户<br><small style="color: #999; margin-top: 10px; display: block;">管理员拥有所有文件夹的完整权限</small></div>';
        return;
    }

    userList.innerHTML = '';

    normalUsers.forEach(u => {
        const userItem = document.createElement('div');
        userItem.className = 'user-item';
        userItem.innerHTML = `
            <span class="user-icon">${ICONS.user}</span>
            <div class="user-name">
                <div>${u.display_name}</div>
                <div style="font-size: 12px; color: #999;">${u.username}</div>
            </div>
        `;

        userItem.addEventListener('click', () => selectUser(u));
        userList.appendChild(userItem);
    });
}

// 选择用户
function selectUser(u) {
    selectedUser = u;

    // 更新选中状态
    document.querySelectorAll('.user-item').forEach(item => {
        item.classList.remove('active');
    });
    event.currentTarget.classList.add('active');

    // 如果同时选择了文件夹，加载权限
    if (selectedFolder) {
        loadPermissions();
        document.getElementById('addPermissionBtn').disabled = false;
    }
}

// 加载文件夹列表
async function loadFolders() {
    const folderList = document.getElementById('folderList');
    folderList.innerHTML = '<div class="loading">加载中...</div>';

    try {
        const response = await axios.get(`${serverUrl}/api/folders`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.data.success) {
            folders = response.data.folders;
            renderFolderList(folders);
        }
    } catch (error) {
        console.error('加载文件夹失败:', error);
        folderList.innerHTML = '<div class="loading">加载失败</div>';
    }
}

// 渲染文件夹列表（树形结构）
function renderFolderList(folders) {
    const folderList = document.getElementById('folderList');

    if (folders.length === 0) {
        folderList.innerHTML = '<div class="loading">暂无文件夹</div>';
        return;
    }

    // 构建树形结构
    const tree = buildFolderTree(folders);
    folderList.innerHTML = '';
    renderFolderTreeNodes(tree, folderList, 0);
}

// 构建文件夹树形结构
function buildFolderTree(folders) {
    const map = {};
    const roots = [];

    // 创建映射
    folders.forEach(folder => {
        map[folder.id] = { ...folder, children: [] };
    });

    // 构建父子关系
    folders.forEach(folder => {
        if (folder.parent_id === null) {
            roots.push(map[folder.id]);
        } else if (map[folder.parent_id]) {
            map[folder.parent_id].children.push(map[folder.id]);
        } else {
            // 父节点不存在，作为根节点
            roots.push(map[folder.id]);
        }
    });

    return roots;
}

// 递归渲染树节点
function renderFolderTreeNodes(nodes, container, level) {
    nodes.forEach(node => {
        const folderItem = document.createElement('div');
        folderItem.className = 'folder-item';
        folderItem.style.paddingLeft = (10 + level * 20) + 'px';

        const hasChildren = node.children && node.children.length > 0;
        const expandIconContent = hasChildren ? ICONS.chevronRight : ICONS.chevronRight;
        const expandIconStyle = hasChildren ? '' : 'style="visibility:hidden;"';
        const expandIcon = `<span class="expand-icon" ${expandIconStyle}>${expandIconContent}</span>`;

        folderItem.innerHTML = `
            ${expandIcon}
            <span class="folder-icon">${ICONS.folder}</span>
            <div>
                <div>${node.name}</div>
                <div class="folder-path">${node.path}</div>
            </div>
        `;

        folderItem.dataset.folderId = node.id;
        folderItem.dataset.expanded = 'false';

        // 点击文件夹名称选择文件夹
        folderItem.addEventListener('click', (e) => {
            if (!e.target.closest('.expand-icon')) {
                selectFolder(node);
            }
        });

        // 点击展开图标展开/折叠
        if (hasChildren) {
            const expandIconEl = folderItem.querySelector('.expand-icon');
            expandIconEl.style.cursor = 'pointer';
            expandIconEl.addEventListener('click', (e) => {
                e.stopPropagation();
                toggleFolderNode(folderItem, node);
            });
        }

        container.appendChild(folderItem);

        // 如果有子文件夹，创建子容器（默认隐藏）
        if (hasChildren) {
            const childContainer = document.createElement('div');
            childContainer.className = 'folder-children';
            childContainer.style.display = 'none';
            childContainer.dataset.parentId = node.id;
            renderFolderTreeNodes(node.children, childContainer, level + 1);
            container.appendChild(childContainer);
        }
    });
}

// 展开/折叠文件夹节点
function toggleFolderNode(folderItem, node) {
    const isExpanded = folderItem.dataset.expanded === 'true';
    const childContainer = document.querySelector(`.folder-children[data-parent-id="${node.id}"]`);
    const expandIcon = folderItem.querySelector('.expand-icon');

    if (isExpanded) {
        // 折叠
        childContainer.style.display = 'none';
        expandIcon.innerHTML = ICONS.chevronRight;
        folderItem.dataset.expanded = 'false';
    } else {
        // 展开
        childContainer.style.display = 'block';
        expandIcon.innerHTML = ICONS.chevronDown;
        folderItem.dataset.expanded = 'true';
    }
}

// 选择文件夹
function selectFolder(folder) {
    selectedFolder = folder;

    // 更新选中状态
    document.querySelectorAll('.folder-item').forEach(item => {
        item.classList.remove('active');
    });
    event.currentTarget.classList.add('active');

    // 如果同时选择了用户，加载权限
    if (selectedUser) {
        loadPermissions();
        document.getElementById('addPermissionBtn').disabled = false;
    }
}

// 加载权限详情
async function loadPermissions() {
    const permissionDetails = document.getElementById('permissionDetails');
    permissionDetails.innerHTML = '<div class="loading">加载中...</div>';

    try {
        const response = await axios.get(`${serverUrl}/api/admin/permissions/${selectedFolder.id}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.data.success) {
            currentPermissions = response.data.permissions;
            renderPermissions(currentPermissions);
        }
    } catch (error) {
        console.error('加载权限失败:', error);
        permissionDetails.innerHTML = '<div class="loading">加载失败</div>';
    }
}

// 渲染权限详情
function renderPermissions(permissions) {
    const permissionDetails = document.getElementById('permissionDetails');

    // 筛选出当前选中用户的权限
    const userPermissions = permissions.filter(p => p.user_id === selectedUser.id);

    if (userPermissions.length === 0) {
        permissionDetails.innerHTML = `
            <div class="empty-state">
                <p>该用户还没有此文件夹的权限</p>
                <p style="margin-top: 10px; font-size: 14px;">点击"添加权限"按钮为用户分配权限</p>
            </div>
        `;
        return;
    }

    let html = `
        <table class="permission-table">
            <thead>
                <tr>
                    <th>用户</th>
                    <th>可查看</th>
                    <th>可上传</th>
                    <th>可创建子文件夹</th>
                    <th>操作</th>
                </tr>
            </thead>
            <tbody>
    `;

    userPermissions.forEach(perm => {
        html += `
            <tr>
                <td>${perm.display_name}</td>
                <td><span class="permission-icon ${perm.can_read ? 'granted' : 'denied'}">${perm.can_read ? ICONS.check : ICONS.xMark}</span></td>
                <td><span class="permission-icon ${perm.can_write ? 'granted' : 'denied'}">${perm.can_write ? ICONS.check : ICONS.xMark}</span></td>
                <td><span class="permission-icon ${perm.can_create_folder ? 'granted' : 'denied'}">${perm.can_create_folder ? ICONS.check : ICONS.xMark}</span></td>
                <td>
                    <div class="permission-actions">
                        <button class="btn-link" onclick="showEditPermissionModal(${perm.id}, ${perm.can_read}, ${perm.can_write}, ${perm.can_create_folder})">编辑</button>
                        <button class="btn-link btn-danger" onclick="deletePermission(${perm.id})">删除</button>
                    </div>
                </td>
            </tr>
        `;
    });

    html += `
            </tbody>
        </table>
    `;

    permissionDetails.innerHTML = html;
}

// 显示添加权限对话框
function showAddPermissionModal() {
    if (!selectedUser || !selectedFolder) {
        showAlert('请先选择用户和文件夹', 'info');
        return;
    }

    // 检查是否已有权限
    const existingPerm = currentPermissions.find(p => p.user_id === selectedUser.id);
    if (existingPerm) {
        showAlert('该用户已有此文件夹的权限，请使用编辑功能', 'info');
        return;
    }

    document.getElementById('selectedUserName').textContent = selectedUser.display_name;
    document.getElementById('selectedFolderName').textContent = selectedFolder.path;

    // 重置复选框
    document.getElementById('permCanWrite').checked = false;
    document.getElementById('permCanCreateFolder').checked = false;

    document.getElementById('addPermissionModal').style.display = 'flex';
}

// 隐藏添加权限对话框
function hideAddPermissionModal() {
    document.getElementById('addPermissionModal').style.display = 'none';
}

// 添加权限
async function addPermission() {
    const can_read = true; // 必选
    const can_write = document.getElementById('permCanWrite').checked;
    const can_create_folder = document.getElementById('permCanCreateFolder').checked;

    try {
        await axios.post(`${serverUrl}/api/admin/permissions`, {
            user_id: selectedUser.id,
            folder_id: selectedFolder.id,
            can_read: can_read,
            can_write: can_write,
            can_delete: false,
            can_create_folder: can_create_folder
        }, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        showAlert('权限添加成功！', 'success');
        hideAddPermissionModal();
        loadPermissions();

    } catch (error) {
        console.error('添加权限失败:', error);
        showAlert('添加权限失败: ' + (error.response?.data?.error || error.message), 'error');
    }
}

// 显示编辑权限对话框
function showEditPermissionModal(permId, canRead, canWrite, canCreateFolder) {
    editingPermissionId = permId;

    document.getElementById('editPermCanWrite').checked = canWrite;
    document.getElementById('editPermCanCreateFolder').checked = canCreateFolder;

    document.getElementById('editPermissionModal').style.display = 'flex';
}

// 隐藏编辑权限对话框
function hideEditPermissionModal() {
    document.getElementById('editPermissionModal').style.display = 'none';
    editingPermissionId = null;
}

// 更新权限
async function updatePermission() {
    const can_read = true; // 必选
    const can_write = document.getElementById('editPermCanWrite').checked;
    const can_create_folder = document.getElementById('editPermCanCreateFolder').checked;

    try {
        await axios.put(`${serverUrl}/api/admin/permissions/${editingPermissionId}`, {
            can_read: can_read,
            can_write: can_write,
            can_delete: false,
            can_create_folder: can_create_folder
        }, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        showAlert('权限更新成功！', 'success');
        hideEditPermissionModal();
        loadPermissions();

    } catch (error) {
        console.error('更新权限失败:', error);
        showAlert('更新权限失败: ' + (error.response?.data?.error || error.message), 'error');
    }
}

// 删除权限
async function deletePermission(permId) {
    const confirmed = await showConfirm('删除权限', '确定要删除这个权限吗？', 'danger');
    if (!confirmed) {
        return;
    }

    try {
        await axios.delete(`${serverUrl}/api/admin/permissions/${permId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        showAlert('权限删除成功！', 'success');
        loadPermissions();

    } catch (error) {
        console.error('删除权限失败:', error);
        showAlert('删除权限失败: ' + (error.response?.data?.error || error.message), 'error');
    }
}
