// 初始化Supabase客户端
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// DOM元素
const bookDetailContent = document.getElementById('book-detail-content');
const relatedBooksGrid = document.getElementById('related-books-grid');
const borrowForm = document.getElementById('borrow-form');
const messageContainer = document.getElementById('message-container');

// 当前书籍数据
let currentBook = null;
let currentUser = null;

// 页面加载时获取书籍ID并加载数据
document.addEventListener('DOMContentLoaded', async () => {
    const urlParams = new URLSearchParams(window.location.search);
    const bookId = urlParams.get('id');
    
    if (!bookId) {
        showError('未指定书籍ID');
        return;
    }
    
    await loadBookDetails(bookId);
    await loadRelatedBooks(bookId);
    setupEventListeners();
    await checkUserAuth();
});

// 设置事件监听器
function setupEventListeners() {
    if (borrowForm) {
        borrowForm.addEventListener('submit', handleBorrowRequest);
    }
}

// 检查用户认证状态
async function checkUserAuth() {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        currentUser = user;
        
        const loginBtn = document.getElementById('login-btn');
        if (user) {
            loginBtn.textContent = '退出登录';
            loginBtn.addEventListener('click', async (e) => {
                e.preventDefault();
                await supabase.auth.signOut();
                window.location.reload();
            });
        } else {
            loginBtn.textContent = '登录';
        }
    } catch (error) {
        console.error('检查用户认证状态失败:', error);
    }
}

// 加载书籍详情
async function loadBookDetails(bookId) {
    try {
        bookDetailContent.innerHTML = '<div class="loading">加载中...</div>';
        
        const { data: book, error } = await supabase
            .from('books')
            .select('*, users(name, campus, phone, email)')
            .eq('id', bookId)
            .single();
            
        if (error) throw error;
        
        if (!book) {
            showError('未找到该书籍');
            return;
        }
        
        currentBook = book;
        renderBookDetail(book);
        
    } catch (error) {
        console.error('加载书籍详情失败:', error);
        showError('加载书籍详情失败，请稍后重试');
    }
}

// 加载相关书籍
async function loadRelatedBooks(bookId) {
    try {
        if (!currentBook) return;
        
        const { data: books, error } = await supabase
            .from('books')
            .select('*, users(name, campus)')
            .eq('category', currentBook.category)
            .eq('status', 'available')
            .neq('id', bookId)
            .limit(6);
            
        if (error) throw error;
        
        renderRelatedBooks(books || []);
        
    } catch (error) {
        console.error('加载相关书籍失败:', error);
        relatedBooksGrid.innerHTML = '<p>加载相关书籍失败</p>';
    }
}

// 渲染书籍详情
function renderBookDetail(book) {
    const createdAt = new Date(book.created_at).toLocaleDateString('zh-CN');
    const condition = getConditionLabel(book.condition);
    const categoryName = getCategoryLabel(book.category);
    
    bookDetailContent.innerHTML = `
        <div class="book-detail-container">
            <div class="book-image-section">
                <div class="book-image-large">
                    ${book.cover_url 
                        ? `<img src="${book.cover_url}" alt="${book.title}" onerror="this.src='https://picsum.photos/seed/book${book.id}/400/560.jpg'">` 
                        : `<img src="https://picsum.photos/seed/book${book.id}/400/560.jpg" alt="${book.title}">`
                    }
                </div>
                ${book.status === 'available' ? 
                    `<div class="book-status available">可借阅</div>` : 
                    `<div class="book-status unavailable">已借出</div>`
                }
            </div>
            
            <div class="book-info-section">
                <div class="book-header">
                    <h1 class="book-title">${book.title}</h1>
                    <p class="book-author">作者: ${book.author}</p>
                    ${book.isbn ? `<p class="book-isbn">ISBN: ${book.isbn}</p>` : ''}
                </div>
                
                <div class="book-meta">
                    <span class="book-category">${categoryName}</span>
                    <span class="book-condition">${condition}</span>
                    ${book.publish_year ? `<span class="publish-year">出版年份: ${book.publish_year}</span>` : ''}
                </div>
                
                ${book.description ? 
                    `<div class="book-description">
                        <h3>书籍描述</h3>
                        <p>${book.description}</p>
                    </div>` : ''
                }
                
                ${book.features ? 
                    `<div class="book-features">
                        <h3>书籍特点</h3>
                        <div class="feature-tags">
                            ${book.features.split(',').map(f => `<span class="feature-tag">${f}</span>`).join('')}
                        </div>
                    </div>` : ''
                }
                
                <div class="book-lending-info">
                    <h3>借阅信息</h3>
                    <div class="info-item">
                        <strong>借阅方式:</strong> ${getLendingTypeLabel(book.borrow_type)}
                        ${book.deposit_amount ? `<span class="deposit">押金: ¥${book.deposit_amount}</span>` : ''}
                        ${book.rent_fee ? `<span class="rent-fee">租金: ¥${book.rent_fee}/天</span>` : ''}
                    </div>
                    <div class="info-item">
                        <strong>取书地点:</strong> ${book.location}
                    </div>
                    ${book.available_time ? 
                        `<div class="info-item">
                            <strong>可取书时间:</strong> ${book.available_time}
                        </div>` : ''
                    }
                </div>
                
                <div class="book-owner-info">
                    <h3>分享者信息</h3>
                    <div class="owner-details">
                        <div class="owner-avatar">
                            <img src="https://picsum.photos/seed/user${book.owner_id}/100/100.jpg" alt="${book.users?.name || '用户'}">
                        </div>
                        <div class="owner-info">
                            <p><strong>姓名:</strong> ${book.users?.name || '匿名用户'}</p>
                            ${book.users?.campus ? `<p><strong>校区:</strong> ${book.users.campus}</p>` : ''}
                            <p><strong>联系方式:</strong> ${book.contact_info}</p>
                        </div>
                    </div>
                </div>
                
                <div class="book-actions">
                    <button class="btn-favorite" id="btn-favorite">
                        <span>❤️</span> 收藏
                    </button>
                    <button class="btn-share" id="btn-share">
                        <span>🔗</span> 分享
                    </button>
                    ${book.status === 'available' && book.owner_id !== currentUser?.id ? 
                        `<button class="btn-borrow" id="btn-borrow">申请借阅</button>` : ''
                    }
                    ${book.owner_id === currentUser?.id ? 
                        `<button class="btn-edit" id="btn-edit">编辑书籍</button>` : ''
                    }
                </div>
                
                <div class="book-footer">
                    <p>发布时间: ${createdAt}</p>
                </div>
            </div>
        </div>
    `;
    
    // 添加事件监听器
    addBookActionListeners();
}

