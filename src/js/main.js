// main.js - 主界面逻辑
const axios = require('axios');

const appCommon = window.appCommon || {};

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

// 图标常量
const ICONS = {
    chevronRight: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" /></svg>`,
    chevronDown: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" /></svg>`,
    folder: `<svg class="icon" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15A2.25 2.25 0 0121.75 12v.75m-8.69-6.44l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z" /></svg>`,
    trash: `<svg class="icon icon-sm" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" /></svg>`,
    warning: `<svg class="icon" viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M9.401 3.003c1.155-2 4.043-2 5.197 0l7.355 12.748c1.154 2-.29 4.5-2.599 4.5H4.645c-2.309 0-3.752-2.5-2.598-4.5L9.4 3.003zM12 8.25a.75.75 0 01.75.75v3.75a.75.75 0 01-1.5 0V9a.75.75 0 01.75-.75zm0 8.25a.75.75 0 100-1.5.75.75 0 000 1.5z" clip-rule="evenodd" /></svg>`,
    success: `<svg class="icon" viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12zm13.36-1.814a.75.75 0 10-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.14-.094l3.75-5.25z" clip-rule="evenodd" /></svg>`,
    error: `<svg class="icon" viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25zm-1.72 6.97a.75.75 0 10-1.06 1.06L10.94 12l-1.72 1.72a.75.75 0 101.06 1.06L12 13.06l1.72 1.72a.75.75 0 101.06-1.06L13.06 12l1.72-1.72a.75.75 0 10-1.06-1.06L12 10.94l-1.72-1.72z" clip-rule="evenodd" /></svg>`,
    info: `<svg class="icon" viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12zm8.706-1.442c1.146-.573 2.437.463 2.126 1.706l-.709 2.836.042-.02a.75.75 0 01.67 1.34l-.04.022c-1.147.573-2.438-.463-2.127-1.706l.71-2.836-.042.02a.75.75 0 11-.671-1.34l.041-.022zM12 9a.75.75 0 100-1.5.75.75 0 000 1.5z" clip-rule="evenodd" /></svg>`
};

function showConfirm(title, message, type = 'warning') {
    if (appCommon.showConfirm) {
        return appCommon.showConfirm(title, message, type);
    }

    return Promise.resolve(window.confirm(message));
}

function showAlert(message, type = 'success') {
    if (appCommon.showAlert) {
        return appCommon.showAlert(message, type);
    }

    window.alert(message);
    return Promise.resolve();
}

// 全局变量
let token = '';
let user = null;
let serverUrl = '';
let currentFolder = null;
let currentFolderPermissions = null; // 当前文件夹的权限
let folders = [];
let files = [];
let departments = [];

function isSystemAdmin() {
    if (appCommon.isSystemAdmin) {
        return appCommon.isSystemAdmin(user);
    }

    return Boolean(user && user.is_system_admin);
}

