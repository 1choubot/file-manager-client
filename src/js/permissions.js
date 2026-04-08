const axios = require('axios');

const appCommon = window.appCommon || {};

const ICONS = {
    user: `<svg class="icon" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" /></svg>`,
    folder: `<svg class="icon" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15A2.25 2.25 0 0121.75 12v.75m-8.69-6.44l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z" /></svg>`,
    chevronRight: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" /></svg>`,
    chevronDown: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" /></svg>`,
    check: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>`,
    xMark: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>`
};

let token = '';
let user = null;
let serverUrl = '';
let users = [];
let folders = [];
let selectedUser = null;
let selectedFolder = null;
let currentPermissions = [];
let currentEffectivePermissions = [];
let editingPermissionId = null;
let expandedDepartmentGroups = new Set();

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

function showConfirm(title, message, type = 'warning') {
    if (appCommon.showConfirm) {
        return appCommon.showConfirm(title, message, type);
    }

    return Promise.resolve(window.confirm(message));
}

function isSystemAdmin() {
    if (appCommon.isSystemAdmin) {
        return appCommon.isSystemAdmin(user);
    }

    return Boolean(user && user.is_system_admin);
}

function isGeneralManager() {
    if (appCommon.isGeneralManager) {
        return appCommon.isGeneralManager(user);
    }

    return Boolean(user && user.is_super_admin && !user.is_system_admin);
}

function isNormalAdmin() {
    if (appCommon.isNormalAdmin) {
        return appCommon.isNormalAdmin(user);
    }

    return Boolean(user && user.is_admin && !user.is_super_admin && !user.is_system_admin);
}

function isSuperAdmin() {
    return isGeneralManager();
}

function canManagePermissions() {
    if (appCommon.canManagePermissions) {
        return appCommon.canManagePermissions(user);
    }

    return isGeneralManager() || isNormalAdmin();
}

function canAssignCreateFolderPermission() {
    return false;
}

function updateScopeHint() {
    const hint = document.getElementById('scopeHint');
    if (!hint) {
        return;
    }

    hint.textContent = isGeneralManager()
        ? '总经理可查看全部部门员工和全部文件夹，并分配查看/上传权限；手动创建子文件夹能力仅总经理本人使用。'
        : '普通管理员仅可管理本部门员工和本部门文件夹权限，只能分配查看/上传权限。';
}

function updateCreateFolderOptionVisibility() {
    const display = canAssignCreateFolderPermission() ? 'flex' : 'none';
    document.getElementById('permCanCreateFolderGroup').style.display = display;
    document.getElementById('editPermCanCreateFolderGroup').style.display = display;

    if (!canAssignCreateFolderPermission()) {
        document.getElementById('permCanCreateFolder').checked = false;
        document.getElementById('editPermCanCreateFolder').checked = false;
    }
}

function updateAddPermissionButton() {
    document.getElementById('addPermissionBtn').disabled = !(selectedUser && selectedFolder && isSameDepartmentSelection());
}

function renderSelectionPlaceholder(message = '请选择用户和文件夹') {
    const permissionDetails = document.getElementById('permissionDetails');
    permissionDetails.innerHTML = `
        <div class="empty-state">
            <p>${escapeHtml(message)}</p>
        </div>
    `;
}

function findFolderById(folderId) {
    return folders.find((folder) => Number(folder.id) === Number(folderId)) || null;
}

function getFolderDepartmentId(folderOrId) {
    const folder = typeof folderOrId === 'object' ? folderOrId : findFolderById(folderOrId);
    if (!folder) {
        return null;
    }

    if (folder.department_id !== null && folder.department_id !== undefined) {
        return Number(folder.department_id);
    }

    if (folder.parent_id === null || folder.parent_id === undefined) {
        return null;
    }

    return getFolderDepartmentId(folder.parent_id);
}

function getSelectedUserDepartmentId() {
    if (!selectedUser || selectedUser.department_id === null || selectedUser.department_id === undefined) {
        return null;
    }

    return Number(selectedUser.department_id);
}

function getSelectedFolderDepartmentId() {
    if (!selectedFolder) {
        return null;
    }

    return getFolderDepartmentId(selectedFolder);
}