// 渲染相关书籍
function renderRelatedBooks(books) {
    if (!books || books.length === 0) {
        relatedBooksGrid.innerHTML = '<p>暂无相关书籍</p>';
        return;
    }
    
    relatedBooksGrid.innerHTML = books.map(book => createBookCard(book)).join('');
}

// 创建书籍卡片HTML
function createBookCard(book) {
    const createdAt = new Date(book.created_at).toLocaleDateString('zh-CN');
    const condition = getConditionLabel(book.condition);
    const categoryName = getCategoryLabel(book.category);
    
    return `
        <div class="book-card" data-id="${book.id}">
            <div class="book-cover">
                ${book.cover_url 
                    ? `<img src="${book.cover_url}" alt="${book.title}" onerror="this.src='https://picsum.photos/seed/book${book.id}/200/280.jpg'">` 
                    : `<img src="https://picsum.photos/seed/book${book.id}/200/280.jpg" alt="${book.title}">`
                }
            </div>
            <div class="book-info">
                <h3 class="book-title">${book.title}</h3>
                <p class="book-author">作者: ${book.author}</p>
                <div class="book-meta">
                    <span class="book-category">${categoryName}</span>
                    <span class="book-condition">${condition}</span>
                </div>
                <div class="book-location">
                    <i class="icon">📍</i> ${book.location}
                </div>
                <div class="book-actions">
                    <a href="book-detail.html?id=${book.id}" class="btn-detail">查看详情</a>
                </div>
            </div>
        </div>
    `;
}

// 添加书籍操作监听器
function addBookActionListeners() {
    const favoriteBtn = document.getElementById('btn-favorite');
    const shareBtn = document.getElementById('btn-share');
    const borrowBtn = document.getElementById('btn-borrow');
    const editBtn = document.getElementById('btn-edit');
    
    favoriteBtn?.addEventListener('click', handleFavorite);
    shareBtn?.addEventListener('click', handleShare);
    borrowBtn?.addEventListener('click', handleBorrow);
    editBtn?.addEventListener('click', handleEdit);
}

// 处理收藏
async function handleFavorite() {
    if (!currentUser) {
        showMessage('请先登录后再收藏书籍', 'error');
        return;
    }
    
    try {
        // 检查是否已收藏
        const { data, error } = await supabase
            .from('favorites')
            .select('*')
            .eq('user_id', currentUser.id)
            .eq('book_id', currentBook.id)
            .single();
            
        if (error && error.code !== 'PGRST116') {
            throw error;
        }
        
        const favoriteBtn = document.getElementById('btn-favorite');
        
        if (data) {
            // 取消收藏
            await supabase
                .from('favorites')
                .delete()
                .eq('user_id', currentUser.id)
                .eq('book_id', currentBook.id);
                
            favoriteBtn.innerHTML = '<span>❤️</span> 收藏';
            showMessage('已取消收藏', 'success');
        } else {
            // 添加收藏
            await supabase
                .from('favorites')
                .insert({
                    user_id: currentUser.id,
                    book_id: currentBook.id
                });
                
            favoriteBtn.innerHTML = '<span>❤️</span> 已收藏';
            showMessage('收藏成功', 'success');
        }
    } catch (error) {
        console.error('收藏操作失败:', error);
        showMessage('操作失败，请稍后重试', 'error');
    }
}