function isSuperAdmin() {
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

function canManagePermissions() {
    if (appCommon.canManagePermissions) {
        return appCommon.canManagePermissions(user);
    }

    return isSuperAdmin() || isNormalAdmin();
}

function canAccessPermissionPage() {
    return canManagePermissions();
}

function canCreateProject() {
    return isSuperAdmin() || isNormalAdmin();
}

function applyRoleBasedUi() {
    if (appCommon.setUserInfo) {
        appCommon.setUserInfo('userInfo', user);
    } else {
        let roleText = '(员工)';
        if (isSystemAdmin()) {
            roleText = '(系统管理员)';
        } else if (isSuperAdmin()) {
            roleText = '(总经理)';
        } else if (isNormalAdmin()) {
            roleText = '(普通管理员)';
        }

        document.getElementById('userInfo').textContent = `${user.display_name} ${roleText}`;
    }

    if (appCommon.applyRoleVisibility) {
        appCommon.applyRoleVisibility([
            { id: 'permissionBtn', roles: ['general_manager', 'normal_admin'], display: 'inline-flex' },
            { id: 'createProjectBtn', roles: ['general_manager', 'normal_admin'], display: 'inline-flex' },
            { id: 'createFolderBtn', roles: 'general_manager', display: 'inline-flex' }
        ], user);
    } else {
        document.getElementById('permissionBtn').style.display = canAccessPermissionPage() ? 'inline-flex' : 'none';
        document.getElementById('createProjectBtn').style.display = canCreateProject() ? 'inline-flex' : 'none';
        document.getElementById('createFolderBtn').style.display = isSuperAdmin() ? 'inline-flex' : 'none';
        document.getElementById('departmentsBtn').style.display = 'none';
        document.getElementById('userManageBtn').style.display = 'none';
        document.getElementById('logsBtn').style.display = 'none';
    }

    document.getElementById('createProjectBtn').disabled = !canCreateProject();

    updateActionButtons();
}

async function loadDepartments() {
    if (!canCreateProject()) {
        departments = [];
        renderDepartmentOptions();
        return;
    }

    try {
        const response = await axios.get(`${serverUrl}/api/departments`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        departments = response.data.departments || [];
        renderDepartmentOptions();
    } catch (error) {
        departments = [];
        renderDepartmentOptions();
        console.error('加载部门失败:', error);
    }
}

function renderDepartmentOptions(selectedId = '') {
    const select = document.getElementById('projectDepartmentSelect');
    if (!select) {
        return;
    }

    const options = ['<option value="">请选择部门</option>'];
    departments.forEach((department) => {
        const selected = String(selectedId) === String(department.id) ? ' selected' : '';
        options.push(`<option value="${department.id}"${selected}>${escapeHtml(department.name)}</option>`);
    });

    select.innerHTML = options.join('');
}

function getDepartmentNameById(departmentId) {
    const department = departments.find((item) => String(item.id) === String(departmentId));
    return department ? department.name : '';
}

function getSearchProjectOptions() {
    return folders
        .filter((folder) => folder.is_project)
        .map((folder) => {
            const departmentName = getDepartmentNameById(folder.department_id);
            const baseLabel = folder.path || folder.name;
            const label = departmentName ? `${baseLabel}（${departmentName}）` : baseLabel;

            return {
                id: folder.id,
                label
            };
        })
        .sort((left, right) => left.label.localeCompare(right.label, 'zh-CN', { numeric: true, sensitivity: 'base' }));
}

function renderSearchProjectOptions(selectedId = '') {
    const select = document.getElementById('searchProjectId');
    if (!select) {
        return;
    }

    const options = ['<option value="">全部项目</option>'];
    getSearchProjectOptions().forEach((project) => {
        const selected = String(selectedId) === String(project.id) ? ' selected' : '';
        options.push(`<option value="${project.id}"${selected}>${escapeHtml(project.label)}</option>`);
    });

    select.innerHTML = options.join('');
}

// 初始化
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
        const accessUser = await appCommon.ensurePageAccess({ fileDomainOnly: true });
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
                if (appCommon.canAccessFileDomain && !appCommon.canAccessFileDomain(user)) {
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

    applyRoleBasedUi();

    if (canCreateProject()) {
        await loadDepartments();
    }

    // 绑定事件
    bindEvents();

    // 加载文件夹列表
    loadFolders();
});

// 绑定事件
function bindEvents() {
    // 退出登录
    document.getElementById('logoutBtn').addEventListener('click', logout);

    // 页面跳转
    document.getElementById('permissionBtn').addEventListener('click', () => {
        window.location.href = 'permissions.html';
    });
    document.getElementById('departmentsBtn').addEventListener('click', () => {
        window.location.href = 'departments.html';
    });
    document.getElementById('userManageBtn').addEventListener('click', () => {
        window.location.href = 'users.html';
    });
    document.getElementById('logsBtn').addEventListener('click', () => {
        window.location.href = 'logs.html';
    });

    // 刷新文件夹
    document.getElementById('refreshFolders').addEventListener('click', loadFolders);

    // 创建项目 / 子文件夹
    document.getElementById('createProjectBtn').addEventListener('click', showCreateProjectModal);
    document.getElementById('createFolderBtn').addEventListener('click', showCreateFolderModal);

    // 上传文件
    document.getElementById('uploadBtn').addEventListener('click', showUploadModal);
    document.getElementById('closeUploadModal').addEventListener('click', hideUploadModal);
    document.getElementById('cancelUpload').addEventListener('click', hideUploadModal);
    document.getElementById('confirmUpload').addEventListener('click', uploadFiles);

    // 创建项目 / 子文件夹对话框
    document.getElementById('closeCreateFolderModal').addEventListener('click', hideCreateFolderModal);
    document.getElementById('cancelCreateFolder').addEventListener('click', hideCreateFolderModal);
    document.getElementById('confirmCreateFolder').addEventListener('click', createFolder);

    // 搜索文件
    document.getElementById('searchBtn').addEventListener('click', showSearchModal);
    document.getElementById('closeSearchModal').addEventListener('click', hideSearchModal);
    document.getElementById('doSearchBtn').addEventListener('click', searchFiles);

    // 重命名文件
    document.getElementById('closeRenameFileModal').addEventListener('click', hideRenameFileModal);
    document.getElementById('cancelRenameFile').addEventListener('click', hideRenameFileModal);
    document.getElementById('confirmRenameFile').addEventListener('click', renameFile);

    // 重命名文件夹
    document.getElementById('closeRenameFolderModal').addEventListener('click', hideRenameFolderModal);
    document.getElementById('cancelRenameFolder').addEventListener('click', hideRenameFolderModal);
    document.getElementById('confirmRenameFolder').addEventListener('click', renameFolder);
}

// 退出登录
async function logout() {
    const confirmed = await showConfirm('退出登录', '确定要退出登录吗？', 'warning');
    if (confirmed) {
        if (appCommon.clearSession) {
            appCommon.clearSession();
        } else {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
        }
        window.location.href = 'login.html';
    }
}

// 加载文件夹列表
async function loadFolders() {
    const folderTree = document.getElementById('folderTree');
    folderTree.innerHTML = '<div class="loading">加载中...</div>';

    try {
        const response = await axios.get(`${serverUrl}/api/folders`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (response.data.success) {
            folders = response.data.folders;
            renderSearchProjectOptions();
            renderFolderTree(folders);
        } else {
            folderTree.innerHTML = '<div class="loading">加载失败</div>';
        }
    } catch (error) {
        console.error('加载文件夹失败:', error);
        folderTree.innerHTML = '<div class="loading">加载失败</div>';

        if (error.response && error.response.status === 401) {
            await showAlert('登录已过期，请重新登录', 'error');
            if (appCommon.redirectToLogin) {
                appCommon.redirectToLogin();
            } else {
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                window.location.href = 'login.html';
            }
        }
    }
}

// 渲染文件夹树
function renderFolderTree(folders) {
    const folderTree = document.getElementById('folderTree');

    if (folders.length === 0) {
        folderTree.innerHTML = '<div class="loading">暂无文件夹</div>';
        return;
    }

    // 构建树形结构
    const tree = buildFolderTree(folders);
    folderTree.innerHTML = '';
    renderTreeNodes(tree, folderTree, 0);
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
            // 根文件夹
            roots.push(map[folder.id]);
        } else if (map[folder.parent_id]) {
            // 父节点存在，挂到父节点下
            map[folder.parent_id].children.push(map[folder.id]);
        } else {
            // 父节点不存在（用户没权限），将此节点作为根节点显示
            roots.push(map[folder.id]);
        }
    });

    return roots;
}

