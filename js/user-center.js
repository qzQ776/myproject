// 初始化Supabase客户端
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// DOM元素
const userNameEl = document.getElementById('user-name');
const userEmailEl = document.getElementById('user-email');
const sharedCountEl = document.getElementById('shared-count');
const borrowedCountEl = document.getElementById('borrowed-count');
const creditScoreEl = document.getElementById('credit-score');
const editProfileBtn = document.getElementById('edit-profile-btn');
const logoutBtn = document.getElementById('logout-btn');
const editProfileModal = document.getElementById('edit-profile-modal');
const editProfileForm = document.getElementById('edit-profile-form');
const cancelEditProfileBtn = document.getElementById('cancel-edit-profile');
const myBooksGrid = document.getElementById('my-books-grid');
const borrowedBooksList = document.getElementById('borrowed-books-list');
const requestsList = document.getElementById('requests-list');
const favoritesGrid = document.getElementById('favorites-grid');
const closeModalBtns = document.querySelectorAll('.close');

// 当前用户数据
let currentUser = null;
let myBooks = [];
let borrowedBooks = [];
let borrowRequests = [];
let favorites = [];

// 页面加载时初始化
document.addEventListener('DOMContentLoaded', async () => {
    await checkUserAuth();
    await loadUserData();
    setupEventListeners();
    setupTabListeners();
});

// 检查用户认证状态
async function checkUserAuth() {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            showMessage('请先登录后访问此页面', 'error');
            setTimeout(() => {
                window.location.href = 'login.html';
            }, 2000);
            return;
        }
        
        currentUser = user;
        await updateUserProfile();
        
    } catch (error) {
        console.error('检查用户认证状态失败:', error);
        showMessage('认证失败，请重新登录', 'error');
        setTimeout(() => {
            window.location.href = 'login.html';
        }, 2000);
    }
}

// 加载用户数据
async function loadUserData() {
    try {
        await Promise.all([
            loadMyBooks(),
            loadBorrowedBooks(),
            loadBorrowRequests(),
            loadFavorites()
        ]);
    } catch (error) {
        console.error('加载用户数据失败:', error);
        showMessage('加载数据失败，请刷新页面重试', 'error');
    }
}

// 更新用户资料显示
async function updateUserProfile() {
    try {
        const { data, error } = await supabase
            .from('users')
            .select('*')
            .eq('id', currentUser.id)
            .single();
            
        if (error && error.code !== 'PGRST116') {
            throw error;
        }
        
        if (data) {
            userNameEl.textContent = data.name;
            userEmailEl.textContent = data.email;
            sharedCountEl.textContent = data.shared_count || 0;
            borrowedCountEl.textContent = data.borrowed_count || 0;
            creditScoreEl.textContent = data.credit_score || 100;
        } else {
            // 如果用户资料不存在，创建默认资料
            await createDefaultProfile();
        }
        
    } catch (error) {
        console.error('更新用户资料显示失败:', error);
    }
}

// 创建默认用户资料
async function createDefaultProfile() {
    try {
        const userProfile = {
            id: currentUser.id,
            email: currentUser.email,
            name: currentUser.user_metadata?.name || currentUser.email.split('@')[0],
            campus: currentUser.user_metadata?.campus || '未填写',
            credit_score: 100,
            shared_count: 0,
            borrowed_count: 0,
            created_at: new Date().toISOString()
        };
        
        const { error } = await supabase
            .from('users')
            .insert(userProfile);
            
        if (error) throw error;
        
        await updateUserProfile();
    } catch (error) {
        console.error('创建默认用户资料失败:', error);
    }
}

// 设置事件监听器
function setupEventListeners() {
    editProfileBtn.addEventListener('click', openEditProfileModal);
    logoutBtn.addEventListener('click', handleLogout);
    editProfileForm.addEventListener('submit', handleEditProfile);
    cancelEditProfileBtn.addEventListener('click', closeEditProfileModal);
    
    closeModalBtns.forEach(btn => {
        btn.addEventListener('click', closeEditProfileModal);
    });
    
    // 点击模态框外部关闭
    editProfileModal.addEventListener('click', (e) => {
        if (e.target === editProfileModal) {
            closeEditProfileModal();
        }
    });
}