function isSameDepartmentSelection() {
    const userDepartmentId = getSelectedUserDepartmentId();
    const folderDepartmentId = getSelectedFolderDepartmentId();

    if (!selectedUser || !selectedFolder || !userDepartmentId || !folderDepartmentId) {
        return false;
    }

    return userDepartmentId === folderDepartmentId;
}

function getDirectPermissionForSelectedUser() {
    return currentPermissions.find((permission) => Number(permission.user_id) === Number(selectedUser.id)) || null;
}

function getEffectivePermissionForSelectedUser() {
    return currentEffectivePermissions.find((permission) => Number(permission.user_id) === Number(selectedUser.id)) || null;
}

function renderPermissionSummary() {
    const userDepartmentName = selectedUser && selectedUser.department_name
        ? selectedUser.department_name
        : '未分配部门';

    return `
        <div class="selection-summary">
            <div><strong>当前用户：</strong>${escapeHtml(selectedUser.display_name)}（${escapeHtml(userDepartmentName)}）</div>
            <div><strong>当前文件夹：</strong>${escapeHtml(selectedFolder.path || selectedFolder.name || '')}</div>
        </div>
    `;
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
        const accessUser = await appCommon.ensurePageAccess({ permissionManagerOnly: true });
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
                if (!canManagePermissions() || isSystemAdmin()) {
                    if (appCommon.redirectToHome) {
                        appCommon.redirectToHome(user);
                    } else {
                        window.location.href = 'main.html';
                    }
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

    updateScopeHint();
    updateCreateFolderOptionVisibility();
    bindEvents();
    await refreshPageData();
});

function bindEvents() {
    document.getElementById('backBtn').addEventListener('click', () => {
        window.location.href = 'main.html';
    });

    document.getElementById('refreshUsers').addEventListener('click', refreshPageData);
    document.getElementById('refreshFolders').addEventListener('click', refreshPageData);

    document.getElementById('addPermissionBtn').addEventListener('click', showAddPermissionModal);
    document.getElementById('closeAddPermissionModal').addEventListener('click', hideAddPermissionModal);
    document.getElementById('cancelAddPermission').addEventListener('click', hideAddPermissionModal);
    document.getElementById('confirmAddPermission').addEventListener('click', addPermission);

    document.getElementById('closeEditPermissionModal').addEventListener('click', hideEditPermissionModal);
    document.getElementById('cancelEditPermission').addEventListener('click', hideEditPermissionModal);
    document.getElementById('confirmEditPermission').addEventListener('click', updatePermission);
}

async function refreshPageData() {
    const previousUserId = selectedUser ? Number(selectedUser.id) : null;
    const previousFolderId = selectedFolder ? Number(selectedFolder.id) : null;

    await loadAssignableUsers(previousUserId);
    await loadFolders(previousFolderId);

    if (selectedUser && selectedFolder) {
        await loadPermissions();
    } else if (selectedUser && !selectedFolder) {
        currentPermissions = [];
        currentEffectivePermissions = [];
        renderSelectionPlaceholder('请选择文件夹后查看权限详情');
    } else if (!selectedUser && selectedFolder) {
        currentPermissions = [];
        currentEffectivePermissions = [];
        renderSelectionPlaceholder('请选择用户后查看权限详情');
    } else {
        currentPermissions = [];
        currentEffectivePermissions = [];
        renderSelectionPlaceholder('请选择用户和文件夹');
    }

    updateAddPermissionButton();
}

async function loadAssignableUsers(selectedUserId = null) {
    const userList = document.getElementById('userList');
    userList.innerHTML = '<div class="loading">加载中...</div>';

    try {
        const response = await axios.get(`${serverUrl}/api/admin/permission-users`, {
            headers: { Authorization: `Bearer ${token}` }
        });

        users = response.data.users || [];
        selectedUser = users.find((item) => Number(item.id) === Number(selectedUserId)) || null;
        renderUserList(users);
    } catch (error) {
        console.error('加载可分配用户失败:', error);
        selectedUser = null;
        userList.innerHTML = '<div class="loading">加载失败</div>';
        await showAlert('加载可分配用户失败: ' + (error.response?.data?.error || error.message), 'error');
    }
}