// 递归渲染树节点
function renderTreeNodes(nodes, container, level) {
    nodes.forEach(node => {
        const folderItem = document.createElement('div');
        folderItem.className = 'folder-item';
        folderItem.style.paddingLeft = (10 + level * 20) + 'px';

        const hasChildren = node.children && node.children.length > 0;
        const expandIconContent = hasChildren ? ICONS.chevronRight : ICONS.chevronRight;
        const expandIconStyle = hasChildren ? '' : 'style="visibility:hidden;"';
        const expandIcon = `<span class="expand-icon" ${expandIconStyle}>${expandIconContent}</span>`;

        // 管理角色默认拥有当前返回节点的访问权
        const hasPermission = isSuperAdmin() || isNormalAdmin() || node.has_permission !== false;

        const escapedFolderName = escapeHtml(node.name).replace(/'/g, '&#39;');
        const renameBtn = node.can_rename ? `<button class="btn-rename-folder" title="重命名文件夹" onclick="showRenameFolderModal(${node.id}, '${escapedFolderName}', event)">✏️</button>` : '';

        const deleteBtn = node.can_delete ? `<button class="btn-delete-folder" title="删除文件夹" onclick="deleteFolder(${node.id}, event)">${ICONS.trash}</button>` : '';

        folderItem.innerHTML = `
            ${expandIcon}
            <span class="folder-icon">${ICONS.folder}</span>
            <span>${escapeHtml(node.name)}</span>
            ${hasPermission ? renameBtn : ''}
            ${hasPermission ? deleteBtn : ''}
        `;

        // 无权限的文件夹显示为灰色
        if (!hasPermission) {
            folderItem.classList.add('folder-no-permission');
        }

        folderItem.dataset.folderId = node.id;
        folderItem.dataset.expanded = 'false';

        // 点击文件夹名称选择文件夹（仅有权限时可操作）
        folderItem.addEventListener('click', (e) => {
            if (!e.target.closest('.expand-icon') && !e.target.closest('.btn-delete-folder') && !e.target.closest('.btn-rename-folder')) {
                if (hasPermission) {
                    selectFolder(node, folderItem);
                }
            }
        });

        // 双击文件夹展开/折叠（如果有子文件夹）
        if (hasChildren) {
            folderItem.addEventListener('dblclick', (e) => {
                if (!e.target.closest('.btn-delete-folder') && !e.target.closest('.btn-rename-folder')) {
                    e.stopPropagation();
                    toggleFolder(folderItem, node);
                }
            });
        }

        // 点击展开图标展开/折叠
        if (hasChildren) {
            const expandIconEl = folderItem.querySelector('.expand-icon');
            expandIconEl.style.cursor = 'pointer';
            expandIconEl.addEventListener('click', (e) => {
                e.stopPropagation();
                toggleFolder(folderItem, node);
            });
        }

        container.appendChild(folderItem);

        // 如果有子文件夹，创建子容器（无权限的祖先文件夹默认展开）
        if (hasChildren) {
            const childContainer = document.createElement('div');
            childContainer.className = 'folder-children';
            if (hasPermission) {
                childContainer.style.display = 'none';
                folderItem.dataset.expanded = 'false';
            } else {
                childContainer.style.display = 'block';
                folderItem.dataset.expanded = 'true';
                const expandIconEl = folderItem.querySelector('.expand-icon');
                if (expandIconEl) {
                    expandIconEl.innerHTML = ICONS.chevronDown;
                }
            }
            childContainer.dataset.parentId = node.id;
            renderTreeNodes(node.children, childContainer, level + 1);
            container.appendChild(childContainer);
        }
    });
}

// 展开/折叠文件夹
function toggleFolder(folderItem, node) {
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
function selectFolder(folder, folderItem) {
    currentFolder = folder;
    currentFolderPermissions = null;

    // 更新选中状态
    document.querySelectorAll('.folder-item').forEach(item => {
        item.classList.remove('active');
    });
    if (folderItem) {
        folderItem.classList.add('active');
    }

    // 更新面包屑
    document.getElementById('breadcrumb').textContent = folder.path;

    updateActionButtons();

    // 加载文件列表（会同时获取权限）
    loadFiles(folder.id);
}

function updateActionButtons() {
    const uploadBtn = document.getElementById('uploadBtn');
    const createFolderBtn = document.getElementById('createFolderBtn');

    if (!currentFolder || !currentFolderPermissions) {
        uploadBtn.disabled = true;
        createFolderBtn.disabled = true;
        return;
    }

    uploadBtn.disabled = !currentFolderPermissions.can_write;
    createFolderBtn.disabled = !isSuperAdmin() || !currentFolderPermissions.can_create_folder;
}

// 加载文件列表
async function loadFiles(folderId) {
    const fileList = document.getElementById('fileList');
    fileList.innerHTML = '<div class="loading">加载中...</div>';

    try {
        const response = await axios.get(`${serverUrl}/api/files/${folderId}`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (response.data.success) {
            files = response.data.files;
            // 保存权限信息
            currentFolderPermissions = response.data.permissions;
            updateActionButtons();
            renderFileList(files);
        } else {
            currentFolderPermissions = null;
            updateActionButtons();
            fileList.innerHTML = '<div class="loading">加载失败</div>';
        }
    } catch (error) {
        console.error('加载文件失败:', error);
        currentFolderPermissions = null;
        updateActionButtons();
        fileList.innerHTML = '<div class="loading">加载失败</div>';
    }
}

// 渲染文件列表
function renderFileList(files) {
    const fileList = document.getElementById('fileList');

    if (files.length === 0) {
        fileList.innerHTML = '<div class="empty-state"><p>该文件夹为空</p></div>';
        return;
    }

    let html = `
        <table class="file-table">
            <thead>
                <tr>
                    <th>文件名</th>
                    <th>大小</th>
                    <th>上传者</th>
                    <th>上传时间</th>
                    <th>操作</th>
                </tr>
            </thead>
            <tbody>
    `;

    files.forEach(file => {
        const safeNameHtml = escapeHtml(file.name);
        const safeNameAttr = safeNameHtml.replace(/'/g, '&#39;');
        html += `
            <tr>
                <td>
                    <div class="file-name">
                        <span class="file-icon">📄</span>
                        <span>${safeNameHtml}</span>
                    </div>
                </td>
                <td>${formatFileSize(file.size)}</td>
                <td>${escapeHtml(file.uploader_name)}</td>
                <td>${escapeHtml(file.uploaded_at)}</td>
                <td>
                    <div class="file-actions">
                        <button class="btn-link" onclick="downloadFile(${file.id}, '${safeNameAttr}')">查看</button>
                        ${(isSuperAdmin() || isNormalAdmin()) ? `<button class="btn-link" onclick="showRenameFileModal(${file.id}, '${safeNameAttr}')">重命名</button>` : ''}
                        ${isSuperAdmin() ? `<button class="btn-link btn-danger" onclick="deleteFile(${file.id})">删除</button>` : ''}
                    </div>
                </td>
            </tr>
        `;
    });

    html += `
            </tbody>
        </table>
    `;

    fileList.innerHTML = html;
}

// 格式化文件大小
function formatFileSize(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

// 显示上传对话框
function showUploadModal() {
    document.getElementById('uploadModal').style.display = 'flex';
    document.getElementById('fileInput').value = '';
    document.getElementById('uploadProgress').style.display = 'none';
}

// 隐藏上传对话框
function hideUploadModal() {
    document.getElementById('uploadModal').style.display = 'none';
}

// 上传文件
async function uploadFiles() {
    const fileInput = document.getElementById('fileInput');
    const files = fileInput.files;

    if (files.length === 0) {
        showAlert('请选择文件', 'info');
        return;
    }

    if (!currentFolder) {
        showAlert('请先选择文件夹', 'info');
        return;
    }

    // 显示进度条
    document.getElementById('uploadProgress').style.display = 'block';
    document.getElementById('confirmUpload').disabled = true;

    let successCount = 0;
    let failCount = 0;

    for (let i = 0; i < files.length; i++) {
        const file = files[i];

        // 更新进度文本
        document.getElementById('progressText').textContent =
            `正在上传 ${i + 1}/${files.length}: ${file.name}`;

        try {
            const formData = new FormData();
            formData.append('file', file);
            formData.append('folder_id', currentFolder.id);

            await axios.post(`${serverUrl}/api/files/upload`, formData, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'multipart/form-data'
                },
                onUploadProgress: (progressEvent) => {
                    const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
                    document.getElementById('progressFill').style.width = percentCompleted + '%';
                }
            });

            successCount++;

        } catch (error) {
            console.error('上传失败:', error);
            failCount++;
            showAlert(`上传 ${file.name} 失败: ${error.response?.data?.error || error.message}`, 'error');
            break; // 遇到错误停止上传
        }
    }

    // 上传完成
    if (failCount === 0) {
        showAlert(`上传完成！成功上传 ${successCount} 个文件`, 'success');
    }

    hideUploadModal();
    document.getElementById('confirmUpload').disabled = false;

    // 刷新文件列表
    if (successCount > 0) {
        loadFiles(currentFolder.id);
    }
}

// 下载文件
async function downloadFile(fileId, fileName) {
    try {
        const response = await axios.get(`${serverUrl}/api/files/${fileId}/download`, {
            headers: {
                'Authorization': `Bearer ${token}`
            },
            responseType: 'blob'
        });

        // 创建下载链接
        const url = window.URL.createObjectURL(new Blob([response.data]));
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', fileName);
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);

    } catch (error) {
        console.error('下载失败:', error);
        showAlert('下载失败: ' + (error.response?.data?.error || error.message), 'error');
    }
}

// 删除文件
async function deleteFile(fileId) {
    const confirmed = await showConfirm('删除文件', '确定要删除这个文件吗？', 'danger');
    if (!confirmed) {
        return;
    }

    try {
        await axios.delete(`${serverUrl}/api/files/${fileId}`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        showAlert('删除成功！', 'success');
        loadFiles(currentFolder.id);

    } catch (error) {
        console.error('删除失败:', error);
        showAlert('删除失败: ' + (error.response?.data?.error || error.message), 'error');
    }
}

// 删除文件夹
async function deleteFolder(folderId, event) {
    event.stopPropagation(); // 阻止事件冒泡

    const confirmed = await showConfirm(
        '删除文件夹',
        '确定要删除这个文件夹吗？\n\n警告：文件夹内的所有文件和子文件夹也会被删除！',
        'danger'
    );
    if (!confirmed) {
        return;
    }

    try {
        await axios.delete(`${serverUrl}/api/folders/${folderId}`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        showAlert('删除成功！', 'success');

        // 如果删除的是当前选中的文件夹，清空右侧内容
        if (currentFolder && currentFolder.id === folderId) {
            currentFolder = null;
            currentFolderPermissions = null;
            document.getElementById('breadcrumb').textContent = '请选择文件夹';
            document.getElementById('fileList').innerHTML = '<div class="empty-state"><p>请从左侧选择一个文件夹</p></div>';
            updateActionButtons();
        }

        // 刷新文件夹列表
        loadFolders();

    } catch (error) {
        console.error('删除文件夹失败:', error);
        showAlert('删除文件夹失败: ' + (error.response?.data?.error || error.message), 'error');
    }
}

async function showCreateProjectModal() {
    if (!canCreateProject()) {
        return;
    }

    if (isSuperAdmin() && departments.length === 0) {
        await loadDepartments();
    }

    if (isSuperAdmin() && departments.length === 0) {
        showAlert('暂无可用部门，请先在部门管理中创建部门', 'info');
        return;
    }

    if (isNormalAdmin() && !user.department_id) {
        showAlert('当前账号未配置所属部门，无法创建项目', 'error');
        return;
    }

    document.getElementById('createFolderModalTitle').textContent = '创建项目';
    document.getElementById('folderNameLabel').textContent = '项目名称：';
    document.getElementById('folderNameInput').placeholder = '请输入项目名称';
    document.getElementById('folderNameInput').value = '';
    document.getElementById('folderNameInput').dataset.mode = 'project';
    document.getElementById('projectDepartmentGroup').style.display = isSuperAdmin() ? 'block' : 'none';
    renderDepartmentOptions();
    document.getElementById('projectDepartmentSelect').value = '';
    document.getElementById('createFolderModal').style.display = 'flex';
    document.getElementById('folderNameInput').focus();
}

// 显示新建子文件夹对话框
function showCreateFolderModal() {
    if (!isSuperAdmin()) {
        return;
    }

    if (!currentFolder) {
        showAlert('请先选择父文件夹', 'info');
        return;
    }

    document.getElementById('createFolderModal').style.display = 'flex';
    document.getElementById('createFolderModalTitle').textContent = '创建子文件夹';
    document.getElementById('folderNameLabel').textContent = '文件夹名称：';
    document.getElementById('folderNameInput').placeholder = '请输入子文件夹名称';
    document.getElementById('folderNameInput').value = '';
    document.getElementById('folderNameInput').dataset.mode = 'subfolder';
    document.getElementById('projectDepartmentGroup').style.display = 'none';
    document.getElementById('folderNameInput').focus();
}

// 隐藏创建项目 / 子文件夹对话框
function hideCreateFolderModal() {
    document.getElementById('createFolderModal').style.display = 'none';
}

// 创建项目 / 子文件夹
async function createFolder() {
    const folderNameInput = document.getElementById('folderNameInput');
    const folderName = folderNameInput.value.trim();
    const mode = folderNameInput.dataset.mode || 'project';

    if (!folderName) {
        showAlert(mode === 'project' ? '请输入项目名称' : '请输入文件夹名称', 'info');
        return;
    }

    try {
        const payload = {
            name: folderName
        };

        if (mode === 'project') {
            payload.is_project = true;

            if (isSuperAdmin()) {
                const departmentId = Number(document.getElementById('projectDepartmentSelect').value);
                if (!departmentId) {
                    showAlert('请选择项目归属部门', 'info');
                    return;
                }
                payload.department_id = departmentId;
            } else if (!user.department_id) {
                showAlert('当前账号未配置所属部门，无法创建项目', 'error');
                return;
            }
        } else {
            if (!currentFolder) {
                showAlert('请先选择父文件夹', 'info');
                return;
            }
            payload.parent_id = currentFolder.id;
        }

        const response = await axios.post(`${serverUrl}/api/folders`, payload, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        const successMessage = mode === 'project' ? '项目创建成功！' : '子文件夹创建成功！';
        const finalMessage = response.data.warning ? `${successMessage}\n${response.data.warning}` : successMessage;

        showAlert(finalMessage, 'success');
        hideCreateFolderModal();
        loadFolders();

        if (mode === 'subfolder' && currentFolder) {
            loadFiles(currentFolder.id);
        }

    } catch (error) {
        const actionText = mode === 'project' ? '创建项目' : '创建子文件夹';
        console.error(`${actionText}失败:`, error);
        showAlert(`${actionText}失败: ` + (error.response?.data?.error || error.message), 'error');
    }
}

// 显示搜索对话框
function showSearchModal() {
    renderSearchProjectOptions();
    document.getElementById('searchKeyword').value = '';
    document.getElementById('searchUploader').value = '';
    document.getElementById('searchProjectId').value = '';
    document.getElementById('searchStartDate').value = '';
    document.getElementById('searchEndDate').value = '';
    document.getElementById('searchResults').style.display = 'none';
    document.getElementById('searchModal').style.display = 'flex';
}

// 隐藏搜索对话框
function hideSearchModal() {
    document.getElementById('searchModal').style.display = 'none';
}

// 搜索文件
async function searchFiles() {
    const keyword = document.getElementById('searchKeyword').value.trim();
    const uploader = document.getElementById('searchUploader').value.trim();
    const project_id = document.getElementById('searchProjectId').value;
    const start_date = document.getElementById('searchStartDate').value;
    const end_date = document.getElementById('searchEndDate').value;

    // 至少需要一个搜索条件
    if (!keyword && !uploader && !project_id && !start_date && !end_date) {
        showAlert('请至少输入一个搜索条件', 'info');
        return;
    }

    // 构建查询参数
    const params = new URLSearchParams();
    if (keyword) params.append('keyword', keyword);
    if (uploader) params.append('uploader', uploader);
    if (project_id) params.append('project_id', project_id);
    if (start_date) params.append('start_date', start_date);
    if (end_date) params.append('end_date', end_date);

    try {
        const response = await axios.get(`${serverUrl}/api/files/search?${params.toString()}`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (response.data.success) {
            displaySearchResults(response.data.files);
        }
    } catch (error) {
        console.error('搜索失败:', error);
        showAlert('搜索失败: ' + (error.response?.data?.error || error.message), 'error');
    }
}

// 显示搜索结果
function displaySearchResults(files) {
    const searchResults = document.getElementById('searchResults');
    const searchResultCount = document.getElementById('searchResultCount');
    const searchResultList = document.getElementById('searchResultList');

    searchResultCount.textContent = files.length;
    searchResults.style.display = 'block';

    if (files.length === 0) {
        searchResultList.innerHTML = '<p style="text-align: center; color: #999; padding: 20px;">未找到匹配的文件</p>';
        return;
    }

    let html = '';
    files.forEach(file => {
        const safeNameHtml = escapeHtml(file.name);
        const safeNameAttr = safeNameHtml.replace(/'/g, '&#39;');
        const projectLabel = file.department_name
            ? `${file.project_name}（${file.department_name}）`
            : (file.project_name || '未知项目');
        html += `
            <div class="search-result-item">
                <div class="search-result-name">📄 ${safeNameHtml}</div>
                <div class="search-result-info">所属项目：${escapeHtml(projectLabel)}</div>
                <div class="search-result-info">大小：${formatFileSize(file.size)}</div>
                <div class="search-result-info">上传者：${escapeHtml(file.uploader_name)}</div>
                <div class="search-result-info">上传时间：${escapeHtml(file.uploaded_at)}</div>
                <div class="search-result-info">所在文件夹：${escapeHtml(file.folder_path)}</div>
                <div class="search-result-actions">
                    <button class="btn-link" onclick="downloadFile(${file.id}, '${safeNameAttr}')">查看</button>
                </div>
            </div>
        `;
    });

    searchResultList.innerHTML = html;
}

// 重命名文件相关
let renamingFileId = null;

function showRenameFileModal(fileId, currentName) {
    renamingFileId = fileId;
    document.getElementById('renameFileInput').value = currentName;
    document.getElementById('renameFileModal').style.display = 'flex';
    // 自动选中文件名（不含扩展名）
    const input = document.getElementById('renameFileInput');
    input.focus();
    const dotIndex = currentName.lastIndexOf('.');
    if (dotIndex > 0) {
        input.setSelectionRange(0, dotIndex);
    } else {
        input.select();
    }
}

function hideRenameFileModal() {
    document.getElementById('renameFileModal').style.display = 'none';
    renamingFileId = null;
}

async function renameFile() {
    const newName = document.getElementById('renameFileInput').value.trim();

    if (!newName) {
        showAlert('文件名不能为空', 'info');
        return;
    }

    if (!renamingFileId) {
        return;
    }

    try {
        await axios.put(`${serverUrl}/api/files/${renamingFileId}/rename`, {
            name: newName
        }, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        showAlert('重命名成功！', 'success');
        hideRenameFileModal();
        loadFiles(currentFolder.id);

    } catch (error) {
        console.error('重命名失败:', error);
        showAlert('重命名失败: ' + (error.response?.data?.error || error.message), 'error');
    }
}

// 重命名文件夹相关
let renamingFolderId = null;

function showRenameFolderModal(folderId, currentName, event) {
    event.stopPropagation();
    renamingFolderId = folderId;
    document.getElementById('renameFolderInput').value = currentName;
    document.getElementById('renameFolderModal').style.display = 'flex';
    const input = document.getElementById('renameFolderInput');
    input.focus();
    input.select();
}

function hideRenameFolderModal() {
    document.getElementById('renameFolderModal').style.display = 'none';
    renamingFolderId = null;
}

async function renameFolder() {
    const newName = document.getElementById('renameFolderInput').value.trim();

    if (!newName) {
        showAlert('文件夹名不能为空', 'info');
        return;
    }

    if (!renamingFolderId) {
        return;
    }

    try {
        await axios.put(`${serverUrl}/api/folders/${renamingFolderId}/rename`, {
            name: newName
        }, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        showAlert('重命名成功！', 'success');
        hideRenameFolderModal();

        // 如果重命名的是当前选中的文件夹，更新面包屑
        if (currentFolder && currentFolder.id === renamingFolderId) {
            currentFolder.name = newName;
        }

        // 刷新文件夹树
        loadFolders();

    } catch (error) {
        console.error('重命名文件夹失败:', error);
        showAlert('重命名失败: ' + (error.response?.data?.error || error.message), 'error');
    }
}
