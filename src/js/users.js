const axios = require('axios');

const appCommon = window.appCommon || {};

const ICONS = {
    chevronRight: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" /></svg>`,
    chevronDown: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" /></svg>`,
    edit: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" /></svg>`,
    key: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z" /></svg>`,
    trash: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" /></svg>`
};

const ROLE_LABELS = {
    system_admin: '系统管理员',
    general_manager: '总经理',
    normal_admin: '普通管理员',
    employee: '员工'
};

let token = '';
let user = null;
let serverUrl = '';
let users = [];
let departments = [];
let editingUserId = null;
let changingPasswordUserId = null;
let expandedUserGroups = new Set(['system-accounts']);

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
    await refreshPageData();
});

function bindEvents() {
    document.getElementById('backBtn').addEventListener('click', () => {
        window.location.href = appCommon.getHomePage ? appCommon.getHomePage(user) : 'admin-home.html';
    });

    document.getElementById('refreshBtn').addEventListener('click', refreshPageData);

    document.getElementById('addUserBtn').addEventListener('click', showAddUserModal);
    document.getElementById('closeAddUserModal').addEventListener('click', hideAddUserModal);
    document.getElementById('cancelAddUser').addEventListener('click', hideAddUserModal);
    document.getElementById('confirmAddUser').addEventListener('click', addUser);

    document.getElementById('closeEditUserModal').addEventListener('click', hideEditUserModal);
    document.getElementById('cancelEditUser').addEventListener('click', hideEditUserModal);
    document.getElementById('confirmEditUser').addEventListener('click', updateUser);

    document.getElementById('closeChangePasswordModal').addEventListener('click', hideChangePasswordModal);
    document.getElementById('cancelChangePassword').addEventListener('click', hideChangePasswordModal);
    document.getElementById('confirmChangePassword').addEventListener('click', changePassword);

    document.getElementById('newRoleType').addEventListener('change', () => updateRoleFormState('new'));
    document.getElementById('editRoleType').addEventListener('change', () => updateRoleFormState('edit'));
}

async function refreshPageData() {
    await loadDepartments();
    await loadUsers();
}

function getUserRoleType(userItem) {
    if (userItem.is_system_admin) {
        return 'system_admin';
    }

    if (userItem.is_super_admin) {
        return 'general_manager';
    }

    if (userItem.is_admin) {
        return 'normal_admin';
    }

    return 'employee';
}

function getRoleBadge(userItem) {
    const roleType = getUserRoleType(userItem);
    return `<span class="role-badge role-${roleType.replace(/_/g, '-')}">${ROLE_LABELS[roleType] || '员工'}</span>`;
}

function isProtectedSystemAccount(userItem) {
    const roleType = getUserRoleType(userItem);
    return roleType === 'system_admin' || roleType === 'general_manager';
}

function canEditManagedUser(userItem) {
    return !isProtectedSystemAccount(userItem);
}

function canChangePasswordForUser(userItem) {
    return canEditManagedUser(userItem) || Number(userItem.id) === Number(user.id);
}

function canDeleteManagedUser(userItem) {
    return canEditManagedUser(userItem) && Number(userItem.id) !== Number(user.id);
}

function roleNeedsDepartment(roleType) {
    return roleType === 'employee' || roleType === 'normal_admin';
}

function renderRoleOptions(selectElement, allowedRoles, selectedRole) {
    if (!selectElement) {
        return;
    }

    const options = allowedRoles.map((roleType) => {
        const selected = roleType === selectedRole ? ' selected' : '';
        return `<option value="${roleType}"${selected}>${appCommon.escapeHtml(ROLE_LABELS[roleType] || roleType)}</option>`;
    });

    selectElement.innerHTML = options.join('');
}

