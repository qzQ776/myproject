// 初始化Supabase客户端
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// DOM元素
const searchInput = document.getElementById('search-input');
const categoryFilter = document.getElementById('category-filter');
const searchBtn = document.getElementById('search-btn');
const booksGrid = document.getElementById('books-grid');
const loading = document.getElementById('loading');
const totalBooksEl = document.getElementById('total-books');
const activeUsersEl = document.getElementById('active-users');
const borrowsCountEl = document.getElementById('borrows-count');

// 当前书籍数据
let allBooks = [];
let filteredBooks = [];

// 页面加载时获取数据
document.addEventListener('DOMContentLoaded', async () => {
    await loadInitialData();
    setupEventListeners();
    checkUserAuth();
});

// 设置事件监听器
function setupEventListeners() {
    searchBtn.addEventListener('click', handleSearch);
    searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleSearch();
    });
    categoryFilter.addEventListener('change', filterBooks);
}

// 检查用户认证状态
async function checkUserAuth() {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        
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

// 加载初始数据
async function loadInitialData() {
    try {
        showLoading(true);
        
        // 获取书籍数据
        const { data: books, error } = await supabase
            .from('books')
            .select('*, users(name, campus)')
            .eq('status', 'available')
            .order('created_at', { ascending: false });
            
        if (error) throw error;
        
        // 获取统计数据
        await fetchStatistics();
        
        allBooks = books || [];
        filteredBooks = allBooks;
        
        renderBooks(allBooks);
        showLoading(false);
        
    } catch (error) {
        console.error('加载数据失败:', error);
        showError('加载数据失败，请刷新页面重试');
        showLoading(false);
    }
}

// 获取统计数据
async function fetchStatistics() {
    try {
        // 获取书籍总数
        const { count } = await supabase
            .from('books')
            .select('*', { count: 'exact', head: true });
        totalBooksEl.textContent = count || 0;
        
        // 获取活跃用户数（假设有分享书籍的用户为活跃用户）
        const { data: activeUsers } = await supabase
            .from('books')
            .select('owner_id');
        
        const uniqueUsers = new Set(activeUsers?.map(u => u.owner_id));
        activeUsersEl.textContent = uniqueUsers.size || 0;
        
        // 获取成功借阅次数
        const { count: borrowCount } = await supabase
            .from('borrow_records')
            .select('*', { count: 'exact', head: true });
        borrowsCountEl.textContent = borrowCount || 0;
        
    } catch (error) {
        console.error('获取统计数据失败:', error);
    }
}

// 搜索处理
function handleSearch() {
    const searchTerm = searchInput.value.trim().toLowerCase();
    const category = categoryFilter.value;
    
    filteredBooks = allBooks.filter(book => {
        const matchesSearch = !searchTerm || 
            book.title.toLowerCase().includes(searchTerm) ||
            book.author.toLowerCase().includes(searchTerm) ||
            (book.isbn && book.isbn.includes(searchTerm));
            
        const matchesCategory = !category || book.category === category;
        
        return matchesSearch && matchesCategory;
    });
    
    renderBooks(filteredBooks);
}

// 筛选书籍
function filterBooks() {
    handleSearch();
}

// 渲染书籍卡片
function renderBooks(books) {
    if (!books || books.length === 0) {
        booksGrid.innerHTML = `
            <div class="empty-state">
                <p>没有找到符合条件的书籍</p>
            </div>
        `;
        return;
    }
    
    booksGrid.innerHTML = books.map(book => createBookCard(book)).join('');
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
                <div class="book-owner">
                    <i class="icon">👤</i> ${book.users?.name || '匿名用户'}
                    ${book.users?.campus ? `<span class="campus">(${book.users.campus})</span>` : ''}
                </div>
                <div class="book-date">
                    <i class="icon">📅</i> ${createdAt}
                </div>
                <div class="book-actions">
                    <a href="book-detail.html?id=${book.id}" class="btn-detail">查看详情</a>
                </div>
            </div>
        </div>
    `;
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

// 显示加载状态
function showLoading(show) {
    loading.style.display = show ? 'block' : 'none';
    if (show) {
        booksGrid.innerHTML = '';
    }
}

// 显示错误信息
function showError(message) {
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message';
    errorDiv.textContent = message;
    booksGrid.appendChild(errorDiv);
    
    setTimeout(() => {
        errorDiv.remove();
    }, 5000);
}