// 设置标签页监听器
function setupTabListeners() {
    const tabButtons = document.querySelectorAll('.tab-btn');
    
    tabButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const tabName = btn.dataset.tab;
            switchTab(tabName);
        });
    });
}

// 切换标签页
function switchTab(tabName) {
    // 更新按钮状态
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.tab === tabName) {
            btn.classList.add('active');
        }
    });
    
    // 更新内容显示
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active');
    });
    
    document.getElementById(tabName).classList.add('active');
}

// 加载我分享的书籍
async function loadMyBooks() {
    try {
        myBooksGrid.innerHTML = '<div class="loading">加载中...</div>';
        
        const { data, error } = await supabase
            .from('books')
            .select('*')
            .eq('owner_id', currentUser.id)
            .order('created_at', { ascending: false });
            
        if (error) throw error;
        
        myBooks = data || [];
        renderMyBooks(myBooks);
        
    } catch (error) {
        console.error('加载我的书籍失败:', error);
        myBooksGrid.innerHTML = '<p>加载书籍失败，请刷新重试</p>';
    }
}

// 渲染我分享的书籍
function renderMyBooks(books) {
    if (!books || books.length === 0) {
        myBooksGrid.innerHTML = `
            <div class="empty-state">
                <p>还没有分享任何书籍</p>
                <a href="add-book.html" class="btn-primary">分享第一本书</a>
            </div>
        `;
        return;
    }
    
    myBooksGrid.innerHTML = books.map(book => createMyBookCard(book)).join('');
    
    // 添加事件监听器
    document.querySelectorAll('.book-actions button').forEach(btn => {
        btn.addEventListener('click', handleBookAction);
    });
}