// 处理分享
function handleShare() {
    const url = window.location.href;
    
    if (navigator.share) {
        navigator.share({
            title: currentBook.title,
            text: `我发现了一本好书《${currentBook.title}》，快来看看吧！`,
            url: url
        });
    } else {
        // 复制到剪贴板
        navigator.clipboard.writeText(url).then(() => {
            showMessage('链接已复制到剪贴板', 'success');
        }).catch(() => {
            showMessage('复制链接失败，请手动复制', 'error');
        });
    }
}

// 处理借阅
function handleBorrow() {
    if (!currentUser) {
        showMessage('请先登录后再申请借阅', 'error');
        return;
    }
    
    // 滚动到借阅表单
    borrowForm.scrollIntoView({ behavior: 'smooth' });
}

// 处理编辑
function handleEdit() {
    // 跳转到编辑页面
    window.location.href = `add-book.html?id=${currentBook.id}`;
}

// 处理借阅申请
async function handleBorrowRequest(e) {
    e.preventDefault();
    
    if (!currentUser) {
        showMessage('请先登录后再申请借阅', 'error');
        return;
    }
    
    if (currentUser.id === currentBook.owner_id) {
        showMessage('不能借阅自己的书籍', 'error');
        return;
    }
    
    const borrowerName = document.getElementById('borrower-name').value;
    const borrowerContact = document.getElementById('borrower-contact').value;
    const duration = document.getElementById('borrow-duration').value;
    const message = document.getElementById('borrow-message').value;
    
    if (!borrowerName || !borrowerContact || !duration) {
        showMessage('请填写所有必填字段', 'error');
        return;
    }
    
    try {
        const { error } = await supabase
            .from('borrow_requests')
            .insert({
                book_id: currentBook.id,
                borrower_id: currentUser.id,
                borrower_name: borrowerName,
                borrower_contact: borrowerContact,
                duration: duration,
                message: message,
                status: 'pending'
            });
            
        if (error) throw error;
        
        showMessage('借阅申请已提交，请等待审核', 'success');
        
        // 重置表单
        borrowForm.reset();
        
        // 创建通知给书籍所有者
        await createNotification(
            currentBook.owner_id,
            '新的借阅申请',
            `您的书籍《${currentBook.title}》收到了新的借阅申请`,
            'borrow_request',
            currentBook.id
        );
        
    } catch (error) {
        console.error('提交借阅申请失败:', error);
        showMessage('提交申请失败，请稍后重试', 'error');
    }
}

// 创建通知
async function createNotification(userId, title, message, type, relatedId) {
    try {
        await supabase
            .from('notifications')
            .insert({
                user_id: userId,
                title: title,
                message: message,
                type: type,
                related_id: relatedId
            });
    } catch (error) {
        console.error('创建通知失败:', error);
    }
}

// 获取书籍状态标签
function getConditionLabel(condition) {
    const labels = {
        '全新': '<span class="condition-excellent">全新</span>',
        '九成新': '<span class="condition-like-new">九成新</span>',
        '八成新': '<span class="condition-good">八成新</span>',
        '七成新': '<span class="condition-fair">七成新</span>',
        '六成新': '<span class="condition-acceptable">六成新</span>',
        '可用': '<span class="condition-usable">可用</span>'
    };
    return labels[condition] || condition;
}

// 获取分类标签
function getCategoryLabel(category) {
    const labels = {
        '教材': '教材教辅',
        '课外书': '课外读物',
        '考研资料': '考研资料',
        '小说': '小说文学',
        '专业书籍': '专业书籍',
        '其他': '其他'
    };
    return labels[category] || category;
}

// 获取借阅方式标签
function getLendingTypeLabel(type) {
    const labels = {
        'free': '免费借阅',
        'deposit': '需要押金',
        'rent': '租赁'
    };
    return labels[type] || type;
}

// 显示错误信息
function showError(message) {
    bookDetailContent.innerHTML = `
        <div class="error-message">
            <h2>出现错误</h2>
            <p>${message}</p>
            <a href="index.html" class="btn-back">返回首页</a>
        </div>
    `;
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