// 初始化Supabase客户端
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// DOM元素
const loginTab = document.getElementById('login-tab');
const registerTab = document.getElementById('register-tab');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const forgotPasswordLink = document.getElementById('forgot-password');
const googleLoginBtn = document.getElementById('google-login');
const messageContainer = document.getElementById('message-container');

// 当前激活的表单
let activeTab = 'login';

// 页面加载时设置事件监听器
document.addEventListener('DOMContentLoaded', () => {
    setupTabListeners();
    setupFormListeners();
    setupSocialLogin();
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

// 设置社交登录
function setupSocialLogin() {
    googleLoginBtn?.addEventListener('click', handleGoogleLogin);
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
    
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    
    if (!email || !password) {
        showMessage('请填写邮箱和密码', 'error');
        return;
    }
    
    // 显示加载状态
    const submitBtn = loginForm.querySelector('.btn-auth');
    const originalText = submitBtn.textContent;
    submitBtn.textContent = '登录中...';
    submitBtn.disabled = true;
    
    try {
        const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password
        });
        
        if (error) throw error;
        
        showMessage('登录成功！', 'success');
        
        // 更新或创建用户资料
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
    } finally {
        // 恢复按钮状态
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}

// 处理注册
async function handleRegister(e) {
    e.preventDefault();
    
    const name = document.getElementById('register-name').value.trim();
    const email = document.getElementById('register-email').value.trim();
    const password = document.getElementById('register-password').value;
    const confirmPassword = document.getElementById('register-confirm-password').value;
    const campus = document.getElementById('register-campus').value;
    
    // 表单验证
    if (!name || !email || !password || !confirmPassword || !campus) {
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
    
    // 显示加载状态
    const submitBtn = registerForm.querySelector('.btn-auth');
    const originalText = submitBtn.textContent;
    submitBtn.textContent = '注册中...';
    submitBtn.disabled = true;
    
    try {
        // 注册用户
        const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: {
                data: {
                    full_name: name,
                    campus: campus
                }
            }
        });
        
        if (error) throw error;
        
        // 根据是否需要邮箱验证显示不同的消息
        if (data.user && !data.user.identities[0].identity_id) {
            showMessage('注册成功！请检查邮箱验证账户', 'success');
            
            // 创建用户资料（在用户确认邮箱之前，我们仍然可以创建资料）
            await createUserProfile(data.user, name, campus);
            
            // 切换到登录标签
            setTimeout(() => {
                switchTab('login');
                showMessage('验证邮箱后即可登录', 'info');
            }, 2000);
        } else {
            // 如果不需要邮箱验证（例如在开发环境中）
            showMessage('注册成功！', 'success');
            
            // 创建用户资料
            if (data.user) {
                await createUserProfile(data.user, name, campus);
            }
            
            // 跳转到首页
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 1500);
        }
        
    } catch (error) {
        console.error('注册失败:', error);
        handleAuthError(error);
    } finally {
        // 恢复按钮状态
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}

// 处理Google登录
async function handleGoogleLogin() {
    try {
        const { data, error } = await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo: window.location.origin
            }
        });
        
        if (error) throw error;
        
    } catch (error) {
        console.error('Google登录失败:', error);
        showMessage('Google登录失败，请稍后重试', 'error');
    }
}

// 处理忘记密码
async function handleForgotPassword(e) {
    e.preventDefault();
    
    const email = prompt('请输入您的邮箱地址，我们将发送重置密码链接：');
    
    if (!email) return;
    
    // 简单验证邮箱格式
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        showMessage('请输入有效的邮箱地址', 'error');
        return;
    }
    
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
                username: user.user_metadata?.full_name || user.email?.split('@')[0] || '未设置',
                full_name: user.user_metadata?.full_name || '',
                email: user.email || '',
                bio: `来自${user.user_metadata?.campus || '未填写'}的校园书享用户`,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
                last_login: new Date().toISOString(),
                trust_score: 50, // 初始信用分
                borrowed_count: 0,
                shared_count: 0,
                on_time_return_rate: 0
            };
            
            const { error: insertError } = await supabase
                .from('users')
                .insert(userData);
                
            if (insertError) throw insertError;
        } else {
            // 如果用户资料已存在，更新最后登录时间
            const { error: updateError } = await supabase
                .from('users')
                .update({ 
                    updated_at: new Date().toISOString(),
                    last_login: new Date().toISOString()
                })
                .eq('id', user.id);
                
            if (updateError) throw updateError;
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
            username: name,
            full_name: name,
            email: user.email || '',
            bio: `来自${campus}的校园书享用户`,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            trust_score: 50, // 初始信用分
            borrowed_count: 0,
            shared_count: 0,
            on_time_return_rate: 0
        };
        
        const { error } = await supabase
            .from('users')
            .insert(userData);
            
        if (error) throw error;
        
        console.log('用户资料创建成功');
    } catch (error) {
        console.error('创建用户资料失败:', error);
        // 不显示错误，以免影响注册流程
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
    } else if (error.message.includes('duplicate key')) {
        message = '该邮箱已被注册，请直接登录或找回密码';
    } else if (error.message.includes('security')) {
        message = '为了安全，请稍后再试';
    } else if (error.message.includes('network')) {
        message = '网络连接失败，请检查网络后重试';
    } else if (error.message.includes('timeout')) {
        message = '请求超时，请稍后再试';
    } else if (error.message && typeof error.message === 'string') {
        message = error.message;
    }
    
    showMessage(message, 'error');
}

// 显示消息
function showMessage(message, type = 'info') {
    // 移除现有消息
    const existingMessages = messageContainer.querySelectorAll('.message');
    existingMessages.forEach(msg => msg.remove());
    
    // 创建新消息
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${type}`;
    messageDiv.textContent = message;
    
    // 添加到容器
    messageContainer.appendChild(messageDiv);
    
    // 设置自动移除
    const autoRemove = setTimeout(() => {
        messageDiv.remove();
    }, 5000);
    
    // 点击移除
    messageDiv.addEventListener('click', () => {
        clearTimeout(autoRemove);
        messageDiv.remove();
    });
}