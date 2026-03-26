const axios = require('axios');

const appCommon = window.appCommon || {};

const ICONS = {
    edit: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" /></svg>`,
    key: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z" /></svg>`,
    trash: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" /></svg>`
};

let token = '';
let user = null;
let serverUrl = '';
let users = [];
let departments = [];
let editingUserId = null;
let changingPasswordUserId = null;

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
        const accessUser = await appCommon.ensurePageAccess({ superAdminOnly: true });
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
        window.location.href = 'main.html';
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
}

async function refreshPageData() {
    await loadDepartments();
    await loadUsers();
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

function renderDepartmentOptions(selectElement, selectedId = null, includeEmpty = false) {
    if (!selectElement) {
        return;
    }

    const options = [];
    if (includeEmpty) {
        options.push('<option value="">未分配</option>');
    }

    departments.forEach((department) => {
        const selected = Number(selectedId) === Number(department.id) ? ' selected' : '';
        options.push(`<option value="${department.id}"${selected}>${appCommon.escapeHtml(department.name)}</option>`);
    });

    selectElement.innerHTML = options.join('');
}

async function loadUsers() {
    const tbody = document.getElementById('userTableBody');
    tbody.innerHTML = '<tr><td colspan="7" class="loading">加载中...</td></tr>';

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
        tbody.innerHTML = '<tr><td colspan="7" class="loading">加载失败</td></tr>';
    }
}

function getRoleBadge(userItem) {
    if (userItem.is_super_admin) {
        return '<span class="role-badge role-super-admin">系统管理员</span>';
    }

    if (userItem.is_admin) {
        return '<span class="role-badge role-admin">管理员</span>';
    }

    return '<span class="role-badge role-user">员工</span>';
}

function renderUsers(userList) {
    const tbody = document.getElementById('userTableBody');

    if (!userList.length) {
        tbody.innerHTML = '<tr><td colspan="7" class="loading">暂无用户</td></tr>';
        return;
    }

    let html = '';
    userList.forEach((userItem, index) => {
        const isCurrentUser = Number(userItem.id) === Number(user.id);
        const canEdit = !userItem.is_super_admin || isCurrentUser;
        const canDelete = !isCurrentUser;
        const departmentName = userItem.department_name || '—';

        html += `
            <tr>
                <td>${index + 1}</td>
                <td>${appCommon.escapeHtml(userItem.username)}</td>
                <td>${appCommon.escapeHtml(userItem.display_name)}</td>
                <td>${getRoleBadge(userItem)}</td>
                <td>${appCommon.escapeHtml(departmentName)}</td>
                <td>${appCommon.escapeHtml(userItem.created_at || '')}</td>
                <td>
                    <div class="action-buttons">
                        ${canEdit ? `<button class="btn-link" onclick="showEditUserModal(${userItem.id})" title="编辑">${ICONS.edit}</button>` : ''}
                        <button class="btn-link" onclick="showChangePasswordModal(${userItem.id})" title="修改密码">${ICONS.key}</button>
                        ${canDelete ? `<button class="btn-link btn-danger" onclick="deleteUser(${userItem.id})" title="删除">${ICONS.trash}</button>` : ''}
                        ${!canEdit && !canDelete ? '<span style="color: #ccc;">-</span>' : ''}
                    </div>
                </td>
            </tr>
        `;
    });

    tbody.innerHTML = html;
}

function showAddUserModal() {
    document.getElementById('newUsername').value = '';
    document.getElementById('newDisplayName').value = '';
    document.getElementById('newPassword').value = '';
    document.getElementById('newIsAdmin').checked = false;
    renderDepartmentOptions(document.getElementById('newDepartmentId'));
    document.getElementById('addUserModal').style.display = 'flex';
}

function hideAddUserModal() {
    document.getElementById('addUserModal').style.display = 'none';
}

async function addUser() {
    const username = document.getElementById('newUsername').value.trim();
    const displayName = document.getElementById('newDisplayName').value.trim();
    const password = document.getElementById('newPassword').value;
    const isAdmin = document.getElementById('newIsAdmin').checked;
    const departmentId = Number(document.getElementById('newDepartmentId').value);

    if (!username || !displayName || !password || !departmentId) {
        await appCommon.showAlert('请填写所有必填项', 'info');
        return;
    }

    if (password.length < 6) {
        await appCommon.showAlert('密码长度至少6个字符', 'info');
        return;
    }

    try {
        await axios.post(`${serverUrl}/api/admin/users`, {
            username,
            display_name: displayName,
            password,
            is_admin: isAdmin,
            department_id: departmentId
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

    editingUserId = userId;
    document.getElementById('editUsername').textContent = targetUser.username;
    document.getElementById('editDisplayName').value = targetUser.display_name;
    document.getElementById('editIsAdmin').checked = Boolean(targetUser.is_admin);

    const isSuperAdmin = Boolean(targetUser.is_super_admin);
    renderDepartmentOptions(document.getElementById('editDepartmentId'), targetUser.department_id, isSuperAdmin);
    document.getElementById('editIsAdmin').disabled = isSuperAdmin;
    document.getElementById('editDepartmentId').disabled = isSuperAdmin;

    document.getElementById('editUserModal').style.display = 'flex';
}

function hideEditUserModal() {
    document.getElementById('editUserModal').style.display = 'none';
    editingUserId = null;
}

async function updateUser() {
    const displayName = document.getElementById('editDisplayName').value.trim();
    const isAdmin = document.getElementById('editIsAdmin').checked;
    const departmentId = Number(document.getElementById('editDepartmentId').value);

    if (!displayName) {
        await appCommon.showAlert('显示名不能为空', 'info');
        return;
    }

    if (!departmentId && !document.getElementById('editDepartmentId').disabled) {
        await appCommon.showAlert('请选择所属部门', 'info');
        return;
    }

    try {
        await axios.put(`${serverUrl}/api/admin/users/${editingUserId}`, {
            display_name: displayName,
            is_admin: isAdmin,
            department_id: document.getElementById('editDepartmentId').disabled ? null : departmentId
        }, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        await appCommon.showAlert('用户信息已更新！', 'success');
        hideEditUserModal();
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
