const appCommon = window.appCommon || {};

let user = null;

window.addEventListener('DOMContentLoaded', async () => {
    const accessUser = await appCommon.ensurePageAccess({ systemAdminOnly: true });
    if (!accessUser) {
        return;
    }

    user = accessUser;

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
});

function bindEvents() {
    document.getElementById('departmentsBtn').addEventListener('click', () => {
        window.location.href = 'departments.html';
    });

    document.getElementById('usersBtn').addEventListener('click', () => {
        window.location.href = 'users.html';
    });

    document.getElementById('logsBtn').addEventListener('click', () => {
        window.location.href = 'logs.html';
    });

    document.getElementById('logoutBtn').addEventListener('click', async () => {
        const confirmed = await appCommon.showConfirm('退出登录', '确定要退出系统管理员后台吗？', 'warning');
        if (!confirmed) {
            return;
        }

        appCommon.clearSession();
        window.location.href = 'login.html';
    });
}