function renderUserList(userItems) {
    const userList = document.getElementById('userList');

    if (!userItems.length) {
        userList.innerHTML = `<div class="loading">${isSuperAdmin() ? '暂无可分配员工' : '本部门暂无可分配员工'}</div>`;
        return;
    }

    userList.innerHTML = '';
    const userGroups = buildUserGroups(userItems);
    ensureSelectedUserGroupExpanded();

    userGroups.forEach((group) => {
        const groupSection = document.createElement('section');
        groupSection.className = 'user-group';
        if (expandedDepartmentGroups.has(group.key)) {
            groupSection.classList.add('expanded');
        }

        const header = document.createElement('div');
        header.className = 'user-group-header';
        header.innerHTML = `
            <div class="user-group-label">
                <span class="user-group-toggle">${expandedDepartmentGroups.has(group.key) ? ICONS.chevronDown : ICONS.chevronRight}</span>
                <span class="user-group-title">${escapeHtml(group.name)}</span>
            </div>
            <span class="user-group-count">${group.users.length}</span>
        `;
        header.addEventListener('click', () => toggleUserGroup(group.key));
        groupSection.appendChild(header);

        const itemsContainer = document.createElement('div');
        itemsContainer.className = 'user-group-items';
        if (!expandedDepartmentGroups.has(group.key)) {
            itemsContainer.style.display = 'none';
        }

        group.users.forEach((item) => {
            const userItem = document.createElement('div');
            userItem.className = 'user-item';
            if (selectedUser && Number(selectedUser.id) === Number(item.id)) {
                userItem.classList.add('active');
            }

            userItem.innerHTML = `
                <span class="user-icon">${ICONS.user}</span>
                <div class="user-name">
                    <div>${escapeHtml(item.display_name)}</div>
                    <div class="user-secondary">${escapeHtml(item.username)}</div>
                </div>
            `;

            userItem.addEventListener('click', () => {
                selectUser(item, userItem);
            });
            itemsContainer.appendChild(userItem);
        });

        groupSection.appendChild(itemsContainer);
        userList.appendChild(groupSection);
    });
}

