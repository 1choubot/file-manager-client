// login.js - 登录页面逻辑
const axios = require('axios');
const { ipcRenderer } = require('electron');
const appCommon = window.appCommon || {};

// 获取表单元素
const loginForm = document.getElementById('loginForm');
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');
const serverUrlInput = document.getElementById('serverUrl');
const rememberMeCheckbox = document.getElementById('rememberMe');
const loginButton = document.getElementById('loginButton');
const errorMessage = document.getElementById('errorMessage');

// 页面加载时，恢复保存的用户名和服务器地址
window.addEventListener('DOMContentLoaded', () => {
    const savedUsername = localStorage.getItem('savedUsername');
    const savedServerUrl = localStorage.getItem('savedServerUrl');
    const rememberMe = localStorage.getItem('rememberMe') === 'true';

    if (rememberMe && savedUsername) {
        usernameInput.value = savedUsername;
    }

    if (rememberMe && savedServerUrl) {
        serverUrlInput.value = savedServerUrl;
    }

    rememberMeCheckbox.checked = rememberMe;

    // 如果有保存的用户名，自动聚焦到密码框
    if (savedUsername && rememberMe) {
        passwordInput.focus();
    } else {
        usernameInput.focus();
    }
});

// 显示错误信息
function showError(message) {
    errorMessage.textContent = message;
    errorMessage.style.display = 'block';
}

// 隐藏错误信息
function hideError() {
    errorMessage.style.display = 'none';
}

// 表单提交处理
loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideError();

    const username = usernameInput.value.trim();
    const password = passwordInput.value;
    const serverUrl = serverUrlInput.value.trim();

    // 验证输入
    if (!username || !password) {
        showError('请输入用户名或姓名和密码');
        return;
    }

    if (!serverUrl) {
        showError('请输入服务器地址');
        return;
    }

    // 禁用登录按钮
    loginButton.disabled = true;
    loginButton.textContent = '登录中...';

    try {
        // 调用登录API
        const response = await axios.post(`${serverUrl}/api/login`, {
            username: username,
            password: password
        });

            if (response.data.success) {
                // 登录成功，保存token和用户信息
                const { token, user } = response.data;

            // 保存到localStorage
            localStorage.setItem('token', token);
            localStorage.setItem('user', JSON.stringify(user));
            localStorage.setItem('serverUrl', serverUrl);

            // 如果勾选了"记住我"，保存用户名和服务器地址
            const rememberMe = rememberMeCheckbox.checked;
            localStorage.setItem('rememberMe', rememberMe);

            if (rememberMe) {
                localStorage.setItem('savedUsername', username);
                localStorage.setItem('savedServerUrl', serverUrl);
            } else {
                // 如果没有勾选，清除保存的信息
                localStorage.removeItem('savedUsername');
                localStorage.removeItem('savedServerUrl');
            }

            // 按角色跳转到对应首页
            if (appCommon.getHomePage) {
                window.location.href = appCommon.getHomePage(user);
            } else {
                window.location.href = user && user.is_system_admin ? 'admin-home.html' : 'main.html';
            }
        } else {
            showError('登录失败：' + (response.data.error || '未知错误'));
        }
    } catch (error) {
        console.error('登录错误:', error);

        if (error.response) {
            // 服务器返回错误
            showError(error.response.data.error || '登录失败');
        } else if (error.request) {
            // 网络错误
            showError('无法连接到服务器，请检查服务器地址和网络连接');
        } else {
            // 其他错误
            showError('登录失败：' + error.message);
        }
    } finally {
        // 恢复登录按钮
        loginButton.disabled = false;
        loginButton.textContent = '登录';
    }
});

// 回车键提交
passwordInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        loginForm.dispatchEvent(new Event('submit'));
    }
});
