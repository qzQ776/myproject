// 初始化Supabase客户端
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// DOM元素
const loginTab = document.getElementById('login-tab');
const registerTab = document.getElementById('register-tab');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const forgotPasswordLink = document.getElementById('forgot-password');
const messageContainer = document.getElementById('message-container');

// 当前激活的表单
let activeTab = 'login';

// 页面加载时设置事件监听器
document.addEventListener('DOMContentLoaded', () => {
    setupTabListeners();
    setupFormListeners();
    checkExistingSession();
});

// 设置标签页监听器
function setupTabListeners() {
    loginTab.addEventListener('click', () => switchTab('login'));
    registerTab.addEventListener('click', () => switchTab('register'));
}

// 设置表单监听器
function setupFormListeners() {
    loginForm.addEventListener('submit', handleLogin);
    registerForm.addEventListener('submit', handleRegister);
    forgotPasswordLink?.addEventListener('click', handleForgotPassword);
}

// 切换标签页
function switchTab(tab) {
    activeTab = tab;
    
    // 更新标签按钮状态
    if (tab === 'login') {
        loginTab.classList.add('active');
        registerTab.classList.remove('active');
        loginForm.classList.add('active');
        registerForm.classList.remove('active');
    } else {
        loginTab.classList.remove('active');
        registerTab.classList.add('active');
        loginForm.classList.remove('active');
        registerForm.classList.add('active');
    }
}

// 检查现有会话
async function checkExistingSession() {
    try {
        const { data: { session } } = await supabase.auth.getSession();
        
        if (session) {
            // 如果已登录，跳转到首页
            showMessage('您已登录，正在跳转到首页...', 'success');
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 1500);
        }
    } catch (error) {
        console.error('检查会话失败:', error);
    }
}

// 处理登录
async function handleLogin(e) {
    e.preventDefault();
    
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    
    if (!email || !password) {
        showMessage('请填写邮箱和密码', 'error');
        return;
    }
    
    try {
        const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password
        });
        
        if (error) throw error;
        
        showMessage('登录成功！', 'success');
        
        // 更新用户信息
        if (data.user) {
            await updateOrCreateUserProfile(data.user);
        }
        
        // 跳转到首页
        setTimeout(() => {
            window.location.href = 'index.html';
        }, 1500);
        
    } catch (error) {
        console.error('登录失败:', error);
        handleAuthError(error);
    }
}

// 处理注册
async function handleRegister(e) {
    e.preventDefault();
    
    const name = document.getElementById('register-name').value;
    const email = document.getElementById('register-email').value;
    const password = document.getElementById('register-password').value;
    const confirmPassword = document.getElementById('register-confirm-password').value;
    const campus = document.getElementById('register-campus').value;
    
    // 表单验证
    if (!name || !email || !password || !campus) {
        showMessage('请填写所有必填字段', 'error');
        return;
    }
    
    if (password.length < 6) {
        showMessage('密码至少需要6位字符', 'error');
        return;
    }
    
    if (password !== confirmPassword) {
        showMessage('两次输入的密码不一致', 'error');
        return;
    }
    
    try {
        // 注册用户
        const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: {
                data: {
                    name,
                    campus
                }
            }
        });
        
        if (error) throw error;
        
        showMessage('注册成功！请检查邮箱验证账户', 'success');
        
        // 创建用户资料
        if (data.user) {
            await createUserProfile(data.user, name, campus);
        }
        
        // 切换到登录标签
        setTimeout(() => {
            switchTab('login');
        }, 2000);
        
    } catch (error) {
        console.error('注册失败:', error);
        handleAuthError(error);
    }
}

// 处理忘记密码
async function handleForgotPassword(e) {
    e.preventDefault();
    
    const email = prompt('请输入您的邮箱地址，我们将发送重置密码链接：');
    
    if (!email) return;
    
    try {
        const { error } = await supabase.auth.resetPasswordForEmail(email);
        
        if (error) throw error;
        
        showMessage('密码重置链接已发送到您的邮箱', 'success');
        
    } catch (error) {
        console.error('发送重置密码邮件失败:', error);
        showMessage('发送重置密码邮件失败，请稍后重试', 'error');
    }
}

// 更新或创建用户资料
async function updateOrCreateUserProfile(user) {
    try {
        // 检查用户资料是否已存在
        const { data, error } = await supabase
            .from('users')
            .select('*')
            .eq('id', user.id)
            .single();
            
        if (error && error.code !== 'PGRST116') { // PGRST116 是"没有找到行"的错误码
            throw error;
        }
        
        // 如果用户资料不存在，创建新资料
        if (!data) {
            const userData = {
                id: user.id,
                email: user.email,
                name: user.user_metadata?.name || user.email.split('@')[0],
                campus: user.user_metadata?.campus || '未填写',
                created_at: new Date().toISOString()
            };
            
            const { error: insertError } = await supabase
                .from('users')
                .insert(userData);
                
            if (insertError) throw insertError;
        }
    } catch (error) {
        console.error('更新用户资料失败:', error);
        // 不显示错误，以免影响登录流程
    }
}

// 创建用户资料
async function createUserProfile(user, name, campus) {
    try {
        const userData = {
            id: user.id,
            email: user.email,
            name: name,
            campus: campus,
            created_at: new Date().toISOString()
        };
        
        const { error } = await supabase
            .from('users')
            .insert(userData);
            
        if (error) throw error;
    } catch (error) {
        console.error('创建用户资料失败:', error);
    }
}

// 处理认证错误
function handleAuthError(error) {
    let message = '操作失败，请稍后重试';
    
    if (error.message.includes('Invalid login credentials')) {
        message = '邮箱或密码错误';
    } else if (error.message.includes('User already registered')) {
        message = '该邮箱已被注册，请直接登录或找回密码';
    } else if (error.message.includes('Password should be at least')) {
        message = '密码长度不足';
    } else if (error.message.includes('Email not confirmed')) {
        message = '请先验证邮箱，查收验证邮件';
    } else if (error.message.includes('Invalid email')) {
        message = '邮箱格式不正确';
    }
    
    showMessage(message, 'error');
}

// 显示消息
function showMessage(message, type = 'info') {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${type}`;
    messageDiv.textContent = message;
    
    messageContainer.innerHTML = '';
    messageContainer.appendChild(messageDiv);
    
    // 3秒后自动消失
    setTimeout(() => {
        messageDiv.remove();
    }, 3000);
}