function buildUserGroups(userItems) {
    const departmentMap = new Map();

    userItems.forEach((item) => {
        const groupKey = getUserGroupKey(item);
        if (!departmentMap.has(groupKey)) {
            departmentMap.set(groupKey, {
                key: groupKey,
                name: item.department_name || '未分配部门',
                users: []
            });
        }

        departmentMap.get(groupKey).users.push(item);
    });

    return Array.from(departmentMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
}

function getUserGroupKey(userItem) {
    return userItem.department_id ? `department-${Number(userItem.department_id)}` : `ungrouped-${userItem.id}`;
}

function ensureSelectedUserGroupExpanded() {
    if (!selectedUser) {
        return;
    }

    expandedDepartmentGroups.add(getUserGroupKey(selectedUser));
}

function toggleUserGroup(groupKey) {
    if (expandedDepartmentGroups.has(groupKey)) {
        expandedDepartmentGroups.delete(groupKey);
    } else {
        expandedDepartmentGroups.add(groupKey);
    }

    renderUserList(users);
}

async function selectUser(targetUser, userItem) {
    selectedUser = targetUser;

    document.querySelectorAll('.user-item').forEach((item) => {
        item.classList.remove('active');
    });
    userItem.classList.add('active');

    updateAddPermissionButton();
    if (selectedFolder) {
        await loadPermissions();
    } else {
        renderSelectionPlaceholder('请选择文件夹后查看权限详情');
    }
}

async function loadFolders(selectedFolderId = null) {
    const folderList = document.getElementById('folderList');
    folderList.innerHTML = '<div class="loading">加载中...</div>';

    try {
        const response = await axios.get(`${serverUrl}/api/folders`, {
            headers: { Authorization: `Bearer ${token}` }
        });

        folders = response.data.folders || [];
        selectedFolder = findFolderById(selectedFolderId);
        renderFolderList(folders);
    } catch (error) {
        console.error('加载文件夹失败:', error);
        selectedFolder = null;
        folderList.innerHTML = '<div class="loading">加载失败</div>';
        await showAlert('加载文件夹失败: ' + (error.response?.data?.error || error.message), 'error');
    }
}

function renderFolderList(folderItems) {
    const folderList = document.getElementById('folderList');

    if (!folderItems.length) {
        folderList.innerHTML = '<div class="loading">暂无文件夹</div>';
        return;
    }

    const tree = buildFolderTree(folderItems);
    folderList.innerHTML = '';
    renderFolderTreeNodes(tree, folderList, 0);
}

function buildFolderTree(folderItems) {
    const map = {};
    const roots = [];

    folderItems.forEach((folder) => {
        map[folder.id] = { ...folder, children: [] };
    });

    folderItems.forEach((folder) => {
        if (folder.parent_id === null) {
            roots.push(map[folder.id]);
        } else if (map[folder.parent_id]) {
            map[folder.parent_id].children.push(map[folder.id]);
        } else {
            roots.push(map[folder.id]);
        }
    });

    return roots;
}

function renderFolderTreeNodes(nodes, container, level) {
    nodes.forEach((node) => {
        const folderItem = document.createElement('div');
        folderItem.className = 'folder-item';
        folderItem.style.paddingLeft = (10 + level * 20) + 'px';
        if (selectedFolder && Number(selectedFolder.id) === Number(node.id)) {
            folderItem.classList.add('active');
        }

        const hasChildren = node.children && node.children.length > 0;
        const expandIcon = `<span class="expand-icon" ${hasChildren ? '' : 'style="visibility:hidden;"'}>${ICONS.chevronRight}</span>`;

        folderItem.innerHTML = `
            ${expandIcon}
            <span class="folder-icon">${ICONS.folder}</span>
            <div>
                <div>${escapeHtml(node.name)}</div>
                <div class="folder-path">${escapeHtml(node.path)}</div>
            </div>
        `;

        folderItem.dataset.expanded = 'false';
        folderItem.addEventListener('click', (event) => {
            if (!event.target.closest('.expand-icon')) {
                selectFolder(node, folderItem);
            }
        });

        if (hasChildren) {
            const expandIconEl = folderItem.querySelector('.expand-icon');
            expandIconEl.style.cursor = 'pointer';
            expandIconEl.addEventListener('click', (event) => {
                event.stopPropagation();
                toggleFolderNode(folderItem, node);
            });
        }

        container.appendChild(folderItem);

        if (hasChildren) {
            const childContainer = document.createElement('div');
            childContainer.className = 'folder-children';
            childContainer.style.display = 'none';
            childContainer.dataset.parentId = node.id;
            renderFolderTreeNodes(node.children, childContainer, level + 1);
            container.appendChild(childContainer);

            if (selectedFolder && Number(selectedFolder.id) === Number(node.id)) {
                childContainer.style.display = 'block';
                folderItem.dataset.expanded = 'true';
                folderItem.querySelector('.expand-icon').innerHTML = ICONS.chevronDown;
            }
        }
    });
}

function toggleFolderNode(folderItem, node) {
    const isExpanded = folderItem.dataset.expanded === 'true';
    const childContainer = document.querySelector(`.folder-children[data-parent-id="${node.id}"]`);
    const expandIcon = folderItem.querySelector('.expand-icon');

    if (!childContainer || !expandIcon) {
        return;
    }

    if (isExpanded) {
        childContainer.style.display = 'none';
        expandIcon.innerHTML = ICONS.chevronRight;
        folderItem.dataset.expanded = 'false';
    } else {
        childContainer.style.display = 'block';
        expandIcon.innerHTML = ICONS.chevronDown;
        folderItem.dataset.expanded = 'true';
    }
}

async function selectFolder(folder, folderItem) {
    selectedFolder = folder;

    document.querySelectorAll('.folder-item').forEach((item) => {
        item.classList.remove('active');
    });
    folderItem.classList.add('active');

    updateAddPermissionButton();
    if (selectedUser) {
        await loadPermissions();
    } else {
        renderSelectionPlaceholder('请选择用户后查看权限详情');
    }
}

async function loadPermissions() {
    const permissionDetails = document.getElementById('permissionDetails');
    if (!selectedFolder) {
        renderSelectionPlaceholder('请选择文件夹后查看权限详情');
        return;
    }

    if (!selectedUser) {
        renderSelectionPlaceholder('请选择用户后查看权限详情');
        return;
    }

    if (!isSameDepartmentSelection()) {
        currentPermissions = [];
        currentEffectivePermissions = [];
        renderPermissions();
        return;
    }

    permissionDetails.innerHTML = '<div class="loading">加载中...</div>';

    try {
        const response = await axios.get(`${serverUrl}/api/admin/permissions/${selectedFolder.id}`, {
            headers: { Authorization: `Bearer ${token}` }
        });

        currentPermissions = response.data.permissions || [];
        currentEffectivePermissions = response.data.effective_permissions || [];
        renderPermissions();
    } catch (error) {
        console.error('加载权限失败:', error);
        currentPermissions = [];
        currentEffectivePermissions = [];
        permissionDetails.innerHTML = '<div class="loading">加载失败</div>';
        await showAlert('加载权限失败: ' + (error.response?.data?.error || error.message), 'error');
    }
}

function renderPermissions() {
    const permissionDetails = document.getElementById('permissionDetails');

    if (!selectedUser || !selectedFolder) {
        renderSelectionPlaceholder('请选择用户和文件夹');
        return;
    }

    const summaryHtml = renderPermissionSummary();

    if (!isSameDepartmentSelection()) {
        permissionDetails.innerHTML = `
            ${summaryHtml}
            <div class="empty-state permission-warning">
                <p>当前所选用户与文件夹不属于同一部门，不能在此节点分配权限。</p>
                <p style="margin-top: 10px; font-size: 14px;">请重新选择同部门的用户和文件夹。</p>
            </div>
        `;
        return;
    }

    const directPermission = getDirectPermissionForSelectedUser();
    const effectivePermission = getEffectivePermissionForSelectedUser();
    if (!effectivePermission) {
        permissionDetails.innerHTML = `
            ${summaryHtml}
            <div class="empty-state">
                <p>该用户当前节点没有可生效的文件夹权限</p>
                <p style="margin-top: 10px; font-size: 14px;">可以点击“添加权限”为当前文件夹单独分配权限。</p>
            </div>
        `;
        return;
    }

    const showCreateFolderColumn = canAssignCreateFolderPermission();
    const activePermission = directPermission || effectivePermission;
    const isInheritedOnly = !directPermission && Boolean(effectivePermission.is_inherited);
    const statusLabel = isInheritedOnly ? '继承生效' : '直接分配';
    const statusClass = isInheritedOnly ? 'status-inherited' : 'status-direct';
    const directPermissionId = directPermission ? directPermission.id : effectivePermission.permission_id;
    const sourceText = isInheritedOnly
        ? escapeHtml(effectivePermission.source_folder_path || '上级文件夹')
        : '当前节点';
    const operationHtml = isInheritedOnly
        ? '<div class="permission-actions"><span class="action-placeholder">继承权限不可直接编辑或删除</span></div>'
        : `<div class="permission-actions">
                <button class="btn-link" onclick="showEditPermissionModal(${directPermissionId}, ${activePermission.can_write ? 1 : 0}, ${activePermission.can_create_folder ? 1 : 0})">编辑</button>
                <button class="btn-link btn-danger" onclick="deletePermission(${directPermissionId})">删除</button>
            </div>`;

    let html = `
        ${summaryHtml}
        <table class="permission-table">
            <thead>
                <tr>
                    <th>用户</th>
                    <th>状态</th>
                    <th>来源</th>
                    <th>可查看</th>
                    <th>可上传</th>
                    ${showCreateFolderColumn ? '<th>可创建子文件夹</th>' : ''}
                    <th>操作</th>
                </tr>
            </thead>
            <tbody>
    `;

    html += `
        <tr>
            <td>${escapeHtml(selectedUser.display_name)}</td>
            <td><span class="permission-status-badge ${statusClass}">${statusLabel}</span></td>
            <td>
                <div class="permission-origin">${sourceText}</div>
                ${isInheritedOnly ? '<div class="permission-note">如需在当前节点单独配置，可点击“添加权限”。</div>' : ''}
            </td>
            <td><span class="permission-icon granted">${ICONS.check}</span></td>
            <td><span class="permission-icon ${activePermission.can_write ? 'granted' : 'denied'}">${activePermission.can_write ? ICONS.check : ICONS.xMark}</span></td>
            ${showCreateFolderColumn ? `<td><span class="permission-icon ${activePermission.can_create_folder ? 'granted' : 'denied'}">${activePermission.can_create_folder ? ICONS.check : ICONS.xMark}</span></td>` : ''}
            <td>${operationHtml}</td>
        </tr>
    `;

    html += `
            </tbody>
        </table>
    `;

    permissionDetails.innerHTML = html;
}

function showAddPermissionModal() {
    if (!selectedUser || !selectedFolder) {
        showAlert('请先选择用户和文件夹', 'info');
        return;
    }

    if (!isSameDepartmentSelection()) {
        showAlert('当前所选用户与文件夹不属于同一部门，不能分配权限', 'info');
        return;
    }

    const existingPermission = currentPermissions.find((permission) => Number(permission.user_id) === Number(selectedUser.id));
    if (existingPermission) {
        showAlert('该用户已有此文件夹的权限，请使用编辑功能', 'info');
        return;
    }

    document.getElementById('selectedUserName').textContent = selectedUser.display_name;
    document.getElementById('selectedFolderName').textContent = selectedFolder.path;
    document.getElementById('permCanWrite').checked = false;
    document.getElementById('permCanCreateFolder').checked = false;
    document.getElementById('addPermissionModal').style.display = 'flex';
}

function hideAddPermissionModal() {
    document.getElementById('addPermissionModal').style.display = 'none';
}

async function addPermission() {
    const payload = {
        user_id: selectedUser.id,
        folder_id: selectedFolder.id,
        can_write: document.getElementById('permCanWrite').checked,
        can_create_folder: false
    };

    try {
        await axios.post(`${serverUrl}/api/admin/permissions`, payload, {
            headers: { Authorization: `Bearer ${token}` }
        });

        await showAlert('权限添加成功！', 'success');
        hideAddPermissionModal();
        await loadPermissions();
    } catch (error) {
        console.error('添加权限失败:', error);
        await showAlert('添加权限失败: ' + (error.response?.data?.error || error.message), 'error');
    }
}

function showEditPermissionModal(permissionId, canWrite, canCreateFolder) {
    editingPermissionId = permissionId;
    document.getElementById('editPermCanWrite').checked = Boolean(canWrite);
    document.getElementById('editPermCanCreateFolder').checked = Boolean(canCreateFolder) && canAssignCreateFolderPermission();
    document.getElementById('editPermissionModal').style.display = 'flex';
}

function hideEditPermissionModal() {
    document.getElementById('editPermissionModal').style.display = 'none';
    editingPermissionId = null;
}

async function updatePermission() {
    const payload = {
        can_write: document.getElementById('editPermCanWrite').checked,
        can_create_folder: false
    };

    try {
        await axios.put(`${serverUrl}/api/admin/permissions/${editingPermissionId}`, payload, {
            headers: { Authorization: `Bearer ${token}` }
        });

        await showAlert('权限更新成功！', 'success');
        hideEditPermissionModal();
        await loadPermissions();
    } catch (error) {
        console.error('更新权限失败:', error);
        await showAlert('更新权限失败: ' + (error.response?.data?.error || error.message), 'error');
    }
}

async function deletePermission(permissionId) {
    const confirmed = await showConfirm('删除权限', '确定要删除这个权限吗？', 'warning');
    if (!confirmed) {
        return;
    }

    try {
        await axios.delete(`${serverUrl}/api/admin/permissions/${permissionId}`, {
            headers: { Authorization: `Bearer ${token}` }
        });

        await showAlert('权限删除成功！', 'success');
        await loadPermissions();
    } catch (error) {
        console.error('删除权限失败:', error);
        await showAlert('删除权限失败: ' + (error.response?.data?.error || error.message), 'error');
    }
}
