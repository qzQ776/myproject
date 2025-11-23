// 初始化Supabase客户端
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// DOM元素
const addBookForm = document.getElementById('add-book-form');
const cancelBtn = document.getElementById('cancel-add-book');
const uploadCoverBtn = document.getElementById('upload-cover-btn');
const bookCoverInput = document.getElementById('book-cover');
const coverPreview = document.getElementById('cover-preview');
const borrowTypeSelect = document.getElementById('borrow-type');
const depositGroup = document.getElementById('deposit-group');
const rentGroup = document.getElementById('rent-group');
const messageContainer = document.getElementById('message-container');

// 书籍封面预览
uploadCoverBtn.addEventListener('click', () => {
    bookCoverInput.click();
});

bookCoverInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
            coverPreview.innerHTML = `
                <img src="${event.target.result}" alt="书籍封面" class="preview-image">
                <button type="button" class="remove-image" id="remove-cover">✕</button>
            `;
            
            // 添加删除图片的功能
            document.getElementById('remove-cover').addEventListener('click', () => {
                bookCoverInput.value = '';
                coverPreview.innerHTML = `
                    <div class="upload-placeholder">
                        <span>📷</span>
                        <p>点击上传书籍封面</p>
                    </div>
                `;
            });
        };
        reader.readAsDataURL(file);
    }
});

// 借阅方式切换
borrowTypeSelect.addEventListener('change', () => {
    const borrowType = borrowTypeSelect.value;
    
    // 隐藏所有可选字段
    depositGroup.style.display = 'none';
    rentGroup.style.display = 'none';
    
    // 根据选择显示相应字段
    if (borrowType === 'deposit') {
        depositGroup.style.display = 'block';
    } else if (borrowType === 'rent') {
        rentGroup.style.display = 'block';
    }
});

// 显示消息提示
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

// 表单验证
function validateForm(formData) {
    // 检查必填字段
    if (!formData.title.trim()) {
        showMessage('请输入书名', 'error');
        return false;
    }
    if (!formData.author.trim()) {
        showMessage('请输入作者', 'error');
        return false;
    }
    if (!formData.category) {
        showMessage('请选择书籍分类', 'error');
        return false;
    }
    if (!formData.condition) {
        showMessage('请选择书籍状况', 'error');
        return false;
    }
    if (!formData.contactInfo.trim()) {
        showMessage('请输入联系方式', 'error');
        return false;
    }
    if (!formData.location.trim()) {
        showMessage('请输入取书地点', 'error');
        return false;
    }
    
    // 检查借阅方式相关字段
    if (formData.borrowType === 'deposit' && !formData.deposit) {
        showMessage('请输入押金金额', 'error');
        return false;
    }
    if (formData.borrowType === 'rent' && !formData.rentFee) {
        showMessage('请输入租赁费用', 'error');
        return false;
    }
    
    return true;
}

// 上传书籍封面到Supabase Storage
async function uploadBookCover(file, bookId) {
    try {
        const fileName = `book-covers/${bookId}/${Date.now()}.${file.name.split('.').pop()}`;
        const { data, error } = await supabase.storage
            .from('book-covers')
            .upload(fileName, file);
            
        if (error) throw error;
        
        // 获取公开URL
        const { data: { publicUrl } } = supabase.storage
            .from('book-covers')
            .getPublicUrl(fileName);
            
        return publicUrl;
    } catch (error) {
        console.error('上传封面失败:', error);
        showMessage('上传书籍封面失败，请重试', 'error');
        return null;
    }
}

// 提交表单
addBookForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    // 收集表单数据
    const formData = {
        title: document.getElementById('book-title').value,
        author: document.getElementById('book-author').value,
        isbn: document.getElementById('book-isbn').value,
        category: document.getElementById('book-category').value,
        description: document.getElementById('book-description').value,
        condition: document.getElementById('book-condition').value,
        publishYear: document.getElementById('publish-year').value,
        contactInfo: document.getElementById('contact-info').value,
        location: document.getElementById('location').value,
        availableTime: document.getElementById('available-time').value,
        borrowType: document.getElementById('borrow-type').value,
        deposit: document.getElementById('deposit').value,
        rentFee: document.getElementById('rent-fee').value
    };
    
    // 收集书籍特点
    const features = [];
    document.querySelectorAll('input[name="features"]:checked').forEach(checkbox => {
        features.push(checkbox.value);
    });
    formData.features = features.join(', ');
    
    // 验证表单
    if (!validateForm(formData)) {
        return;
    }
    
    try {
        // 检查用户是否登录
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            showMessage('请先登录后再发布书籍', 'error');
            setTimeout(() => {
                window.location.href = 'login.html';
            }, 2000);
            return;
        }
        
        // 显示加载状态
        const submitBtn = addBookForm.querySelector('button[type="submit"]');
        const originalText = submitBtn.textContent;
        submitBtn.disabled = true;
        submitBtn.textContent = '发布中...';
        
        // 先插入书籍记录，获取书籍ID
        const { data: bookData, error: bookError } = await supabase
            .from('books')
            .insert({
                title: formData.title,
                author: formData.author,
                isbn: formData.isbn,
                category: formData.category,
                description: formData.description,
                condition: formData.condition,
                publish_year: formData.publishYear,
                features: formData.features,
                contact_info: formData.contactInfo,
                location: formData.location,
                available_time: formData.availableTime,
                borrow_type: formData.borrowType,
                deposit_amount: formData.deposit,
                rent_fee: formData.rentFee,
                owner_id: user.id,
                status: 'available'
            })
            .select();
            
        if (bookError) throw bookError;
        
        const bookId = bookData[0].id;
        
        // 如果有上传封面，上传到Supabase Storage并更新书籍记录
        const coverFile = bookCoverInput.files[0];
        if (coverFile) {
            const coverUrl = await uploadBookCover(coverFile, bookId);
            
            if (coverUrl) {
                await supabase
                    .from('books')
                    .update({ cover_url: coverUrl })
                    .eq('id', bookId);
            }
        }
        
        // 显示成功消息
        showMessage('书籍发布成功！', 'success');
        
        // 重置表单
        addBookForm.reset();
        coverPreview.innerHTML = `
            <div class="upload-placeholder">
                <span>📷</span>
                <p>点击上传书籍封面</p>
            </div>
        `;
        
        // 恢复按钮状态
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
        
        // 2秒后跳转到用户中心
        setTimeout(() => {
            window.location.href = 'user-center.html';
        }, 2000);
        
    } catch (error) {
        console.error('发布书籍失败:', error);
        showMessage('发布书籍失败，请重试', 'error');
        
        // 恢复按钮状态
        const submitBtn = addBookForm.querySelector('button[type="submit"]');
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
    }
});

// 取消按钮
cancelBtn.addEventListener('click', () => {
    if (confirm('确定要取消发布书籍吗？已填写的内容将会丢失。')) {
        window.history.back();
    }
});

// 页面加载时检查用户登录状态
document.addEventListener('DOMContentLoaded', async () => {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            showMessage('请先登录后再发布书籍', 'error');
            setTimeout(() => {
                window.location.href = 'login.html';
            }, 2000);
        } else {
            // 更新导航栏显示
            const loginBtn = document.getElementById('login-btn');
            loginBtn.textContent = '退出登录';
            loginBtn.addEventListener('click', async (e) => {
                e.preventDefault();
                await supabase.auth.signOut();
                window.location.href = 'index.html';
            });
        }
    } catch (error) {
        console.error('检查登录状态失败:', error);
    }
});