// 创建我的书籍卡片
function createMyBookCard(book) {
    const createdAt = new Date(book.created_at).toLocaleDateString('zh-CN');
    const statusLabel = book.status === 'available' ? '可借阅' : '已借出';
    const statusClass = book.status === 'available' ? 'status-available' : 'status-borrowed';
    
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
                    <span class="book-category">${book.category}</span>
                    <span class="book-status ${statusClass}">${statusLabel}</span>
                </div>
                <div class="book-date">
                    <i class="icon">📅</i> ${createdAt}
                </div>
                <div class="book-actions">
                    <button class="btn-edit" data-action="edit" data-id="${book.id}">编辑</button>
                    ${book.status === 'available' ? 
                        `<button class="btn-delete" data-action="delete" data-id="${book.id}">删除</button>` : 
                        `<button class="btn-return" data-action="return" data-id="${book.id}">标记归还</button>`
                    }
                </div>
            </div>
        </div>
    `;
}

// 加载我借阅的书籍
async function loadBorrowedBooks() {
    try {
        borrowedBooksList.innerHTML = '<div class="loading">加载中...</div>';
        
        const { data, error } = await supabase
            .from('borrow_records')
            .select(`
                *,
                books:book_id (
                    title, author, cover_url, category, condition
                ),
                owners:owner_id (
                    name, campus, contact_info
                )
            `)
            .eq('borrower_id', currentUser.id)
            .eq('status', 'active')
            .order('borrow_date', { ascending: false });
            
        if (error) throw error;
        
        borrowedBooks = data || [];
        renderBorrowedBooks(borrowedBooks);
        
    } catch (error) {
        console.error('加载借阅书籍失败:', error);
        borrowedBooksList.innerHTML = '<p>加载借阅记录失败，请刷新重试</p>';
    }
}

// 渲染借阅的书籍
function renderBorrowedBooks(books) {
    if (!books || books.length === 0) {
        borrowedBooksList.innerHTML = `
            <div class="empty-state">
                <p>还没有借阅任何书籍</p>
                <a href="index.html" class="btn-primary">去借阅书籍</a>
            </div>
        `;
        return;
    }
    
    borrowedBooksList.innerHTML = books.map(record => createBorrowedBookItem(record)).join('');
    
    // 添加事件监听器
    document.querySelectorAll('.btn-return-book').forEach(btn => {
        btn.addEventListener('click', handleReturnBook);
    });
}

// 创建借阅书籍项
function createBorrowedBookItem(record) {
    const borrowDate = new Date(record.borrow_date).toLocaleDateString('zh-CN');
    const expectedReturnDate = new Date(record.expected_return_date).toLocaleDateString('zh-CN');
    
    return `
        <div class="borrow-item" data-id="${record.id}">
            <div class="borrow-cover">
                ${record.books.cover_url 
                    ? `<img src="${record.books.cover_url}" alt="${record.books.title}">` 
                    : `<img src="https://picsum.photos/seed/book${record.id}/100/140.jpg" alt="${record.books.title}">`
                }
            </div>
            <div class="borrow-info">
                <h4 class="borrow-title">${record.books.title}</h4>
                <p class="borrow-author">作者: ${record.books.author}</p>
                <div class="borrow-meta">
                    <span class="borrow-category">${record.books.category}</span>
                    <span class="borrow-condition">${record.books.condition}</span>
                </div>
                <div class="borrow-dates">
                    <p><strong>借阅日期:</strong> ${borrowDate}</p>
                    <p><strong>应还日期:</strong> ${expectedReturnDate}</p>
                </div>
                <div class="borrow-owner">
                    <p><strong>书籍所有者:</strong> ${record.owners.name}</p>
                    <p><strong>联系方式:</strong> ${record.owners.contact_info}</p>
                </div>
                <div class="borrow-actions">
                    <button class="btn-return-book" data-id="${record.id}">标记归还</button>
                </div>
            </div>
        </div>
    `;
}

// 加载借阅申请
async function loadBorrowRequests() {
    try {
        requestsList.innerHTML = '<div class="loading">加载中...</div>';
        
        const { data, error } = await supabase
            .from('borrow_requests')
            .select(`
                *,
                books:book_id (
                    title, author, cover_url
                )
            `)
            .in('book_id', myBooks.map(book => book.id))
            .order('created_at', { ascending: false });
            
        if (error) throw error;
        
        borrowRequests = data || [];
        renderBorrowRequests(borrowRequests);
        
    } catch (error) {
        console.error('加载借阅申请失败:', error);
        requestsList.innerHTML = '<p>加载申请失败，请刷新重试</p>';
    }
}

// 渲染借阅申请
function renderBorrowRequests(requests) {
    if (!requests || requests.length === 0) {
        requestsList.innerHTML = `
            <div class="empty-state">
                <p>还没有收到任何申请</p>
            </div>
        `;
        return;
    }
    
    requestsList.innerHTML = requests.map(request => createRequestItem(request)).join('');
    
    // 添加事件监听器
    document.querySelectorAll('.btn-approve').forEach(btn => {
        btn.addEventListener('click', handleApproveRequest);
    });
    
    document.querySelectorAll('.btn-reject').forEach(btn => {
        btn.addEventListener('click', handleRejectRequest);
    });
}

// 创建申请项
function createRequestItem(request) {
    const createdAt = new Date(request.created_at).toLocaleDateString('zh-CN');
    const statusClass = request.status === 'pending' ? 'status-pending' : 
                      request.status === 'approved' ? 'status-approved' : 'status-rejected';
    const statusText = request.status === 'pending' ? '待处理' : 
                     request.status === 'approved' ? '已同意' : '已拒绝';
    
    return `
        <div class="request-item" data-id="${request.id}">
            <div class="request-book">
                ${request.books.cover_url 
                    ? `<img src="${request.books.cover_url}" alt="${request.books.title}">` 
                    : `<img src="https://picsum.photos/seed/book${request.id}/80/112.jpg" alt="${request.books.title}">`
                }
                <div class="request-book-info">
                    <h4>${request.books.title}</h4>
                    <p>作者: ${request.books.author}</p>
                </div>
            </div>
            <div class="request-details">
                <div class="request-borrower">
                    <p><strong>申请人:</strong> ${request.borrower_name}</p>
                    <p><strong>联系方式:</strong> ${request.borrower_contact}</p>
                    <p><strong>借阅时长:</strong> ${request.duration}</p>
                </div>
                ${request.message ? 
                    `<div class="request-message">
                        <p><strong>留言:</strong> ${request.message}</p>
                    </div>` : ''
                }
                <div class="request-meta">
                    <p><strong>申请时间:</strong> ${createdAt}</p>
                    <p><strong>状态:</strong> <span class="${statusClass}">${statusText}</span></p>
                </div>
                ${request.status === 'pending' ? 
                    `<div class="request-actions">
                        <button class="btn-approve" data-id="${request.id}">同意</button>
                        <button class="btn-reject" data-id="${request.id}">拒绝</button>
                    </div>` : ''
                }
            </div>
        </div>
    `;
}

// 加载收藏
async function loadFavorites() {
    try {
        favoritesGrid.innerHTML = '<div class="loading">加载中...</div>';
        
        const { data, error } = await supabase
            .from('favorites')
            .select(`
                *,
                books:book_id (
                    title, author, cover_url, category, condition, location, users:owner_id (name)
                )
            `)
            .eq('user_id', currentUser.id)
            .order('created_at', { ascending: false });
            
        if (error) throw error;
        
        favorites = data || [];
        renderFavorites(favorites);
        
    } catch (error) {
        console.error('加载收藏失败:', error);
        favoritesGrid.innerHTML = '<p>加载收藏失败，请刷新重试</p>';
    }
}

// 渲染收藏
function renderFavorites(favorites) {
    if (!favorites || favorites.length === 0) {
        favoritesGrid.innerHTML = `
            <div class="empty-state">
                <p>还没有收藏任何书籍</p>
                <a href="index.html" class="btn-primary">去发现好书</a>
            </div>
        `;
        return;
    }
    
    const favoriteBooks = favorites.map(fav => fav.books);
    favoritesGrid.innerHTML = favoriteBooks.map(book => createFavoriteBookCard(book)).join('');
    
    // 添加事件监听器
    document.querySelectorAll('.btn-unfavorite').forEach(btn => {
        btn.addEventListener('click', handleUnfavorite);
    });
}

// 创建收藏书籍卡片
function createFavoriteBookCard(book) {
    const createdAt = new Date().toLocaleDateString('zh-CN');
    
    return `
        <div class="book-card favorite-card" data-id="${book.id}">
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
                    <span class="book-category">${book.category}</span>
                    <span class="book-condition">${book.condition}</span>
                </div>
                <div class="book-location">
                    <i class="icon">📍</i> ${book.location}
                </div>
                <div class="book-owner">
                    <i class="icon">👤</i> ${book.users?.name || '匿名用户'}
                </div>
                <div class="book-actions">
                    <a href="book-detail.html?id=${book.id}" class="btn-detail">查看详情</a>
                    <button class="btn-unfavorite" data-id="${book.id}">取消收藏</button>
                </div>
            </div>
        </div>
    `;
}

// 处理书籍操作
async function handleBookAction(e) {
    const action = e.target.dataset.action;
    const bookId = e.target.dataset.id;
    
    if (!action || !bookId) return;
    
    if (action === 'edit') {
        window.location.href = `add-book.html?id=${bookId}`;
    } else if (action === 'delete') {
        if (confirm('确定要删除这本书吗？此操作不可撤销。')) {
            await deleteBook(bookId);
        }
    } else if (action === 'return') {
        if (confirm('确定这本书已归还吗？')) {
            await markBookReturned(bookId);
        }
    }
}

// 删除书籍
async function deleteBook(bookId) {
    try {
        // 先删除相关的借阅申请
        await supabase
            .from('borrow_requests')
            .delete()
            .eq('book_id', bookId);
            
        // 删除书籍
        const { error } = await supabase
            .from('books')
            .delete()
            .eq('id', bookId);
            
        if (error) throw error;
        
        showMessage('书籍删除成功', 'success');
        await loadMyBooks();
        
    } catch (error) {
        console.error('删除书籍失败:', error);
        showMessage('删除失败，请稍后重试', 'error');
    }
}

// 标记书籍归还
async function markBookReturned(bookId) {
    try {
        // 查找活跃的借阅记录
        const { data: records, error: fetchError } = await supabase
            .from('borrow_records')
            .select('*')
            .eq('book_id', bookId)
            .eq('status', 'active')
            .single();
            
        if (fetchError) throw fetchError;
        
        // 更新借阅记录
        const { error: updateError } = await supabase
            .from('borrow_records')
            .update({ 
                status: 'returned',
                return_date: new Date().toISOString().split('T')[0]
            })
            .eq('id', records.id);
            
        if (updateError) throw updateError;
        
        // 更新书籍状态
        const { error: bookError } = await supabase
            .from('books')
            .update({ status: 'available' })
            .eq('id', bookId);
            
        if (bookError) throw bookError;
        
        showMessage('书籍已标记为归还', 'success');
        await loadMyBooks();
        await loadBorrowRequests();
        
    } catch (error) {
        console.error('标记归还失败:', error);
        showMessage('操作失败，请稍后重试', 'error');
    }
}

// 处理借阅申请同意
async function handleApproveRequest(e) {
    const requestId = e.target.dataset.id;
    
    if (!confirm('确定同意此借阅申请吗？')) return;
    
    try {
        // 获取申请详情
        const { data: request, error: fetchError } = await supabase
            .from('borrow_requests')
            .select('*')
            .eq('id', requestId)
            .single();
            
        if (fetchError) throw fetchError;
        
        // 更新申请状态
        const { error: updateError } = await supabase
            .from('borrow_requests')
            .update({ status: 'approved' })
            .eq('id', requestId);
            
        if (updateError) throw updateError;
        
        // 创建借阅记录
        const expectedReturnDate = calculateReturnDate(request.duration);
        const { error: recordError } = await supabase
            .from('borrow_records')
            .insert({
                book_id: request.book_id,
                owner_id: currentUser.id,
                borrower_id: request.borrower_id,
                borrow_date: new Date().toISOString().split('T')[0],
                expected_return_date: expectedReturnDate,
                status: 'active'
            });
            
        if (recordError) throw recordError;
        
        // 更新书籍状态
        const { error: bookError } = await supabase
            .from('books')
            .update({ status: 'borrowed' })
            .eq('id', request.book_id);
            
        if (bookError) throw bookError;
        
        // 创建通知
        await createNotification(
            request.borrower_id,
            '借阅申请已批准',
            `您的借阅申请《${request.books.title}》已被批准`,
            'borrow_approved',
            request.book_id
        );
        
        showMessage('已同意借阅申请', 'success');
        await loadBorrowRequests();
        await loadMyBooks();
        
    } catch (error) {
        console.error('同意申请失败:', error);
        showMessage('操作失败，请稍后重试', 'error');
    }
}

// 处理借阅申请拒绝
async function handleRejectRequest(e) {
    const requestId = e.target.dataset.id;
    
    if (!confirm('确定拒绝此借阅申请吗？')) return;
    
    try {
        // 更新申请状态
        const { error } = await supabase
            .from('borrow_requests')
            .update({ status: 'rejected' })
            .eq('id', requestId);
            
        if (error) throw error;
        
        // 获取请求详情以创建通知
        const { data: request } = await supabase
            .from('borrow_requests')
            .select(`
                *,
                books:book_id (title)
            `)
            .eq('id', requestId)
            .single();
            
        if (request) {
            await createNotification(
                request.borrower_id,
                '借阅申请已拒绝',
                `您的借阅申请《${request.books.title}》已被拒绝`,
                'borrow_rejected',
                request.book_id
            );
        }
        
        showMessage('已拒绝借阅申请', 'success');
        await loadBorrowRequests();
        
    } catch (error) {
        console.error('拒绝申请失败:', error);
        showMessage('操作失败，请稍后重试', 'error');
    }
}

// 处理归还书籍
async function handleReturnBook(e) {
    const recordId = e.target.dataset.id;
    
    if (!confirm('确定这本书已归还吗？')) return;
    
    try {
        // 更新借阅记录
        const { error: updateError } = await supabase
            .from('borrow_records')
            .update({ 
                status: 'returned',
                return_date: new Date().toISOString().split('T')[0]
            })
            .eq('id', recordId);
            
        if (updateError) throw updateError;
        
        // 获取记录详情以更新书籍状态
        const { data: record } = await supabase
            .from('borrow_records')
            .select('book_id')
            .eq('id', recordId)
            .single();
            
        if (record) {
            // 更新书籍状态为可借阅
            const { error: bookError } = await supabase
                .from('books')
                .update({ status: 'available' })
                .eq('id', record.book_id);
                
            if (bookError) throw bookError;
        }
        
        showMessage('书籍归还成功', 'success');
        await loadBorrowedBooks();
        
    } catch (error) {
        console.error('归还书籍失败:', error);
        showMessage('操作失败，请稍后重试', 'error');
    }
}

// 处理取消收藏
async function handleUnfavorite(e) {
    const bookId = e.target.dataset.id;
    
    try {
        await supabase
            .from('favorites')
            .delete()
            .eq('user_id', currentUser.id)
            .eq('book_id', bookId);
            
        showMessage('已取消收藏', 'success');
        await loadFavorites();
        
    } catch (error) {
        console.error('取消收藏失败:', error);
        showMessage('操作失败，请稍后重试', 'error');
    }
}

// 打开编辑资料模态框
function openEditProfileModal() {
    editProfileModal.style.display = 'block';
    
    // 填充当前信息
    document.getElementById('profile-name').value = userNameEl.textContent;
    document.getElementById('profile-email').value = userEmailEl.textContent;
    
    // 获取详细用户信息
    loadProfileDetails();
}

// 加载用户详细信息
async function loadProfileDetails() {
    try {
        const { data, error } = await supabase
            .from('users')
            .select('*')
            .eq('id', currentUser.id)
            .single();
            
        if (error && error.code !== 'PGRST116') {
            throw error;
        }
        
        if (data) {
            document.getElementById('profile-phone').value = data.phone || '';
            document.getElementById('profile-campus').value = data.campus || '';
            document.getElementById('profile-major').value = data.major || '';
        }
    } catch (error) {
        console.error('加载用户详细信息失败:', error);
    }
}

// 关闭编辑资料模态框
function closeEditProfileModal() {
    editProfileModal.style.display = 'none';
}

// 处理编辑资料
async function handleEditProfile(e) {
    e.preventDefault();
    
    const name = document.getElementById('profile-name').value;
    const email = document.getElementById('profile-email').value;
    const phone = document.getElementById('profile-phone').value;
    const campus = document.getElementById('profile-campus').value;
    const major = document.getElementById('profile-major').value;
    
    if (!name || !email) {
        showMessage('请填写姓名和邮箱', 'error');
        return;
    }
    
    try {
        // 更新用户表信息
        const { error: updateError } = await supabase
            .from('users')
            .update({
                name,
                email,
                phone,
                campus,
                major,
                updated_at: new Date().toISOString()
            })
            .eq('id', currentUser.id);
            
        if (updateError) throw updateError;
        
        // 更新认证用户信息
        const { error: authError } = await supabase.auth.updateUser({
            email,
            data: {
                name,
                campus
            }
        });
            
        if (authError) throw authError;
        
        showMessage('个人资料更新成功', 'success');
        closeEditProfileModal();
        await updateUserProfile();
        
    } catch (error) {
        console.error('更新个人资料失败:', error);
        showMessage('更新失败，请稍后重试', 'error');
    }
}

// 处理退出登录
async function handleLogout() {
    try {
        await supabase.auth.signOut();
        window.location.href = 'index.html';
    } catch (error) {
        console.error('退出登录失败:', error);
        showMessage('退出失败，请稍后重试', 'error');
    }
}

// 计算归还日期
function calculateReturnDate(duration) {
    const now = new Date();
    
    if (duration.includes('周')) {
        const weeks = parseInt(duration);
        now.setDate(now.getDate() + (weeks * 7));
    } else if (duration.includes('个月')) {
        const months = parseInt(duration);
        now.setMonth(now.getMonth() + months);
    } else if (duration.includes('学期')) {
        // 假设一个学期为4个月
        now.setMonth(now.getMonth() + 4);
    }
    
    return now.toISOString().split('T')[0];
}

// 创建通知
async function createNotification(userId, title, message, type, relatedId) {
    try {
        await supabase
            .from('notifications')
            .insert({
                user_id: userId,
                title,
                message,
                type,
                related_id: relatedId
            });
    } catch (error) {
        console.error('创建通知失败:', error);
    }
}

// 显示消息
function showMessage(message, type = 'info') {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${type}`;
    messageDiv.textContent = message;
    
    document.body.appendChild(messageDiv);
    
    // 3秒后自动消失
    setTimeout(() => {
        messageDiv.remove();
    }, 3000);
}