function updateRoleFormState(prefix, selectedDepartmentId = null) {
    const roleType = document.getElementById(`${prefix}RoleType`).value;
    const departmentGroup = document.getElementById(`${prefix}DepartmentGroup`);
    const departmentSelect = document.getElementById(`${prefix}DepartmentId`);
    const departmentHint = document.getElementById(`${prefix}DepartmentHint`);
    const shouldRequireDepartment = roleNeedsDepartment(roleType);

    departmentGroup.style.display = shouldRequireDepartment ? 'block' : 'none';
    departmentSelect.disabled = !shouldRequireDepartment;

    if (shouldRequireDepartment) {
        renderDepartmentOptions(departmentSelect, selectedDepartmentId);
        departmentHint.textContent = prefix === 'new'
            ? '普通管理员和员工必须指定所属部门。'
            : '普通管理员和员工必须保留所属部门。';
    } else {
        departmentSelect.value = '';
        departmentHint.textContent = '系统管理员和总经理账号不设置部门。';
    }
}

async function loadDepartments() {
    try {
        const response = await axios.get(`${serverUrl}/api/departments`, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        departments = response.data.departments || [];
        renderDepartmentOptions(document.getElementById('newDepartmentId'));
        renderDepartmentOptions(document.getElementById('editDepartmentId'));
    } catch (error) {
        console.error('加载部门失败:', error);
        await appCommon.showAlert('加载部门失败: ' + (error.response?.data?.error || error.message), 'error');
    }
}

function renderDepartmentOptions(selectElement, selectedId = null) {
    if (!selectElement) {
        return;
    }

    const options = ['<option value="">请选择部门</option>'];
    departments.forEach((department) => {
        const selected = Number(selectedId) === Number(department.id) ? ' selected' : '';
        options.push(`<option value="${department.id}"${selected}>${appCommon.escapeHtml(department.name)}</option>`);
    });

    selectElement.innerHTML = options.join('');
}

async function loadUsers() {
    const groupsContainer = document.getElementById('userGroups');
    groupsContainer.innerHTML = '<div class="loading">加载中...</div>';

    try {
        const response = await axios.get(`${serverUrl}/api/admin/users`, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        if (response.data.success) {
            users = response.data.users || [];
            renderUsers(users);
        }
    } catch (error) {
        console.error('加载用户失败:', error);
        groupsContainer.innerHTML = '<div class="loading">加载失败</div>';
        await appCommon.showAlert('加载用户失败: ' + (error.response?.data?.error || error.message), 'error');
    }
}

function buildUserGroups(userList) {
    const systemAccounts = [];
    const departmentMap = new Map();
    const departmentOrder = new Map(departments.map((department, index) => [Number(department.id), index]));

    userList.forEach((userItem) => {
        const roleType = getUserRoleType(userItem);
        const isSystemScoped = roleType === 'system_admin' || roleType === 'general_manager' || !userItem.department_id;

        if (isSystemScoped) {
            systemAccounts.push(userItem);
            return;
        }

        const groupKey = Number(userItem.department_id);
        if (!departmentMap.has(groupKey)) {
            departmentMap.set(groupKey, {
                id: groupKey,
                name: userItem.department_name || '未命名部门',
                users: []
            });
        }

        departmentMap.get(groupKey).users.push(userItem);
    });

    systemAccounts.sort(sortUsersByName);
    const departmentGroups = Array.from(departmentMap.values())
        .sort((a, b) => {
            const left = departmentOrder.has(a.id) ? departmentOrder.get(a.id) : Number.MAX_SAFE_INTEGER;
            const right = departmentOrder.has(b.id) ? departmentOrder.get(b.id) : Number.MAX_SAFE_INTEGER;
            if (left !== right) {
                return left - right;
            }
            return a.name.localeCompare(b.name, 'zh-CN');
        })
        .map((group) => ({
            ...group,
            users: group.users.sort(sortUsersByName)
        }));

    const groups = [];
    if (systemAccounts.length) {
        groups.push({
            id: 'system-accounts',
            name: '系统账号',
            description: '总经理 / 系统管理员',
            isSystemGroup: true,
            users: systemAccounts
        });
    }

    departmentGroups.forEach((group) => {
        groups.push({
            id: `department-${group.id}`,
            name: group.name,
            description: '部门人员',
            isSystemGroup: false,
            users: group.users
        });
    });

    return groups;
}

function sortUsersByName(left, right) {
    return `${left.display_name || ''}${left.username || ''}`.localeCompare(
        `${right.display_name || ''}${right.username || ''}`,
        'zh-CN'
    );
}

function renderUsers(userList) {
    const groupsContainer = document.getElementById('userGroups');

    if (!userList.length) {
        groupsContainer.innerHTML = '<div class="loading">暂无用户</div>';
        return;
    }

    const groups = buildUserGroups(userList);
    const html = groups.map((group) => renderUserGroup(group)).join('');
    groupsContainer.innerHTML = html;

    document.querySelectorAll('.user-group-toggle-btn').forEach((button) => {
        button.addEventListener('click', () => {
            toggleUserGroup(button.dataset.groupId);
        });
    });
}

function renderUserGroup(group) {
    const isExpanded = expandedUserGroups.has(group.id);
    const rows = group.users.map((userItem, index) => renderUserRow(userItem, index + 1)).join('');
    const sectionClassName = [
        'user-group',
        group.isSystemGroup ? 'system-group' : '',
        isExpanded ? 'expanded' : ''
    ].filter(Boolean).join(' ');

    return `
        <section class="${sectionClassName}">
            <button type="button" class="user-group-toggle-btn" data-group-id="${appCommon.escapeHtml(group.id)}" aria-expanded="${isExpanded ? 'true' : 'false'}">
                <div class="user-group-label">
                    <span class="user-group-toggle">${isExpanded ? ICONS.chevronDown : ICONS.chevronRight}</span>
                    <div class="user-group-text">
                        <span class="user-group-title">${appCommon.escapeHtml(group.name)}</span>
                        <span class="group-description">${appCommon.escapeHtml(group.description || '')}</span>
                    </div>
                </div>
                <span class="group-count">${group.users.length} 人</span>
            </button>
            <div class="user-group-content">
                <div class="user-group-content-inner">
                    <div class="user-table-wrap">
                        <table class="user-table">
                            <thead>
                                <tr>
                                    <th>序号</th>
                                    <th>用户名</th>
                                    <th>显示名</th>
                                    <th>角色</th>
                                    <th>所属部门</th>
                                    <th>创建时间</th>
                                    <th>操作</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${rows}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </section>
    `;
}

function toggleUserGroup(groupId) {
    if (!groupId) {
        return;
    }

    if (expandedUserGroups.has(groupId)) {
        expandedUserGroups.delete(groupId);
    } else {
        expandedUserGroups.add(groupId);
    }

    renderUsers(users);
}

function renderUserRow(userItem, index) {
    const isCurrentUser = Number(userItem.id) === Number(user.id);
    const departmentName = userItem.department_name || '系统域';
    const actionItems = [];

    if (canEditManagedUser(userItem)) {
        actionItems.push(`<button class="btn-link" onclick="showEditUserModal(${userItem.id})" title="编辑">${ICONS.edit}</button>`);
    }

    if (canChangePasswordForUser(userItem)) {
        actionItems.push(`<button class="btn-link" onclick="showChangePasswordModal(${userItem.id})" title="修改密码">${ICONS.key}</button>`);
    }

    if (canDeleteManagedUser(userItem)) {
        actionItems.push(`<button class="btn-link btn-danger" onclick="deleteUser(${userItem.id})" title="删除">${ICONS.trash}</button>`);
    }

    if (isCurrentUser) {
        actionItems.push('<span class="action-placeholder">当前账号</span>');
    } else if (isProtectedSystemAccount(userItem)) {
        actionItems.push('<span class="action-placeholder">系统账号只读</span>');
    }

    return `
        <tr>
            <td>${index}</td>
            <td>
                <div class="user-primary">
                    <span>${appCommon.escapeHtml(userItem.username)}</span>
                    ${isCurrentUser ? '<span class="current-user-tag">当前账号</span>' : ''}
                </div>
            </td>
            <td>${appCommon.escapeHtml(userItem.display_name)}</td>
            <td>${getRoleBadge(userItem)}</td>
            <td>${appCommon.escapeHtml(departmentName)}</td>
            <td>${appCommon.escapeHtml(userItem.created_at || '')}</td>
            <td>
                <div class="action-buttons">
                    ${actionItems.join('')}
                </div>
            </td>
        </tr>
    `;
}

function showAddUserModal() {
    renderRoleOptions(document.getElementById('newRoleType'), ['employee', 'normal_admin'], 'employee');
    document.getElementById('newUsername').value = '';
    document.getElementById('newDisplayName').value = '';
    document.getElementById('newPassword').value = '';
    document.getElementById('newRoleType').value = 'employee';
    renderDepartmentOptions(document.getElementById('newDepartmentId'));
    updateRoleFormState('new');
    document.getElementById('addUserModal').style.display = 'flex';
}

function hideAddUserModal() {
    document.getElementById('addUserModal').style.display = 'none';
}

function buildRolePayload(prefix) {
    const roleType = document.getElementById(`${prefix}RoleType`).value;
    const departmentId = Number(document.getElementById(`${prefix}DepartmentId`).value);

    if (roleNeedsDepartment(roleType) && !departmentId) {
        throw new Error('请选择所属部门');
    }

    return {
        roleType,
        departmentId: roleNeedsDepartment(roleType) ? departmentId : null,
        is_admin: roleType === 'normal_admin' || roleType === 'general_manager',
        is_super_admin: roleType === 'general_manager',
        is_system_admin: roleType === 'system_admin'
    };
}

async function addUser() {
    const username = document.getElementById('newUsername').value.trim();
    const displayName = document.getElementById('newDisplayName').value.trim();
    const password = document.getElementById('newPassword').value;

    if (!username || !displayName || !password) {
        await appCommon.showAlert('请填写所有必填项', 'info');
        return;
    }

    if (password.length < 6) {
        await appCommon.showAlert('密码长度至少6个字符', 'info');
        return;
    }

    let rolePayload;
    try {
        rolePayload = buildRolePayload('new');
    } catch (error) {
        await appCommon.showAlert(error.message, 'info');
        return;
    }

    try {
        await axios.post(`${serverUrl}/api/admin/users`, {
            username,
            display_name: displayName,
            password,
            is_admin: rolePayload.is_admin,
            is_super_admin: rolePayload.is_super_admin,
            is_system_admin: rolePayload.is_system_admin,
            department_id: rolePayload.departmentId
        }, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        await appCommon.showAlert('用户创建成功！', 'success');
        hideAddUserModal();
        await loadUsers();
    } catch (error) {
        console.error('创建用户失败:', error);
        await appCommon.showAlert('创建用户失败: ' + (error.response?.data?.error || error.message), 'error');
    }
}

function showEditUserModal(userId) {
    const targetUser = users.find((item) => Number(item.id) === Number(userId));
    if (!targetUser) {
        return;
    }

    if (!canEditManagedUser(targetUser)) {
        appCommon.showAlert('系统管理员不能修改总经理或系统管理员账号', 'info');
        return;
    }

    editingUserId = userId;
    const roleType = getUserRoleType(targetUser);
    renderRoleOptions(document.getElementById('editRoleType'), ['employee', 'normal_admin'], roleType);
    document.getElementById('editUsername').textContent = targetUser.username;
    document.getElementById('editDisplayName').value = targetUser.display_name;
    document.getElementById('editRoleType').value = roleType;
    renderDepartmentOptions(document.getElementById('editDepartmentId'), targetUser.department_id);
    updateRoleFormState('edit', targetUser.department_id);
    document.getElementById('editUserModal').style.display = 'flex';
}

function hideEditUserModal() {
    document.getElementById('editUserModal').style.display = 'none';
    editingUserId = null;
}

async function updateUser() {
    const displayName = document.getElementById('editDisplayName').value.trim();

    if (!displayName) {
        await appCommon.showAlert('显示名不能为空', 'info');
        return;
    }

    let rolePayload;
    try {
        rolePayload = buildRolePayload('edit');
    } catch (error) {
        await appCommon.showAlert(error.message, 'info');
        return;
    }

    try {
        await axios.put(`${serverUrl}/api/admin/users/${editingUserId}`, {
            display_name: displayName,
            is_admin: rolePayload.is_admin,
            is_super_admin: rolePayload.is_super_admin,
            is_system_admin: rolePayload.is_system_admin,
            department_id: rolePayload.departmentId
        }, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        await appCommon.showAlert('用户信息已更新！', 'success');
        hideEditUserModal();

        if (Number(editingUserId) === Number(user.id) && appCommon.refreshCurrentUser) {
            const refreshedUser = await appCommon.refreshCurrentUser();
            if (refreshedUser) {
                user = refreshedUser;
                if (!appCommon.isSystemAdmin || !appCommon.isSystemAdmin(user)) {
                    appCommon.redirectToHome(user);
                    return;
                }
                appCommon.setUserInfo('userInfo', user);
            }
        }

        await loadUsers();
    } catch (error) {
        console.error('更新用户失败:', error);
        await appCommon.showAlert('更新用户失败: ' + (error.response?.data?.error || error.message), 'error');
    }
}

function showChangePasswordModal(userId) {
    const targetUser = users.find((item) => Number(item.id) === Number(userId));
    if (!targetUser) {
        return;
    }

    if (!canChangePasswordForUser(targetUser)) {
        appCommon.showAlert('系统账号不允许在此处修改密码', 'info');
        return;
    }

    changingPasswordUserId = userId;
    document.getElementById('changePasswordUsername').textContent = targetUser.display_name;
    document.getElementById('newPasswordInput').value = '';
    document.getElementById('changePasswordModal').style.display = 'flex';
}

function hideChangePasswordModal() {
    document.getElementById('changePasswordModal').style.display = 'none';
    changingPasswordUserId = null;
}

async function changePassword() {
    const password = document.getElementById('newPasswordInput').value;

    if (!password) {
        await appCommon.showAlert('请输入新密码', 'info');
        return;
    }

    if (password.length < 6) {
        await appCommon.showAlert('密码长度至少6个字符', 'info');
        return;
    }

    try {
        await axios.put(`${serverUrl}/api/admin/users/${changingPasswordUserId}/password`, {
            new_password: password
        }, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        await appCommon.showAlert('密码已更新！', 'success');
        hideChangePasswordModal();
    } catch (error) {
        console.error('修改密码失败:', error);
        await appCommon.showAlert('修改密码失败: ' + (error.response?.data?.error || error.message), 'error');
    }
}

async function deleteUser(userId) {
    const targetUser = users.find((item) => Number(item.id) === Number(userId));
    if (!targetUser) {
        return;
    }

    if (!canDeleteManagedUser(targetUser)) {
        await appCommon.showAlert('系统管理员不能删除总经理、系统管理员或当前账号', 'info');
        return;
    }

    const confirmed = await appCommon.showConfirm(
        '删除用户',
        `确定要删除用户“${targetUser.display_name}”吗？\n\n警告：该用户的权限记录会一并删除。`,
        'warning'
    );

    if (!confirmed) {
        return;
    }

    try {
        await axios.delete(`${serverUrl}/api/admin/users/${userId}`, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        await appCommon.showAlert('用户已删除！', 'success');
        await loadUsers();
    } catch (error) {
        console.error('删除用户失败:', error);
        await appCommon.showAlert('删除用户失败: ' + (error.response?.data?.error || error.message), 'error');
    }
}
