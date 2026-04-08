const axios = require('axios');

const appCommon = window.appCommon || {};

const ICONS = {
    edit: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" /></svg>`
};

let token = '';
let user = null;
let serverUrl = '';
let departments = [];
let editingDepartmentId = null;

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
    await loadDepartments();
});

function bindEvents() {
    document.getElementById('backBtn').addEventListener('click', () => {
        window.location.href = appCommon.getHomePage ? appCommon.getHomePage(user) : 'admin-home.html';
    });

    document.getElementById('refreshBtn').addEventListener('click', loadDepartments);

    document.getElementById('addDepartmentBtn').addEventListener('click', showAddDepartmentModal);
    document.getElementById('closeAddDepartmentModal').addEventListener('click', hideAddDepartmentModal);
    document.getElementById('cancelAddDepartment').addEventListener('click', hideAddDepartmentModal);
    document.getElementById('confirmAddDepartment').addEventListener('click', addDepartment);

    document.getElementById('closeEditDepartmentModal').addEventListener('click', hideEditDepartmentModal);
    document.getElementById('cancelEditDepartment').addEventListener('click', hideEditDepartmentModal);
    document.getElementById('confirmEditDepartment').addEventListener('click', updateDepartment);
}

async function loadDepartments() {
    const tbody = document.getElementById('departmentTableBody');
    tbody.innerHTML = '<tr><td colspan="6" class="loading">加载中...</td></tr>';

    try {
        const response = await axios.get(`${serverUrl}/api/departments`, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        departments = response.data.departments || [];
        renderDepartments(departments);
    } catch (error) {
        console.error('加载部门失败:', error);
        tbody.innerHTML = '<tr><td colspan="6" class="loading">加载失败</td></tr>';
    }
}

function getTemplateBadge(hasTemplate) {
    if (hasTemplate) {
        return '<span class="template-badge template-ready">已配置模板</span>';
    }

    return '<span class="template-badge template-empty">未配置模板</span>';
}

function renderDepartments(departmentList) {
    const tbody = document.getElementById('departmentTableBody');

    if (!departmentList.length) {
        tbody.innerHTML = '<tr><td colspan="6" class="loading">暂无部门</td></tr>';
        return;
    }

    let html = '';
    departmentList.forEach((department, index) => {
        html += `
            <tr>
                <td>${index + 1}</td>
                <td>${appCommon.escapeHtml(department.name)}</td>
                <td><span class="code-badge">${appCommon.escapeHtml(department.code)}</span></td>
                <td>${getTemplateBadge(Boolean(department.has_template))}</td>
                <td>${appCommon.escapeHtml(department.created_at || '')}</td>
                <td>
                    <div class="action-buttons">
                        <button class="btn-link" onclick="showEditDepartmentModal(${department.id})" title="编辑">${ICONS.edit}</button>
                    </div>
                </td>
            </tr>
        `;
    });

    tbody.innerHTML = html;
}

function showAddDepartmentModal() {
    document.getElementById('newDepartmentName').value = '';
    document.getElementById('newDepartmentCode').value = '';
    document.getElementById('addDepartmentModal').style.display = 'flex';
}

function hideAddDepartmentModal() {
    document.getElementById('addDepartmentModal').style.display = 'none';
}

async function addDepartment() {
    const name = document.getElementById('newDepartmentName').value.trim();
    const code = document.getElementById('newDepartmentCode').value.trim().toUpperCase();

    if (!name || !code) {
        await appCommon.showAlert('请填写部门名称和部门编码', 'info');
        return;
    }

    if (!/^[A-Z0-9]{2,20}$/.test(code)) {
        await appCommon.showAlert('部门编码只能包含大写字母和数字，长度 2-20 位', 'info');
        return;
    }

    try {
        await axios.post(`${serverUrl}/api/departments`, {
            name,
            code
        }, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        await appCommon.showAlert('部门创建成功！', 'success');
        hideAddDepartmentModal();
        await loadDepartments();
    } catch (error) {
        console.error('创建部门失败:', error);
        await appCommon.showAlert('创建部门失败: ' + (error.response?.data?.error || error.message), 'error');
    }
}

function showEditDepartmentModal(departmentId) {
    const department = departments.find((item) => Number(item.id) === Number(departmentId));
    if (!department) {
        return;
    }

    editingDepartmentId = departmentId;
    document.getElementById('editDepartmentCode').textContent = department.code;
    document.getElementById('editDepartmentName').value = department.name;
    document.getElementById('editDepartmentTemplate').textContent = department.has_template ? '已配置模板' : '未配置模板';
    document.getElementById('editDepartmentModal').style.display = 'flex';
}

function hideEditDepartmentModal() {
    document.getElementById('editDepartmentModal').style.display = 'none';
    editingDepartmentId = null;
}

async function updateDepartment() {
    const name = document.getElementById('editDepartmentName').value.trim();

    if (!name) {
        await appCommon.showAlert('部门名称不能为空', 'info');
        return;
    }

    try {
        await axios.put(`${serverUrl}/api/departments/${editingDepartmentId}`, {
            name
        }, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        await appCommon.showAlert('部门名称已更新！', 'success');
        hideEditDepartmentModal();
        await loadDepartments();
    } catch (error) {
        console.error('更新部门失败:', error);
        await appCommon.showAlert('更新部门失败: ' + (error.response?.data?.error || error.message), 'error');
    }
}
