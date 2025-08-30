// إعداد Supabase
const SUPABASE_URL = "https://ykqsblikaqvvzrallmen.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlrcXNibGlrYXF2dnpyYWxsbWVuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTYxNDIwOTgsImV4cCI6MjA3MTcxODA5OH0.J4Gyu1TDXuvjbgwxvbQOKbnCCLA4HiJL3ss07Ly0Wqo";

const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// متغيرات عامة
let currentUser = null;
let currentPage = 'feed';
let selectedChatUser = null;

// تشغيل التطبيق عند تحميل الصفحة
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
    // تحميل الإعدادات المحفوظة عند بدء التطبيق
    loadSavedSettingsOnStart();
});

// تهيئة التطبيق
async function initializeApp() {
    try {
        // فحص حالة المستخدم
        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
            currentUser = session.user;
            showMainApp();
            loadUserData();
            loadFeed();
            loadStories();
            updateNotificationsBadge();
            updateMessagesBadge();
        } else {
            showAuth();
        }
    } catch (error) {
        console.error('خطأ في التحقق من المصادقة:', error);
        showAuth();
    }

    setupEventListeners();
}

// إعداد مستمعي الأحداث
function setupEventListeners() {
    // تبويبات المصادقة
    document.getElementById('login-tab').addEventListener('click', () => switchAuthTab('login'));
    document.getElementById('register-tab').addEventListener('click', () => switchAuthTab('register'));

    // نماذج المصادقة
    document.getElementById('login-form').addEventListener('submit', handleLogin);
    document.getElementById('register-form').addEventListener('submit', handleRegister);

    // التنقل
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            const page = e.currentTarget.getAttribute('data-page');
            switchPage(page);
        });
    });

    // نموذج النشر
    document.getElementById('post-submit').addEventListener('click', createPost);
    document.getElementById('image-upload-btn').addEventListener('click', () => {
        document.getElementById('image-upload').click();
    });

    // القائمة المنسدلة للمستخدم
    document.getElementById('user-avatar').addEventListener('click', toggleUserMenu);
    document.getElementById('logout-btn').addEventListener('click', handleLogout);
    document.getElementById('profile-btn').addEventListener('click', () => {
        toggleUserMenu();
        showEditProfile();
    });

    // زر الإشعارات في الشريط العلوي
    document.getElementById('notifications-btn').addEventListener('click', () => {
        switchPage('notifications');
    });

    // زر الرسائل في الشريط العلوي
    document.getElementById('messages-btn').addEventListener('click', () => {
        switchPage('messages');
    });

    // الرسائل
    document.getElementById('send-message').addEventListener('click', sendMessage);
    document.getElementById('message-input').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') sendMessage();
    });

    // إغلاق النافذة المنبثقة
    document.getElementById('modal-close').addEventListener('click', closeModal);
    document.getElementById('modal-overlay').addEventListener('click', (e) => {
        if (e.target === e.currentTarget) closeModal();
    });

    // البحث
    document.getElementById('search-input').addEventListener('input', handleSearch);

    // تبويبات الأصدقاء - سيتم إعدادها عند تحميل صفحة الأصدقاء
    setupFriendsTabsEventListeners();

    // الإشعارات في الوقت الفعلي
    setupRealTimeSubscriptions();
}

// تبديل تبويبات المصادقة
function switchAuthTab(tab) {
    const loginTab = document.getElementById('login-tab');
    const registerTab = document.getElementById('register-tab');
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');

    if (tab === 'login') {
        loginTab.classList.add('active');
        registerTab.classList.remove('active');
        loginForm.classList.remove('hidden');
        registerForm.classList.add('hidden');
    } else {
        registerTab.classList.add('active');
        loginTab.classList.remove('active');
        registerForm.classList.remove('hidden');
        loginForm.classList.add('hidden');
    }
}

// تسجيل الدخول
async function handleLogin(e) {
    e.preventDefault();

    const emailInput = document.getElementById('login-email');
    const passwordInput = document.getElementById('login-password');

    if (!emailInput || !passwordInput) {
        showError('خطأ في تحميل النموذج');
        return;
    }

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    try {
        const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password
        });

        if (error) throw error;

        currentUser = data.user;
        showMainApp();
        loadUserData();
        loadFeed();
        showSuccess('تم تسجيل الدخول بنجاح!');
    } catch (error) {
        showError('خطأ في تسجيل الدخول: ' + error.message);
    }
}

// إنشاء حساب جديد
async function handleRegister(e) {
    e.preventDefault();

    const nameInput = document.getElementById('register-name');
    const emailInput = document.getElementById('register-email');
    const passwordInput = document.getElementById('register-password');

    if (!nameInput || !emailInput || !passwordInput) {
        showError('خطأ في تحميل النموذج');
        return;
    }

    const name = nameInput.value.trim();
    const email = emailInput.value.trim();
    const password = passwordInput.value;

    try {
        const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: {
                data: {
                    name: name
                }
            }
        });

        if (error) throw error;

        // إنشاء ملف شخصي للمستخدم
        await createUserProfile(data.user.id, name, email);

        showSuccess('تم إنشاء الحساب بنجاح! يرجى التحقق من بريدك الإلكتروني.');
    } catch (error) {
        showError('خطأ في إنشاء الحساب: ' + error.message);
    }
}

// إنشاء ملف شخصي للمستخدم
async function createUserProfile(userId, name, email) {
    const { error } = await supabase
        .from('profiles')
        .insert([
            {
                id: userId,
                name: name,
                email: email,
                avatar_url: `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=667eea&color=fff`,
                bio: 'مرحباً بكم في ملفي الشخصي!'
            }
        ]);

    if (error) throw error;
}

// عرض التطبيق الرئيسي
function showMainApp() {
    document.getElementById('auth-container').classList.add('hidden');
    document.getElementById('app-container').classList.remove('hidden');
}

// عرض شاشة المصادقة
function showAuth() {
    document.getElementById('app-container').classList.add('hidden');
    document.getElementById('auth-container').classList.remove('hidden');
}

// تحميل بيانات المستخدم
async function loadUserData() {
    try {
        const { data, error } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', currentUser.id)
            .single();

        if (error) throw error;

        // التحقق من صلاحيات الأدمن
        checkAdminAccess(data);

        // تحديث واجهة المستخدم
        const sidebarUsername = document.getElementById('sidebar-username');
        const sidebarEmail = document.getElementById('sidebar-email');
        const sidebarAvatar = document.getElementById('sidebar-avatar');
        const userAvatar = document.getElementById('user-avatar');
        const postAvatar = document.getElementById('post-avatar');

        if (sidebarUsername) sidebarUsername.textContent = data.name;
        if (sidebarEmail) sidebarEmail.textContent = data.email;
        if (sidebarAvatar) sidebarAvatar.src = data.avatar_url;
        if (userAvatar) userAvatar.src = data.avatar_url;
        if (postAvatar) postAvatar.src = data.avatar_url;

        // تحديث الملف الشخصي
        const profileName = document.getElementById('profile-name');
        const profileBio = document.getElementById('profile-bio');
        const profileAvatar = document.getElementById('profile-avatar');

        if (profileName) {
            profileName.innerHTML = data.name + (data.verified ? ' <i class="fas fa-check-circle verified-badge" title="حساب موثق"></i>' : '');
        }
        if (profileBio) profileBio.textContent = data.bio || 'لا توجد نبذة متاحة';
        if (profileAvatar) profileAvatar.src = data.avatar_url;

        // تحميل إحصائيات الملف الشخصي
        loadProfileStats();
    } catch (error) {
        console.error('خطأ في تحميل بيانات المستخدم:', error);
    }
}

// التحقق من صلاحيات الأدمن
function checkAdminAccess(userData) {
    const adminNavBtn = document.getElementById('adminNavBtn');

    // التحقق إذا كان المستخدم أدمن (يمكن تخصيص هذا المنطق)
    const isAdmin = userData.role === 'admin' ||
                   userData.email === 'admin@example.com' ||
                   userData.email === 'your-email@example.com' || // ضع بريدك هنا
                   userData.is_admin === true;

    if (isAdmin && adminNavBtn) {
        adminNavBtn.style.display = 'block';
    } else if (adminNavBtn) {
        adminNavBtn.style.display = 'none';
    }

    return isAdmin;
}

// تحميل إحصائيات الملف الشخصي
async function loadProfileStats() {
    try {
        // عدد المنشورات
        const { count: postsCount } = await supabase
            .from('posts')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', currentUser.id);

        // عدد المتابعين
        const { count: followersCount } = await supabase
            .from('follows')
            .select('*', { count: 'exact', head: true })
            .eq('following_id', currentUser.id);

        // عدد المتابعين
        const { count: followingCount } = await supabase
            .from('follows')
            .select('*', { count: 'exact', head: true })
            .eq('follower_id', currentUser.id);

        const postsCountEl = document.getElementById('posts-count');
        const followersCountEl = document.getElementById('followers-count');
        const followingCountEl = document.getElementById('following-count');

        if (postsCountEl) postsCountEl.textContent = postsCount || 0;
        if (followersCountEl) followersCountEl.textContent = followersCount || 0;
        if (followingCountEl) followingCountEl.textContent = followingCount || 0;
    } catch (error) {
        console.error('خطأ في تحميل إحصائيات الملف الشخصي:', error);
    }
}

// تبديل الصفحات
function switchPage(page) {
    // إخفاء جميع الصفحات
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

    // إظهار الصفحة المحددة
    const pageElement = document.getElementById(`${page}-page`);
    if (pageElement) {
        pageElement.classList.add('active');
    }

    const navElement = document.querySelector(`[data-page="${page}"]`);
    if (navElement) {
        navElement.classList.add('active');
    }

    currentPage = page;

    // تحديث عنوان الصفحة
    updatePageTitle(page);

    // تحميل محتوى الصفحة
    switch (page) {
        case 'feed':
            loadFeed();
            loadStories();
            break;
        case 'profile':
            loadProfile();
            break;
        case 'friends':
            loadFriends();
            break;
        case 'messages':
            loadMessages();
            break;
        case 'notifications':
            loadNotifications();
            break;
        case 'settings':
            loadSettings();
            break;
        case 'admin':
            loadAdminPanel();
            break;
        case 'search':
            // تحميل صفحة البحث (لا يحتاج تحميل خاص)
            break;
    }
}

// دالة مساعدة لتبديل الصفحات (للتوافق مع HTML)
function showPage(page) {
    switchPage(page);
}

// تحديث عنوان الصفحة
function updatePageTitle(page) {
    const titles = {
        'feed': 'الرئيسية - شبكة التواصل',
        'profile': 'الملف الشخصي - شبكة التواصل',
        'friends': 'الأصدقاء - شبكة التواصل',
        'messages': 'الرسائل - شبكة التواصل',
        'notifications': 'الإشعارات - شبكة التواصل',
        'settings': 'الإعدادات - شبكة التواصل',
        'admin': 'لوحة الإدارة - شبكة التواصل',
        'search': 'البحث - شبكة التواصل'
    };

    document.title = titles[page] || 'شبكة التواصل الاجتماعي الحديثة';
}

// تحميل الملف الشخصي
async function loadProfile() {
    try {
        // تحميل منشورات المستخدم
        const { data: posts, error } = await supabase
            .from('posts')
            .select(`
                *,
                profiles(name, avatar_url),
                likes(user_id),
                comments(count)
            `)
            .eq('user_id', currentUser.id)
            .order('created_at', { ascending: false });

        if (error) throw error;

        const profilePostsContainer = document.getElementById('profile-posts');
        displayPosts(posts, profilePostsContainer);

        // تحديث إحصائيات الملف الشخصي
        loadProfileStats();
    } catch (error) {
        console.error('خطأ في تحميل الملف الشخصي:', error);
    }
}

// تحميل الخلاصة
async function loadFeed() {
    try {
        const postsContainer = document.getElementById('posts-container');
        postsContainer.innerHTML = '<div class="loading"><i class="fas fa-spinner"></i><p>جاري التحميل...</p></div>';

        // الحصول على قائمة المستخدمين المحظورين
        const { data: blockedUsers } = await supabase
            .from('blocked_users')
            .select('blocked_id')
            .eq('blocker_id', currentUser.id);

        const blockedUserIds = blockedUsers ? blockedUsers.map(bu => bu.blocked_id) : [];

        // الحصول على قائمة المنشورات المخفية
        const { data: hiddenPosts } = await supabase
            .from('hidden_posts')
            .select('post_id')
            .eq('user_id', currentUser.id);

        const hiddenPostIds = hiddenPosts ? hiddenPosts.map(hp => hp.post_id) : [];

        let query = supabase
            .from('posts')
            .select(`
                *,
                profiles(name, avatar_url),
                likes(user_id),
                comments(count)
            `)
            .order('created_at', { ascending: false })
            .limit(20);

        // استبعاد المنشورات المحظورة والمخفية
        if (blockedUserIds.length > 0) {
            query = query.not('user_id', 'in', `(${blockedUserIds.join(',')})`);
        }

        if (hiddenPostIds.length > 0) {
            query = query.not('id', 'in', `(${hiddenPostIds.join(',')})`);
        }

        const { data: posts, error } = await query;

        if (error) throw error;

        displayPosts(posts, postsContainer);
    } catch (error) {
        console.error('خطأ في تحميل الخلاصة:', error);
        document.getElementById('posts-container').innerHTML =
            '<div class="error">خطأ في تحميل المنشورات</div>';
    }
}

// عرض المنشورات
function displayPosts(posts, container) {
    if (posts.length === 0) {
        container.innerHTML = '<div class="loading"><p>لا توجد منشورات حتى الآن</p></div>';
        return;
    }

    container.innerHTML = posts.map(post => createPostHTML(post)).join('');

    // إضافة مستمعي الأحداث للمنشورات
    posts.forEach(post => {
        const postElement = document.querySelector(`[data-post-id="${post.id}"]`);
        if (postElement) {
            setupPostEventListeners(postElement, post);
        }
    });
}

// إنشاء HTML للمنشور مع ميزة عرض المزيد
function createPostHTML(post) {
    const isLiked = post.likes.some(like => like.user_id === currentUser.id);
    const likesCount = post.likes.length;
    const commentsCount = post.comments[0]?.count || 0;
    const isOwner = post.user_id === currentUser.id;

    // تحديد ما إذا كان المنشور يحتاج إلى "عرض المزيد"
    const contentLength = post.content.length;
    const maxLength = 300;
    let displayContent = post.content;
    let showMoreButton = '';

    if (contentLength > maxLength) {
        const shortContent = post.content.substring(0, maxLength) + '...';
        displayContent = `
            <span class="post-content-short" id="short-${post.id}">${shortContent}</span>
            <span class="post-content-full hidden" id="full-${post.id}">${post.content}</span>
        `;
        showMoreButton = `
            <button class="show-more-btn" onclick="togglePostContent(${post.id})" id="toggle-${post.id}">
                عرض المزيد
            </button>
        `;
    }

    // إنشاء نص معاينة للإعجابات
    const likesPreviewText = createLikesPreviewText(post.likes);

    return `
        <div class="post" data-post-id="${post.id}" data-user-id="${post.user_id}">
            <div class="post-header">
                <img src="${post.profiles.avatar_url}" alt="${post.profiles.name}">
                <div class="post-user-info">
                    <h4>
                        ${post.profiles.name}
                        ${post.profiles.verified ? '<i class="fas fa-check-circle verified-badge" title="حساب موثق"></i>' : ''}
                    </h4>
                    <span>${formatDate(post.created_at)}</span>
                </div>
                <div class="post-menu">
                    <button class="post-menu-btn" onclick="togglePostMenu(${post.id}, ${isOwner})">
                        <i class="fas fa-ellipsis-h"></i>
                    </button>
                    <div class="post-menu-dropdown hidden" id="post-menu-${post.id}">
                        ${getPostMenuOptions(post.id, isOwner)}
                    </div>
                </div>
            </div>
            <div class="post-content">
                ${displayContent}
                ${showMoreButton}
            </div>
            ${post.image_url ? `<img src="${post.image_url}" alt="صورة المنشور" class="post-image">` : ''}

            <!-- إحصائيات التفاعل -->
            ${(likesCount > 0 || commentsCount > 0) ? `
                <div class="post-stats" style="padding: 8px 15px; border-top: 1px solid rgba(255,255,255,0.1); font-size: 14px; color: #abb3b5;">
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                        ${likesCount > 0 ? `
                            <button onclick="showLikesList(${post.id})" style="background: none; border: none; color: #abb3b5; cursor: pointer; font-size: 14px; padding: 4px 0; display: flex; align-items: center; gap: 5px; transition: color 0.2s;" onmouseover="this.style.color='#667eea'" onmouseout="this.style.color='#abb3b5'">
                                <i class="fa-solid fa-thumbs-up" style="color: #667eea; font-size: 16px;"></i>
                                <span>${likesPreviewText}</span>
                            </button>
                        ` : '<div></div>'}

                        ${commentsCount > 0 ? `
                            <span style="cursor: pointer;" onclick="showComments(${post.id})">
                                ${commentsCount} تعليق${commentsCount > 1 ? 'ات' : ''}
                            </span>
                        ` : ''}
                    </div>
                </div>
            ` : ''}

            <div class="post-actions">
                <button class="post-action ${isLiked ? 'liked' : ''}" data-action="like">
                        <i class="fa-solid fa-thumbs-up" style="font-size:28px;"></i>
                         <span style="font-size:22px;">${likesCount}</span>
                </button>
                <button class="post-action" data-action="comment">
                    <i class="fa-solid fa-comment" style="font-size:27px;"></i>
                    <span style="font-size:22px;">${commentsCount}</span>
                </button>
                <button class="post-action" data-action="share">
                    <i class="fas fa-share" style="font-size:28px;"></i>
                </button>
            </div>
        </div>
    `;
}

// إعداد مستمعي أحداث المنشور
function setupPostEventListeners(postElement, post) {
    const likeBtn = postElement.querySelector('[data-action="like"]');
    const commentBtn = postElement.querySelector('[data-action="comment"]');
    const shareBtn = postElement.querySelector('[data-action="share"]');

    if (likeBtn) likeBtn.addEventListener('click', () => toggleLike(post.id, likeBtn));
    if (commentBtn) commentBtn.addEventListener('click', () => showComments(post.id));
    if (shareBtn) shareBtn.addEventListener('click', () => sharePost(post.id));
}

// تبديل الإعجاب
async function toggleLike(postId, button) {
    try {
        const isLiked = button.classList.contains('liked');

        if (isLiked) {
            // إلغاء الإعجاب
            await supabase
                .from('likes')
                .delete()
                .eq('post_id', postId)
                .eq('user_id', currentUser.id);

            button.classList.remove('liked');
        } else {
            // إضافة إعجاب
            await supabase
                .from('likes')
                .insert([{ post_id: postId, user_id: currentUser.id }]);

            button.classList.add('liked');
        }

        // تحديث العدد
        const { count } = await supabase
            .from('likes')
            .select('*', { count: 'exact', head: true })
            .eq('post_id', postId);

        button.querySelector('span').textContent = count || 0;

        // تحديث إحصائيات التفاعل
        updatePostStats(postId);
    } catch (error) {
        console.error('خطأ في تبديل الإعجاب:', error);
    }
}

// إنشاء نص معاينة الإعجابات
function createLikesPreviewText(likes) {
    const likesCount = likes.length;

    if (likesCount === 0) return '';

    const currentUserLiked = likes.some(like => like.user_id === currentUser.id);

    if (likesCount === 1) {
        if (currentUserLiked) {
            return 'أنت';
        } else {
            return '1 شخص';
        }
    } else if (likesCount === 2) {
        if (currentUserLiked) {
            return 'أنت وشخص آخر';
        } else {
            return '2 أشخاص';
        }
    } else {
        if (currentUserLiked) {
            return `أنت و${likesCount - 1} آخرين`;
        } else {
            return `${likesCount} أشخاص`;
        }
    }
}

// عرض قائمة المستخدمين الذين أعجبوا
async function showLikesList(postId) {
    try {
        const { data: likes, error } = await supabase
            .from('likes')
            .select(`
                user_id,
                created_at,
                profiles(id, name, avatar_url, verified)
            `)
            .eq('post_id', postId)
            .order('created_at', { ascending: false });

        if (error) throw error;

        if (likes.length === 0) {
            showError('لا توجد إعجابات على هذا المنشور');
            return;
        }

        const likesHTML = `
            <div class="likes-list-container">
                <h4 style="margin-bottom: 20px; color: #333; text-align: center;">
                    <i class="fa-solid fa-thumbs-up" style="color: #667eea; margin-left: 8px;"></i>
                    الإعجابات (${likes.length})
                </h4>
                <div class="likes-list" style="max-height: 400px; overflow-y: auto;">
                    ${likes.map(like => `
                        <div class="like-item" style="display: flex; align-items: center; gap: 12px; padding: 12px 0; border-bottom: 1px solid #f0f0f0; transition: background-color 0.2s;" onmouseover="this.style.backgroundColor='#f8f9fa'" onmouseout="this.style.backgroundColor='transparent'">
                            <img src="${like.profiles.avatar_url}" alt="${like.profiles.name}"
                                 style="width: 45px; height: 45px; border-radius: 50%; object-fit: cover; border: 2px solid #e9ecef;">
                            <div style="flex: 1;">
                                <h5 style="margin: 0; font-size: 16px; color: #333; display: flex; align-items: center; gap: 5px;">
                                    ${like.profiles.name}
                                    ${like.profiles.verified ? '<i class="fas fa-check-circle" style="color: #667eea; font-size: 14px;" title="حساب موثق"></i>' : ''}
                                    ${like.user_id === currentUser.id ? '<span style="color: #667eea; font-size: 12px; font-weight: normal;">(أنت)</span>' : ''}
                                </h5>
                                <small style="color: #6c757d; font-size: 12px;">أعجب في ${formatDate(like.created_at)}</small>
                            </div>
                            <div style="display: flex; gap: 8px;">
                                ${like.user_id !== currentUser.id ? `
                                    <button onclick="viewProfile('${like.user_id}')" style="background: #667eea; color: white; border: none; padding: 6px 12px; border-radius: 20px; font-size: 12px; cursor: pointer; transition: background-color 0.2s;" onmouseover="this.style.backgroundColor='#5a67d8'" onmouseout="this.style.backgroundColor='#667eea'">
                                        عرض الملف
                                    </button>
                                    <button onclick="handleFriendAction('message', '${like.user_id}')" style="background: transparent; color: #667eea; border: 1px solid #667eea; padding: 6px 12px; border-radius: 20px; font-size: 12px; cursor: pointer; transition: all 0.2s;" onmouseover="this.style.backgroundColor='#667eea'; this.style.color='white'" onmouseout="this.style.backgroundColor='transparent'; this.style.color='#667eea'">
                                        رسالة
                                    </button>
                                ` : ''}
                            </div>
                        </div>
                    `).join('')}
                </div>
                <div style="text-align: center; margin-top: 20px;">
                    <button onclick="closeModal()" style="background: #6c757d; color: white; border: none; padding: 10px 25px; border-radius: 25px; cursor: pointer; font-size: 14px;">
                        إغلاق
                    </button>
                </div>
            </div>
        `;

        showModal('الإعجابات', likesHTML);
    } catch (error) {
        console.error('خطأ في تحميل قائمة الإعجابات:', error);
        showError('خطأ في تحميل قائمة الإعجابات');
    }
}

// تحديث إحصائيات المنشور
async function updatePostStats(postId) {
    try {
        // الحصول على البيانات المحدثة للإعجابات
        const { data: likes, error: likesError } = await supabase
            .from('likes')
            .select(`
                user_id,
                profiles(name)
            `)
            .eq('post_id', postId);

        if (likesError) throw likesError;

        // الحصول على عدد التعليقات
        const { count: commentsCount } = await supabase
            .from('comments')
            .select('*', { count: 'exact', head: true })
            .eq('post_id', postId);

        // تحديث عرض الإحصائيات
        const postElement = document.querySelector(`[data-post-id="${postId}"]`);
        if (postElement) {
            const statsElement = postElement.querySelector('.post-stats');
            const likesCount = likes.length;

            if (likesCount > 0 || commentsCount > 0) {
                const likesPreviewText = createLikesPreviewText(likes);

                const newStatsHTML = `
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                        ${likesCount > 0 ? `
                            <button onclick="showLikesList(${postId})" style="background: none; border: none; color: #abb3b5; cursor: pointer; font-size: 14px; padding: 4px 0; display: flex; align-items: center; gap: 5px; transition: color 0.2s;" onmouseover="this.style.color='#667eea'" onmouseout="this.style.color='#abb3b5'">
                                <i class="fa-solid fa-thumbs-up" style="color: #667eea; font-size: 16px;"></i>
                                <span>${likesPreviewText}</span>
                            </button>
                        ` : '<div></div>'}

                        ${commentsCount > 0 ? `
                            <span style="cursor: pointer;" onclick="showComments(${postId})">
                                ${commentsCount} تعليق${commentsCount > 1 ? 'ات' : ''}
                            </span>
                        ` : ''}
                    </div>
                `;

                if (statsElement) {
                    statsElement.innerHTML = newStatsHTML;
                } else if (likesCount > 0 || commentsCount > 0) {
                    // إضافة قسم الإحصائيات إذا لم يكن موجوداً
                    const postImage = postElement.querySelector('.post-image');
                    const postContent = postElement.querySelector('.post-content');
                    const insertAfter = postImage || postContent;

                    const statsDiv = document.createElement('div');
                    statsDiv.className = 'post-stats';
                    statsDiv.style.cssText = 'padding: 8px 15px; border-top: 1px solid rgba(255,255,255,0.1); font-size: 14px; color: #abb3b5;';
                    statsDiv.innerHTML = newStatsHTML;

                    insertAfter.insertAdjacentElement('afterend', statsDiv);
                }
            } else if (statsElement) {
                statsElement.remove();
            }
        }
    } catch (error) {
        console.error('خطأ في تحديث إحصائيات المنشور:', error);
    }
}

// عرض التعليقات
async function showComments(postId) {
    try {
        const { data: comments, error } = await supabase
            .from('comments')
            .select(`
                *,
                profiles(name, avatar_url)
            `)
            .eq('post_id', postId)
            .order('created_at', { ascending: true });

        if (error) throw error;

        const commentsHTML = `
            <div class="comments-section">
                <h4>التعليقات</h4>
                <div class="comments-list">
                    ${comments.map(comment => `
                        <div class="comment">
                            <img src="${comment.profiles.avatar_url}" alt="${comment.profiles.name}" class="comment-avatar">
                            <div class="comment-content">
                                <h5>${comment.profiles.name}</h5>
                                <p>${comment.content}</p>
                                <span class="comment-time">${formatDate(comment.created_at)}</span>
                            </div>
                        </div>
                    `).join('')}
                </div>
                <div class="add-comment">
                    <textarea id="new-comment" placeholder="اكتب تعليق..."></textarea>
                    <button onclick="addComment(${postId})">إضافة تعليق</button>
                </div>
            </div>
        `;

        showModal('التعليقات', commentsHTML);
    } catch (error) {
        console.error('خطأ في تحميل التعليقات:', error);
    }
}

// إضافة تعليق
async function addComment(postId) {
    const commentContent = document.getElementById('new-comment').value.trim();

    if (!commentContent) {
        showError('يرجى كتابة تعليق');
        return;
    }

    try {
        const { error } = await supabase
            .from('comments')
            .insert([{
                post_id: postId,
                user_id: currentUser.id,
                content: commentContent
            }]);

        if (error) throw error;

        showSuccess('تم إضافة التعليق بنجاح!');
        closeModal();

        // إعادة تحميل الخلاصة لتحديث عدد التعليقات
        if (currentPage === 'feed') {
            loadFeed();
        } else if (currentPage === 'profile') {
            loadProfile();
        }
    } catch (error) {
        console.error('خطأ في إضافة التعليق:', error);
        showError('خطأ في إضافة التعليق');
    }
}

// مشاركة المنشور
function sharePost(postId) {
    const shareHTML = `
        <div class="share-options">
            <h4>مشاركة المنشور</h4>
            <div class="share-buttons">
                <button onclick="copyPostLink(${postId})" class="share-btn">
                    <i class="fas fa-copy"></i> نسخ الرابط
                </button>
                <button onclick="shareToFacebook(${postId})" class="share-btn">
                    <i class="fab fa-facebook"></i> فيسبوك
                </button>
                <button onclick="shareToTwitter(${postId})" class="share-btn">
                    <i class="fab fa-twitter"></i> تويتر
                </button>
                <button onclick="shareToWhatsApp(${postId})" class="share-btn">
                    <i class="fab fa-whatsapp"></i> واتساب
                </button>
            </div>
        </div>
    `;

    showModal('مشاركة', shareHTML);
}

// نسخ رابط المنشور
function copyPostLink(postId) {
    const link = `${window.location.origin}#post-${postId}`;
    navigator.clipboard.writeText(link).then(() => {
        showSuccess('تم نسخ الرابط!');
        closeModal();
    }).catch(() => {
        showError('فشل في نسخ الرابط');
    });
}

// مشاركة على فيسبوك
function shareToFacebook(postId) {
    const url = `${window.location.origin}#post-${postId}`;
    const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
    window.open(facebookUrl, '_blank');
    closeModal();
}

// مشاركة على تويتر
function shareToTwitter(postId) {
    const url = `${window.location.origin}#post-${postId}`;
    const text = 'شاهد هذا المنشور الرائع!';
    const twitterUrl = `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
    window.open(twitterUrl, '_blank');
    closeModal();
}

// مشاركة على واتساب
function shareToWhatsApp(postId) {
    const url = `${window.location.origin}#post-${postId}`;
    const text = `شاهد هذا المنشور الرائع! ${url}`;
    const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(whatsappUrl, '_blank');
    closeModal();
}

// إنشاء منشور جديد
async function createPost() {
    const contentInput = document.getElementById('post-content');
    const imageInput = document.getElementById('image-upload');

    if (!contentInput || !imageInput) {
        showError('خطأ في تحميل النموذج');
        return;
    }

    const content = contentInput.value.trim();
    const imageFile = imageInput.files[0];

    if (!content && !imageFile) {
        showError('يرجى كتابة محتوى أو إرفاق صورة');
        return;
    }

    try {
        let imageUrl = null;

        // رفع الصورة إذا كانت موجودة
        if (imageFile) {
            const fileName = `${Date.now()}_${imageFile.name}`;
            const { data: uploadData, error: uploadError } = await supabase.storage
                .from('posts-images')
                .upload(fileName, imageFile);

            if (uploadError) throw uploadError;

            const { data: { publicUrl } } = supabase.storage
                .from('posts-images')
                .getPublicUrl(fileName);

            imageUrl = publicUrl;
        }

        // إنشاء المنشور
        const { error } = await supabase
            .from('posts')
            .insert([
                {
                    user_id: currentUser.id,
                    content: content,
                    image_url: imageUrl
                }
            ]);

        if (error) throw error;

        // مسح النموذج
        document.getElementById('post-content').value = '';
        document.getElementById('image-upload').value = '';

        // إعادة تحميل الخلاصة
        loadFeed();
        showSuccess('تم نشر المنشور بنجاح!');
    } catch (error) {
        console.error('خطأ في إنشاء المنشور:', error);
        showError('خطأ في نشر المنشور: ' + error.message);
    }
}

// تحميل الأصدقاء
async function loadFriends() {
    // إعداد مستمعي أحداث التبويبات
    setupFriendsTabsEventListeners();

    // تحميل الاقتراحات بشكل افتراضي
    loadFriendsSuggestions();
}

// إعداد مستمعي أحداث تبويبات الأصدقاء
function setupFriendsTabsEventListeners() {
    const tabButtons = document.querySelectorAll('.friends-tabs .tab-btn');
    tabButtons.forEach(btn => {
        // إزالة مستمعي الأحداث السابقين لتجنب التكرار
        btn.removeEventListener('click', handleFriendsTabClick);
        btn.addEventListener('click', handleFriendsTabClick);
    });
}

// معالج النقر على تبويبات الأصدقاء
function handleFriendsTabClick(e) {
    const tab = e.target.getAttribute('data-tab');
    switchFriendsTab(tab);
}

// إنشاء بطاقة صديق
function createFriendCardHTML(user, type) {
    return `
        <div class="friend-card" data-user-id="${user.id}">
            <img src="${user.avatar_url}" alt="${user.name}">
            <div class="friend-info">
                <h4>${user.name}</h4>
                <p>${user.bio || 'لا توجد نبذة'}</p>
            </div>
            <div class="friend-actions">
                ${type === 'suggestion' ? `
                    <button class="friend-btn primary" data-action="add">إضافة صديق</button>
                ` : type === 'request' ? `
                    <button class="friend-btn primary" data-action="accept">قبول</button>
                    <button class="friend-btn secondary" data-action="decline">رفض</button>
                ` : `
                    <button class="friend-btn secondary" data-action="message">رسالة</button>
                `}
            </div>
        </div>
    `;
}

// إعداد مستمعي أحداث الأصدقاء
function setupFriendsEventListeners() {
    document.querySelectorAll('.friend-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const action = e.target.getAttribute('data-action');
            const userId = e.target.closest('.friend-card').getAttribute('data-user-id');
            handleFriendAction(action, userId);
        });
    });
}

// تبديل عرض محتوى المنشور
function togglePostContent(postId) {
    const shortContent = document.getElementById(`short-${postId}`);
    const fullContent = document.getElementById(`full-${postId}`);
    const toggleBtn = document.getElementById(`toggle-${postId}`);

    if (shortContent.classList.contains('hidden')) {
        // إظهار المحتوى المختصر
        shortContent.classList.remove('hidden');
        fullContent.classList.add('hidden');
        toggleBtn.textContent = 'عرض المزيد';
    } else {
        // إظهار المحتوى الكامل
        shortContent.classList.add('hidden');
        fullContent.classList.remove('hidden');
        toggleBtn.textContent = 'عرض أقل';
    }
}

// التعامل مع إجراءات الأصدقاء
async function handleFriendAction(action, userId) {
    try {
        switch (action) {
            case 'add':
                await supabase
                    .from('follows')
                    .insert([{ follower_id: currentUser.id, following_id: userId }]);
                showSuccess('تم إرسال طلب الصداقة!');
                break;
            case 'message':
                // فتح محادثة
                selectedChatUser = userId;
                switchPage('messages');
                break;
        }
    } catch (error) {
        console.error('خطأ في إجراء الصداقة:', error);
        showError('حدث خطأ، يرجى المحاولة مرة أخرى');
    }
}

// تحميل الرسائل
async function loadMessages() {
    try {
        if (!currentUser) {
            showError('يجب تسجيل الدخول أولاً');
            return;
        }

        const conversationsContainer = document.getElementById('conversations');
        if (!conversationsContainer) {
            console.error('عنصر المحادثات غير موجود');
            return;
        }

        // عرض حالة التحميل
        conversationsContainer.innerHTML = '<div class="loading"><i class="fas fa-spinner fa-spin"></i><p>جاري تحميل المحادثات...</p></div>';

        // تحميل المحادثات
        const { data: conversations, error } = await supabase
            .from('conversations')
            .select(`
                id,
                user1_id,
                user2_id,
                last_message,
                created_at,
                updated_at,
                user1:profiles!conversations_user1_id_fkey(id, name, avatar_url),
                user2:profiles!conversations_user2_id_fkey(id, name, avatar_url)
            `)
            .or(`user1_id.eq.${currentUser.id},user2_id.eq.${currentUser.id}`)
            .order('updated_at', { ascending: false });

        if (error) {
            console.error('خطأ Supabase في المحادثات:', error);
            throw error;
        }

        if (!conversations || conversations.length === 0) {
            conversationsContainer.innerHTML = `
                <div class="no-conversations" style="text-align: center; padding: 40px; color: #666;">
                    <i class="fas fa-comments" style="font-size: 3rem; margin-bottom: 15px; opacity: 0.3;"></i>
                    <p>لا توجد محادثات حتى الآن</p>
                    <button onclick="startNewConversation()" class="btn-secondary" style="margin-top: 15px;">
                        <i class="fas fa-plus"></i> بدء محادثة جديدة
                    </button>
                </div>
            `;
            return;
        }

        const conversationsHTML = conversations.map(conv => {
            try {
                return createConversationHTML(conv);
            } catch (err) {
                console.error('خطأ في إنشاء HTML للمحادثة:', err, conv);
                return '<div class="conversation error">خطأ في عرض المحادثة</div>';
            }
        }).join('');

        conversationsContainer.innerHTML = conversationsHTML;

        // إضافة مستمعي الأحداث
        setupMessagesEventListeners();
    } catch (error) {
        console.error('خطأ في تحميل الرسائل:', error);
        const conversationsContainer = document.getElementById('conversations');
        if (conversationsContainer) {
            conversationsContainer.innerHTML = `
                <div class="error" style="text-align: center; padding: 20px;">
                    <i class="fas fa-exclamation-triangle"></i>
                    <p>خطأ في تحميل المحادثات</p>
                    <button onclick="loadMessages()" class="btn-secondary" style="margin-top: 10px;">
                        <i class="fas fa-redo"></i> المحاولة مرة أخرى
                    </button>
                </div>
            `;
        }
        handleSupabaseError(error);
    }
}

// إنشاء HTML للمحادثة
function createConversationHTML(conversation) {
    // التحقق من صحة البيانات
    if (!conversation || !conversation.id) {
        return '<div class="conversation error">بيانات محادثة غير صحيحة</div>';
    }

    // تحديد المستخدم الآخر
    let otherUser;
    if (conversation.user1_id === currentUser.id) {
        otherUser = conversation.user2;
    } else {
        otherUser = conversation.user1;
    }

    // التحقق من وجود بيانات المستخدم الآخر
    if (!otherUser) {
        return `
            <div class="conversation" data-conversation-id="${conversation.id}">
                <img src="https://ui-avatars.com/api/?name=Unknown&background=667eea&color=fff" alt="مستخدم غير معروف">
                <div class="conversation-info">
                    <h4>مستخدم غير معروف</h4>
                    <p>${conversation.last_message || 'لا توجد رسائل'}</p>
                </div>
            </div>
        `;
    }

    const userName = otherUser.name || 'مستخدم غير معروف';
    const userAvatar = otherUser.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(userName)}&background=667eea&color=fff`;

    return `
        <div class="conversation" data-conversation-id="${conversation.id}" data-user-id="${otherUser.id}">
            <img src="${userAvatar}" alt="${userName}" onerror="this.src='https://ui-avatars.com/api/?name=${encodeURIComponent(userName)}&background=667eea&color=fff'">
            <div class="conversation-info">
                <h4>${userName}</h4>
                <p>${conversation.last_message || 'لا توجد رسائل'}</p>
            </div>
        </div>
    `;
}

// إعداد مستمعي أحداث الرسائل
function setupMessagesEventListeners() {
    document.querySelectorAll('.conversation').forEach(conv => {
        conv.addEventListener('click', () => {
            const conversationId = conv.getAttribute('data-conversation-id');
            const userId = conv.getAttribute('data-user-id');
            openChat(conversationId, userId);
        });
    });
}

// فتح المحادثة
async function openChat(conversationId, userId) {
    try {
        if (!conversationId || !userId) {
            showError('بيانات المحادثة غير صحيحة');
            return;
        }

        // تحديث واجهة المستخدم
        document.querySelectorAll('.conversation').forEach(c => c.classList.remove('active'));
        const selectedConversation = document.querySelector(`[data-conversation-id="${conversationId}"]`);
        if (selectedConversation) {
            selectedConversation.classList.add('active');
        }

        // إظهار رأس المحادثة ومربع الإدخال
        const chatHeader = document.querySelector('.chat-header');
        const chatInput = document.querySelector('.chat-input');

        if (chatHeader) chatHeader.classList.remove('hidden');
        if (chatInput) chatInput.classList.remove('hidden');

        // إخفاء رسالة عدم اختيار محادثة
        const noChatSelected = document.querySelector('.no-chat-selected');
        if (noChatSelected) noChatSelected.style.display = 'none';

        // تحميل معلومات المستخدم
        const { data: user, error } = await supabase
            .from('profiles')
            .select('name, avatar_url')
            .eq('id', userId)
            .single();

        if (error) {
            console.error('خطأ في تحميل بيانات المستخدم:', error);
            throw error;
        }

        const chatUserName = document.getElementById('chat-user-name');
        const chatUserAvatar = document.getElementById('chat-user-avatar');

        if (chatUserName) chatUserName.textContent = user?.name || 'مستخدم غير معروف';
        if (chatUserAvatar) {
            chatUserAvatar.src = user?.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.name || 'Unknown')}&background=667eea&color=fff`;
        }

        // تحميل الرسائل
        await loadChatMessages(conversationId);
        selectedChatUser = userId;
    } catch (error) {
        console.error('خطأ في فتح المحادثة:', error);
        showError('خطأ في فتح المحادثة');
    }
}

// تحميل رسائل المحادثة
async function loadChatMessages(conversationId) {
    try {
        if (!conversationId) {
            console.error('معرف المحادثة مطلوب');
            return;
        }

        const messagesContainer = document.getElementById('chat-messages');
        if (!messagesContainer) {
            console.error('عنصر الرسائل غير موجود');
            return;
        }

        // عرض حالة التحميل
        messagesContainer.innerHTML = '<div class="loading"><i class="fas fa-spinner fa-spin"></i><p>جاري تحميل الرسائل...</p></div>';

        const { data: messages, error } = await supabase
            .from('messages')
            .select('*')
            .eq('conversation_id', conversationId)
            .order('created_at', { ascending: true });

        if (error) {
            console.error('خطأ Supabase في الرسائل:', error);
            throw error;
        }

        if (!messages || messages.length === 0) {
            messagesContainer.innerHTML = `
                <div class="no-messages" style="text-align: center; padding: 40px; color: #666;">
                    <i class="fas fa-comment" style="font-size: 2rem; margin-bottom: 15px; opacity: 0.3;"></i>
                    <p>لا توجد رسائل في هذه المحادثة</p>
                    <p style="font-size: 14px; opacity: 0.7;">ابدأ بكتابة رسالة جديدة</p>
                </div>
            `;
        } else {
            const messagesHTML = messages.map(message => createMessageHTML(message)).join('');
            messagesContainer.innerHTML = messagesHTML;
        }

        // التمرير إلى أسفل
        setTimeout(() => {
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
        }, 100);
    } catch (error) {
        console.error('خطأ في تحميل الرسائل:', error);
        const messagesContainer = document.getElementById('chat-messages');
        if (messagesContainer) {
            messagesContainer.innerHTML = `
                <div class="error" style="text-align: center; padding: 20px;">
                    <i class="fas fa-exclamation-triangle"></i>
                    <p>خطأ في تحميل الرسائل</p>
                    <button onclick="loadChatMessages('${conversationId}')" class="btn-secondary" style="margin-top: 10px;">
                        <i class="fas fa-redo"></i> المحاولة مرة أخرى
                    </button>
                </div>
            `;
        }
    }
}

// إنشاء HTML للرسالة
function createMessageHTML(message) {
    const isOwn = message.sender_id === currentUser.id;
    return `
        <div class="message ${isOwn ? 'sent' : 'received'}">
            ${message.content}
        </div>
    `;
}

// إرسال رسالة
async function sendMessage() {
    const messageInput = document.getElementById('message-input');

    if (!messageInput) {
        showError('خطأ في تحميل مربع الرسالة');
        return;
    }

    const content = messageInput.value.trim();

    if (!content) {
        showError('يرجى كتابة رسالة');
        return;
    }

    if (!selectedChatUser) {
        showError('يرجى اختيار محادثة أولاً');
        return;
    }

    if (!currentUser) {
        showError('يجب تسجيل الدخول أولاً');
        return;
    }

    try {
        // تعطيل زر الإرسال مؤقتاً
        const sendButton = document.getElementById('send-message');
        if (sendButton) {
            sendButton.disabled = true;
            sendButton.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
        }

        // البحث عن المحادثة أو إنشاء واحدة جديدة
        let { data: conversation, error: findError } = await supabase
            .from('conversations')
            .select('id')
            .or(`and(user1_id.eq.${currentUser.id},user2_id.eq.${selectedChatUser}),and(user1_id.eq.${selectedChatUser},user2_id.eq.${currentUser.id})`)
            .maybeSingle();

        if (findError && findError.code !== 'PGRST116') {
            throw findError;
        }

        if (!conversation) {
            // إنشاء محادثة جديدة
            const { data: newConv, error: convError } = await supabase
                .from('conversations')
                .insert([{
                    user1_id: currentUser.id,
                    user2_id: selectedChatUser
                }])
                .select()
                .single();

            if (convError) throw convError;
            conversation = newConv;
        }

        // إرسال الرسالة
        const { error: messageError } = await supabase
            .from('messages')
            .insert([{
                conversation_id: conversation.id,
                sender_id: currentUser.id,
                content: content
            }]);

        if (messageError) throw messageError;

        // مسح مربع الإدخال
        messageInput.value = '';

        // إعادة تحميل الرسائل
        await loadChatMessages(conversation.id);

        // إعادة تحميل قائمة المحادثات لتحديث آخر رسالة
        loadMessages();

        showSuccess('تم إرسال الرسالة بنجاح!');
    } catch (error) {
        console.error('خطأ في إرسال الرسالة:', error);
        showError('خطأ في إرسال الرسالة: ' + (error.message || 'خطأ غير معروف'));
    } finally {
        // إعادة تفعيل زر الإرسال
        const sendButton = document.getElementById('send-message');
        if (sendButton) {
            sendButton.disabled = false;
            sendButton.innerHTML = '<i class="fas fa-paper-plane"></i>';
        }
    }
}

// بدء محادثة جديدة
async function startNewConversation() {
    try {
        // الحصول على قائمة الأصدقاء
        const { data: friends, error } = await supabase
            .from('follows')
            .select(`
                following_id,
                profiles!follows_following_id_fkey(id, name, avatar_url)
            `)
            .eq('follower_id', currentUser.id);

        if (error) throw error;

        if (!friends || friends.length === 0) {
            showError('ليس لديك أصدقاء لبدء محادثة معهم. يرجى إضافة أصدقاء أولاً.');
            return;
        }

        const friendsHTML = `
            <div class="new-conversation">
                <h4>اختر صديق لبدء محادثة</h4>
                <div class="friends-list">
                    ${friends.map(friend => `
                        <div class="friend-card" onclick="startChatWithFriend('${friend.profiles.id}')">
                            <img src="${friend.profiles.avatar_url}" alt="${friend.profiles.name}">
                            <div class="friend-info">
                                <h4>${friend.profiles.name}</h4>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;

        showModal('بدء محادثة جديدة', friendsHTML);
    } catch (error) {
        console.error('خطأ في تحميل الأصدقاء:', error);
        showError('خطأ في تحميل الأصدقاء');
    }
}

// بدء محادثة مع صديق
async function startChatWithFriend(friendId) {
    closeModal();
    selectedChatUser = friendId;
    switchPage('messages');

    // محاولة العثور على محادثة موجودة
    const { data: conversation } = await supabase
        .from('conversations')
        .select('id')
        .or(`and(user1_id.eq.${currentUser.id},user2_id.eq.${friendId}),and(user1_id.eq.${friendId},user2_id.eq.${currentUser.id})`)
        .maybeSingle();

    if (conversation) {
        openChat(conversation.id, friendId);
    } else {
        // إظهار منطقة الدردشة فارغة للمحادثة الجديدة
        const chatHeader = document.querySelector('.chat-header');
        const chatInput = document.querySelector('.chat-input');

        if (chatHeader) chatHeader.classList.remove('hidden');
        if (chatInput) chatInput.classList.remove('hidden');

        // تحميل معلومات الصديق
        const { data: friend } = await supabase
            .from('profiles')
            .select('name, avatar_url')
            .eq('id', friendId)
            .single();

        const chatUserName = document.getElementById('chat-user-name');
        const chatUserAvatar = document.getElementById('chat-user-avatar');

        if (chatUserName) chatUserName.textContent = friend?.name || 'صديق';
        if (chatUserAvatar) chatUserAvatar.src = friend?.avatar_url || '';

        const messagesContainer = document.getElementById('chat-messages');
        if (messagesContainer) {
            messagesContainer.innerHTML = `
                <div class="no-messages" style="text-align: center; padding: 40px; color: #666;">
                    <i class="fas fa-comment" style="font-size: 2rem; margin-bottom: 15px; opacity: 0.3;"></i>
                    <p>محادثة جديدة مع ${friend?.name || 'الصديق'}</p>
                    <p style="font-size: 14px; opacity: 0.7;">ابدأ بكتابة رسالة</p>
                </div>
            `;
        }
    }
}

// تحميل الإشعارات
async function loadNotifications() {
    try {
        if (!currentUser) {
            showError('يجب تسجيل الدخول أولاً');
            return;
        }

        const notificationsContainer = document.getElementById('notifications-list');
        if (!notificationsContainer) {
            console.error('عنصر قائمة الإشعارات غير موجود');
            return;
        }

        // عرض حالة التحميل
        notificationsContainer.innerHTML = '<div class="loading"><i class="fas fa-spinner fa-spin"></i><p>جاري تحميل الإشعارات...</p></div>';

        const { data: notifications, error } = await supabase
            .from('notifications')
            .select(`
                id,
                type,
                content,
                related_user_id,
                related_post_id,
                read,
                created_at,
                related_user:profiles!notifications_related_user_id_fkey(name, avatar_url)
            `)
            .eq('user_id', currentUser.id)
            .order('created_at', { ascending: false })
            .limit(50);

        if (error) {
            console.error('خطأ Supabase:', error);
            throw error;
        }

        if (!notifications || notifications.length === 0) {
            notificationsContainer.innerHTML = `
                <div class="no-notifications">
                    <i class="fas fa-bell-slash"></i>
                    <p>لا توجد إشعارات حتى الآن</p>
                    <button onclick="createTestNotifications()" class="btn-secondary" style="margin-top: 15px;">
                        <i class="fas fa-plus"></i> إنشاء إشعارات تجريبية
                    </button>
                </div>
            `;
            return;
        }

        // إنشاء HTML للإشعارات مع التحقق من البيانات
        const notificationsHTML = notifications.map(notification => {
            try {
                return createNotificationHTML(notification);
            } catch (err) {
                console.error('خطأ في إنشاء HTML للإشعار:', err, notification);
                return '<div class="notification error">خطأ في عرض الإشعار</div>';
            }
        }).join('');

        notificationsContainer.innerHTML = notificationsHTML;

        // إضافة مستمعي الأحداث للإشعارات
        setupNotificationEventListeners();

        // تحديث شارة الإشعارات
        updateNotificationsBadge();
    } catch (error) {
        console.error('خطأ في تحميل الإشعارات:', error);
        const notificationsContainer = document.getElementById('notifications-list');
        if (notificationsContainer) {
            notificationsContainer.innerHTML = `
                <div class="error">
                    <i class="fas fa-exclamation-triangle"></i>
                    <p>خطأ في تحميل الإشعارات</p>
                    <button onclick="loadNotifications()" class="btn-secondary" style="margin-top: 10px;">
                        <i class="fas fa-redo"></i> المحاولة مرة أخرى
                    </button>
                </div>
            `;
        }
        handleSupabaseError(error);
    }
}

// إنشاء HTML للإشعار
function createNotificationHTML(notification) {
    const typeIcon = {
        'like': 'fa-solid fa-thumbs-up',
        'comment': 'fas fa-comment',
        'follow': 'fas fa-user-plus',
        'message': 'fas fa-envelope'
    };

// التحقق من وجود البيانات المطلوبة
    const relatedUser = notification.related_user || {};
    const userName = relatedUser.name || 'مستخدم غير معروف';
    const userAvatar = relatedUser.avatar_url || 'https://ui-avatars.com/api/?name=' + encodeURIComponent(userName) + '&background=667eea&color=fff';
    const notificationType = notification.type || 'notification';
    const notificationContent = notification.content || 'إشعار جديد';

    return `
        <div class="notification ${!notification.read ? 'unread' : ''}"
             data-notification-id="${notification.id}"
             data-type="${notificationType}"
             data-related-user="${notification.related_user_id || ''}"
             data-related-post="${notification.related_post_id || ''}">
            <div class="notification-avatar">
                <img src="${userAvatar}" alt="${userName}" onerror="this.src='https://ui-avatars.com/api/?name=${encodeURIComponent(userName)}&background=667eea&color=fff'">
                <div class="notification-icon">
                    <i class="${typeIcon[notificationType] || 'fas fa-bell'}"></i>
                </div>
            </div>
            <div class="notification-content">
                <h4>${userName}</h4>
                <p>${notificationContent}</p>
                <div class="notification-actions">
                    ${!notification.read ? '<button class="mark-read-btn" onclick="markNotificationAsRead(\'' + notification.id + '\')">تحديد كمقروء</button>' : ''}
                    ${getNotificationActionButton(notification)}
                </div>
            </div>
            <div class="notification-meta">
                <div class="notification-time">${formatDate(notification.created_at)}</div>
                ${!notification.read ? '<div class="unread-dot"></div>' : ''}
            </div>
        </div>
    `;
}

// الحصول على زر الإجراء للإشعار
function getNotificationActionButton(notification) {
    switch(notification.type) {
        case 'like':
        case 'comment':
            return notification.related_post_id ?
                `<button class="notification-action-btn" onclick="viewPost('${notification.related_post_id}')">عرض المنشور</button>` : '';
        case 'follow':
            return `<button class="notification-action-btn" onclick="viewProfile('${notification.related_user_id}')">عرض الملف الشخصي</button>`;
        case 'message':
            return `<button class="notification-action-btn" onclick="openChatFromNotification('${notification.related_user_id}')">فتح المحادثة</button>`;
        default:
            return '';
    }
}

// تحديد إشعار كمقروء
async function markNotificationAsRead(notificationId) {
    try {
        const { error } = await supabase
            .from('notifications')
            .update({ read: true })
            .eq('id', notificationId)
            .eq('user_id', currentUser.id);

        if (error) throw error;

        // تحديث واجهة المستخدم
        const notificationElement = document.querySelector(`[data-notification-id="${notificationId}"]`);
        if (notificationElement) {
            notificationElement.classList.remove('unread');
            const markReadBtn = notificationElement.querySelector('.mark-read-btn');
            if (markReadBtn) markReadBtn.remove();
            const unreadDot = notificationElement.querySelector('.unread-dot');
            if (unreadDot) unreadDot.remove();
        }

        // تحديث شارة الإشعارات
        updateNotificationsBadge();

    } catch (error) {
        console.error('خطأ في تحديد الإشعار كمقروء:', error);
        showError('خطأ في تحديث الإشعار');
    }
}

// تحديد جميع الإشعارات كمقروءة
async function markAllNotificationsAsRead() {
    try {
        const { error } = await supabase
            .from('notifications')
            .update({ read: true })
            .eq('user_id', currentUser.id)
            .eq('read', false);

        if (error) throw error;

        // تحديث واجهة المستخدم
        document.querySelectorAll('.notification.unread').forEach(notification => {
            notification.classList.remove('unread');
            const markReadBtn = notification.querySelector('.mark-read-btn');
            if (markReadBtn) markReadBtn.remove();
            const unreadDot = notification.querySelector('.unread-dot');
            if (unreadDot) unreadDot.remove();
        });

        // تحديث شارة الإشعارات
        updateNotificationsBadge();
        showSuccess('تم تحديد جميع الإشعارات كمقروءة');

    } catch (error) {
        console.error('خطأ في تحديد الإشعارات كمقروءة:', error);
        showError('خطأ في تحديث الإشعارات');
    }
}

// عرض منشور من الإشعار
async function viewPost(postId) {
    try {
        // الانتقال إلى صفحة الخلاصة
        switchPage('feed');

        // العثور على المنشور وتمييزه
        setTimeout(() => {
            const postElement = document.querySelector(`[data-post-id="${postId}"]`);
            if (postElement) {
                postElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
                postElement.style.border = '2px solid #667eea';
                postElement.style.borderRadius = '15px';
                setTimeout(() => {
                    postElement.style.border = '';
                }, 3000);
            }
        }, 500);

    } catch (error) {
        console.error('خطأ في عرض المنشور:', error);
    }
}

// عرض ملف شخصي من الإشعار
async function viewProfile(userId) {
    try {
        // يمكن إضافة صفحة عرض ملف شخصي للمستخدمين الآخرين
        // حالياً سنعرض معلومات المستخدم في modal

        const { data: user, error } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', userId)
            .single();

        if (error) throw error;

        const userProfileHTML = `
            <div class="user-profile-view">
                <div class="profile-header-modal">
                    <img src="${user.avatar_url}" alt="${user.name}" class="profile-avatar-modal">
                    <h3>${user.name}</h3>
                    <p>${user.bio || 'لا توجد نبذة شخصية'}</p>
                </div>
                <div class="profile-actions">
                    <button onclick="handleFriendAction('add', '${userId}')" class="friend-btn primary">إضافة صديق</button>
                    <button onclick="handleFriendAction('message', '${userId}')" class="friend-btn secondary">إرسال رسالة</button>
                </div>
            </div>
        `;

        showModal(`الملف الشخصي - ${user.name}`, userProfileHTML);

    } catch (error) {
        console.error('خطأ في عرض الملف الشخصي:', error);
        showError('خطأ في تحميل الملف الشخصي');
    }
}

// فتح محادثة من الإشعار
async function openChatFromNotification(userId) {
    selectedChatUser = userId;
    switchPage('messages');
    closeModal();
}

// إعداد مستمعي أحداث الإشعارات
function setupNotificationEventListeners() {
    document.querySelectorAll('.notification').forEach(notification => {
        notification.addEventListener('click', (e) => {
            // تحديد الإشعار كمقروء عند النقر عليه
            if (e.target.closest('.notification').classList.contains('unread')) {
                const notificationId = e.target.closest('.notification').getAttribute('data-notification-id');
                markNotificationAsRead(notificationId);
            }
        });
    });
}

// طلب إذن الإشعارات من المتصفح
async function requestNotificationPermission() {
    if ('Notification' in window) {
        const permission = await Notification.requestPermission();
        if (permission === 'granted') {
            showSuccess('تم تفعيل إشعارات المتصفح');
            localStorage.setItem('notificationsEnabled', 'true');
        } else {
            localStorage.setItem('notificationsEnabled', 'false');
        }
        return permission === 'granted';
    }
    return false;
}

// إرسال إشعار المتصفح
function showBrowserNotification(title, body, icon = '/favicon.ico') {
    if ('Notification' in window && Notification.permission === 'granted') {
        const notification = new Notification(title, {
            body: body,
            icon: icon,
            badge: icon,
            tag: 'social-app',
            requireInteraction: false,
            silent: false
        });

        notification.onclick = function() {
            window.focus();
            notification.close();
        };

        // إغلاق الإشعار تلقائياً بعد 5 ثوان
        setTimeout(() => {
            notification.close();
        }, 5000);
    }
}

// معالجة الإشعارات الجديدة في الوقت الفعلي
function handleRealtimeNotification(notification) {
    // تحديث شارة الإشعارات
    updateNotificationsBadge();

    // إظهار إشعار المتصفح
    if (localStorage.getItem('notificationsEnabled') === 'true') {
        showBrowserNotification(
            'إشعار جديد - شبكة التواصل',
            notification.content,
            notification.profiles?.avatar_url
        );
    }

    // إضافة الإشعار إلى القائمة إذا كان المستخدم في صفحة الإشعارات
    if (currentPage === 'notifications') {
        const notificationsContainer = document.getElementById('notifications-list');
        const newNotificationHTML = createNotificationHTML(notification);

        // إضافة الإشعار في الأعلى
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = newNotificationHTML;
        const newNotificationElement = tempDiv.firstElementChild;

        notificationsContainer.insertBefore(newNotificationElement, notificationsContainer.firstChild);

        // إضافة تأثير بصري
        newNotificationElement.style.animation = 'slideInFromTop 0.5s ease-out';

        // إعداد مستمعي الأحداث للإشعار الجديد
        setupNotificationEventListeners();
    }
}

// عرض إعدادات الإشعارات
function showNotificationSettings() {
    const notificationsEnabled = localStorage.getItem('notificationsEnabled') === 'true';
    const soundEnabled = localStorage.getItem('notificationSound') !== 'false';

    const settingsHTML = `
        <div class="notification-settings">
            <div class="setting-item">
                <label class="setting-label">
                    <input type="checkbox" id="browser-notifications" ${notificationsEnabled ? 'checked' : ''}>
                    <span>إشعارات المتصفح</span>
                </label>
                <p class="setting-description">تفعيل الإشعارات المنبثقة في المتصفح</p>
            </div>

            <div class="setting-item">
                <label class="setting-label">
                    <input type="checkbox" id="notification-sound" ${soundEnabled ? 'checked' : ''}>
                    <span>الصوت</span>
                </label>
                <p class="setting-description">تشغيل صوت عند وصول إشعار جديد</p>
            </div>

            <div class="setting-item">
                <h4>أنواع الإشعارات</h4>
                <label class="setting-label">
                    <input type="checkbox" id="like-notifications" checked>
                    <span>الإعجابات</span>
                </label>
                <label class="setting-label">
                    <input type="checkbox" id="comment-notifications" checked>
                    <span>التعليقات</span>
                </label>
                <label class="setting-label">
                    <input type="checkbox" id="follow-notifications" checked>
                    <span>المتابعات الجديدة</span>
                </label>
                <label class="setting-label">
                    <input type="checkbox" id="message-notifications" checked>
                    <span>الرسائل</span>
                </label>
            </div>

            <div class="settings-actions">
                <button onclick="saveNotificationSettings()" class="btn-primary">حفظ الإعدادات</button>
                <button onclick="closeModal()" class="btn-secondary">إلغاء</button>
            </div>
        </div>
    `;

    showModal('إعدادات الإشعارات', settingsHTML);
}

// حفظ إعدادات الإشعارات
async function saveNotificationSettings() {
    const browserNotifications = document.getElementById('browser-notifications').checked;
    const notificationSound = document.getElementById('notification-sound').checked;

    // حفظ إعدادات المتصفح
    localStorage.setItem('notificationSound', notificationSound.toString());

    if (browserNotifications) {
        const granted = await requestNotificationPermission();
        if (!granted) {
            showError('فشل في تفعيل إشعارات المتصفح. يرجى التحقق من إعدادات المتصفح.');
            return;
        }
    } else {
        localStorage.setItem('notificationsEnabled', 'false');
    }

    // حفظ إعدادات أنواع الإشعارات
    const notificationTypes = {
        likes: document.getElementById('like-notifications').checked,
        comments: document.getElementById('comment-notifications').checked,
        follows: document.getElementById('follow-notifications').checked,
        messages: document.getElementById('message-notifications').checked
    };

    localStorage.setItem('notificationTypes', JSON.stringify(notificationTypes));

    closeModal();
    showSuccess('تم حفظ الإعدادات بنجاح!');
}

// البحث
async function handleSearch() {
    const searchInput = document.getElementById('search-input');

    if (!searchInput) {
        console.warn('عنصر البحث غير موجود');
        return;
    }

    const query = searchInput.value.trim();

    if (query.length < 2) return;

    try {
        const { data: users, error } = await supabase
            .from('profiles')
            .select('*')
            .ilike('name', `%${query}%`)
            .neq('id', currentUser.id)
            .limit(10);

        if (error) throw error;

        // عرض نتائج البحث في نافذة منبثقة
        showSearchResults(users);
    } catch (error) {
        console.error('خطأ في البحث:', error);
    }
}

// عرض نتائج البحث
function showSearchResults(users) {
    const content = users.length === 0 ?
        '<p>لا توجد نتائج</p>' :
        users.map(user => createFriendCardHTML(user, 'suggestion')).join('');

    showModal('نتائج البحث', content);
    setupFriendsEventListeners();
}

// إعداد الاشتراكات في الوقت الفعلي
function setupRealTimeSubscriptions() {
    // الاستماع للمنشورات الجديدة
    supabase
        .channel('posts')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'posts' }, (payload) => {
            if (currentPage === 'feed') {
                loadFeed();
            }
        })
        .subscribe();

    // الاستماع للرسائل الجديدة
    supabase
        .channel('messages')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
            if (currentPage === 'messages') {
                loadMessages();
            }
            updateMessagesBadge();
        })
        .subscribe();

    // الاستماع للإشعارات الجديدة
    supabase
        .channel('notifications')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications' }, (payload) => {
            if (payload.new.user_id === currentUser.id) {
                updateNotificationsBadge();
                if (currentPage === 'notifications') {
                    loadNotifications();
                }
            }
        })
        .subscribe();
}

// تحديث شارة الإشعارات
async function updateNotificationsBadge() {
    if (!currentUser) return;

    try {
        const { count } = await supabase
            .from('notifications')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', currentUser.id)
            .eq('read', false);

        const badge = document.getElementById('notification-count');
        if (badge) {
            if (count > 0) {
                badge.textContent = count > 99 ? '99+' : count;
                badge.classList.remove('hidden');
            } else {
                badge.classList.add('hidden');
            }
        }
    } catch (error) {
        console.error('خطأ في تحديث شارة الإشعارات:', error);
    }
}

// تحديث شارة الرسائل
async function updateMessagesBadge() {
    if (!currentUser) return;

    try {
        const { count } = await supabase
            .from('messages')
            .select('*', { count: 'exact', head: true })
            .neq('sender_id', currentUser.id)
            .eq('read', false);

        const badge = document.getElementById('messages-count');
        if (badge) {
            if (count > 0) {
                badge.textContent = count > 99 ? '99+' : count;
                badge.classList.remove('hidden');
            } else {
                badge.classList.add('hidden');
            }
        }
    } catch (error) {
        console.error('خطأ في تحديث شارة الرسائل:', error);
    }
}

// تبديل القائمة المنسدلة للمستخدم
function toggleUserMenu() {
    const menu = document.querySelector('.dropdown-menu');
    menu.classList.toggle('hidden');
}

// تسجيل الخروج
async function handleLogout() {
    try {
        await supabase.auth.signOut();
        currentUser = null;
        showAuth();
        showSuccess('تم تسجيل الخروج بنجاح!');
    } catch (error) {
        console.error('خطأ في تسجيل الخروج:', error);
        showError('خطأ في تسجيل الخروج');
    }
}

// عرض النافذة المنبثقة
function showModal(title, content) {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-content').innerHTML = content;
    document.getElementById('modal-overlay').classList.remove('hidden');
}

// إغلاق النافذة المنبثقة
function closeModal() {
    document.getElementById('modal-overlay').classList.add('hidden');
}

// عرض رسالة نجاح
function showSuccess(message) {
    // إزالة أي رسائل موجودة
    const existingAlerts = document.querySelectorAll('.success, .error');
    existingAlerts.forEach(alert => alert.remove());

    const alert = document.createElement('div');
    alert.className = 'success';
    alert.textContent = message;
    alert.style.position = 'fixed';
    alert.style.top = '20px';
    alert.style.right = '20px';
    alert.style.zIndex = '9999';
    alert.style.animation = 'fadeIn 0.3s ease-out';
    alert.style.maxWidth = '400px';
    alert.style.wordWrap = 'break-word';
    document.body.appendChild(alert);

    setTimeout(() => {
        if (alert.parentNode) {
            alert.style.animation = 'fadeOut 0.3s ease-out';
            setTimeout(() => {
                if (alert.parentNode) alert.remove();
            }, 300);
        }
    }, 3000);
}

// عرض رسالة خطأ
function showError(message) {
    // إزالة أي رسائل موجودة
    const existingAlerts = document.querySelectorAll('.success, .error');
    existingAlerts.forEach(alert => alert.remove());

    const alert = document.createElement('div');
    alert.className = 'error';
    alert.textContent = message;
    alert.style.position = 'fixed';
    alert.style.top = '20px';
    alert.style.right = '20px';
    alert.style.zIndex = '9999';
    alert.style.animation = 'fadeIn 0.3s ease-out';
    alert.style.maxWidth = '400px';
    alert.style.wordWrap = 'break-word';
    document.body.appendChild(alert);

    setTimeout(() => {
        if (alert.parentNode) {
            alert.style.animation = 'fadeOut 0.3s ease-out';
            setTimeout(() => {
                if (alert.parentNode) alert.remove();
            }, 300);
        }
    }, 5000);
}

// تنسيق التاريخ
function formatDate(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now - date;

    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'الآن';
    if (minutes < 60) return `منذ ${minutes} دقيقة`;
    if (hours < 24) return `منذ ${hours} ساعة`;
    if (days < 7) return `منذ ${days} يوم`;

    return date.toLocaleDateString('ar-SA');
}

// مشاركة المنشور
async function sharePost(postId) {
    try {
        // إنشاء رابط للمنشور
        const postUrl = `${window.location.origin}#post-${postId}`;

        // محاولة استخدام Web Share API إذا كان متاحاً
        if (navigator.share) {
            await navigator.share({
                title: 'منشور من شبكة التواصل',
                text: 'شاهد هذا المنشور الرائع!',
                url: postUrl
            });
            showSuccess('تم مشاركة المنشور بنجاح!');
        } else {
            // نسخ الرابط إلى الحافظة
            await navigator.clipboard.writeText(postUrl);
            showSuccess('تم نسخ رابط المنشور إلى الحافظة!');
        }
    } catch (error) {
        console.error('خطأ في مشاركة المنشور:', error);

        // محاولة بديلة لنسخ الرابط
        const postUrl = `${window.location.origin}#post-${postId}`;
        const textArea = document.createElement('textarea');
        textArea.value = postUrl;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);

        showSuccess('تم نسخ رابط المنشور!');
    }
}

// تحديث الملف الشخصي
async function updateProfile() {
    const nameInput = document.getElementById('edit-name');
    const bioInput = document.getElementById('edit-bio');
    const avatarInput = document.getElementById('avatar-upload');

    if (!nameInput || !bioInput) {
        showError('خطأ في تحميل النموذج');
        return;
    }

    const profileData = {
        name: nameInput.value.trim(),
        bio: bioInput.value.trim()
    };

    if (!profileData.name) {
        showError('يرجى إدخال الاسم');
        return;
    }

    try {
        // إظهار حالة التحميل
        const saveButton = document.querySelector('button[onclick="updateProfile()"]');
        if (saveButton) {
            saveButton.disabled = true;
            saveButton.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الحفظ...';
        }

        // رفع الصورة الجديدة إذا تم اختيارها
        if (avatarInput && avatarInput.files && avatarInput.files[0]) {
            try {
                const newAvatarUrl = await uploadAvatar(avatarInput.files[0]);
                profileData.avatar_url = newAvatarUrl;

                // حذف الصورة القديمة من storage (اختياري)
                await deleteOldAvatar();
            } catch (uploadError) {
                console.error('خطأ في رفع الصورة:', uploadError);
                showError('خطأ في رفع الصورة الجديدة، سيتم حفظ باقي البيانات');
            }
        }

        // تحديث البيانات في قاعدة البيانات
        const { error } = await supabase
            .from('profiles')
            .update(profileData)
            .eq('id', currentUser.id);

        if (error) throw error;

        // تحديث واجهة المستخدم
        loadUserData();
        closeModal();
        showSuccess('تم تحديث الملف الشخصي بنجاح!');

    } catch (error) {
        console.error('خطأ في تحديث الملف الشخصي:', error);
        showError('خطأ في تحديث الملف الشخصي: ' + error.message);
    } finally {
        // إعادة تفعيل الزر
        const saveButton = document.querySelector('button[onclick="updateProfile()"]');
        if (saveButton) {
            saveButton.disabled = false;
            saveButton.innerHTML = '<i class="fas fa-save"></i> حفظ التغييرات';
        }
    }
}

// معاينة الصورة الشخصية الجديدة
function previewAvatar(input) {
    if (input.files && input.files[0]) {
        const file = input.files[0];

        // التحقق من نوع الملف
        if (!file.type.startsWith('image/')) {
            showError('يرجى اختيار ملف صورة صحيح');
            return;
        }

        // التحقق من حجم الملف (5MB max)
        if (file.size > 5 * 1024 * 1024) {
            showError('حجم الصورة يجب أن يكون أقل من 5 ميجابايت');
            return;
        }

        const reader = new FileReader();
        reader.onload = function(e) {
            const previewImg = document.getElementById('preview-avatar');
            if (previewImg) {
                previewImg.src = e.target.result;
            }
        };
        reader.readAsDataURL(file);
    }
}

// رفع الصورة الشخصية إلى Supabase Storage
async function uploadAvatar(file) {
    try {
        // إنشاء اسم ملف فريد
        const fileExt = file.name.split('.').pop();
        const fileName = `${currentUser.id}_${Date.now()}.${fileExt}`;

        // رفع الصورة إلى storage
        const { data, error } = await supabase.storage
            .from('avatars')
            .upload(fileName, file, {
                cacheControl: '3600',
                upsert: false
            });

        if (error) throw error;

        // الحصول على الرابط العام للصورة
        const { data: { publicUrl } } = supabase.storage
            .from('avatars')
            .getPublicUrl(fileName);

        return publicUrl;
    } catch (error) {
        console.error('خطأ في رفع الصورة:', error);
        throw error;
    }
}

// حذف الصورة الشخصية القديمة من storage
async function deleteOldAvatar() {
    try {
        // الحصول على الصورة القديمة
        const { data: profile } = await supabase
            .from('profiles')
            .select('avatar_url')
            .eq('id', currentUser.id)
            .single();

        if (profile && profile.avatar_url && !profile.avatar_url.includes('ui-avatars.com')) {
            // استخراج اسم الملف من الرابط
            const urlParts = profile.avatar_url.split('/');
            const fileName = urlParts[urlParts.length - 1];

            // حذف الملف من storage
            await supabase.storage
                .from('avatars')
                .remove([fileName]);
        }
    } catch (error) {
        console.warn('لم يتم حذف الصورة القديمة:', error);
    }
}

// عرض نموذج تحديث الملف الشخصي
async function showEditProfile() {
    try {
        const { data: profile, error } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', currentUser.id)
            .single();

        if (error) throw error;

        const editProfileHTML = `
            <div class="edit-profile-form">
                <div class="profile-avatar-section" style="text-align: center; margin-bottom: 25px;">
                    <div class="avatar-preview" style="position: relative; display: inline-block;">
                        <img id="preview-avatar" src="${profile.avatar_url}" alt="الصورة الشخصية" style="width: 120px; height: 120px; border-radius: 50%; object-fit: cover; border: 4px solid #667eea; margin-bottom: 15px;">
                        <button type="button" onclick="document.getElementById('avatar-upload').click()" style="position: absolute; bottom: 10px; right: 10px; background: #667eea; color: white; border: none; width: 35px; height: 35px; border-radius: 50%; cursor: pointer; display: flex; align-items: center; justify-content: center;">
                            <i class="fas fa-camera" style="font-size: 14px;"></i>
                        </button>
                    </div>
                    <input type="file" id="avatar-upload" accept="image/*" style="display: none;" onchange="previewAvatar(this)">
                    <p style="color: #666; font-size: 14px; margin: 5px 0;">انقر على الكاميرا لتغيير الصورة</p>
                </div>

                <div class="input-group" style="margin-bottom: 20px;">
                    <label for="edit-name" style="display: block; margin-bottom: 5px; font-weight: bold;">الاسم:</label>
                    <input type="text" id="edit-name" value="${profile.name}" style="width: 100%; padding: 12px; border: 1px solid #ddd; border-radius: 8px; font-size: 16px;">
                </div>
                <div class="input-group" style="margin-bottom: 20px;">
                    <label for="edit-bio" style="display: block; margin-bottom: 5px; font-weight: bold;">النبذة الشخصية:</label>
                    <textarea id="edit-bio" style="width: 100%; padding: 12px; border: 1px solid #ddd; border-radius: 8px; font-size: 16px; min-height: 100px; resize: vertical;">${profile.bio || ''}</textarea>
                </div>

                <div style="text-align: center;">
                    <button onclick="updateProfile()" style="background: #667eea; color: white; border: none; padding: 12px 30px; border-radius: 25px; cursor: pointer; font-size: 16px; margin-left: 10px;">
                        <i class="fas fa-save"></i> حفظ التغييرات
                    </button>
                    <button onclick="closeModal()" style="background: #ccc; color: #333; border: none; padding: 12px 30px; border-radius: 25px; cursor: pointer; font-size: 16px;">إلغاء</button>
                </div>
            </div>
        `;

        showModal('تحديث الملف الشخصي', editProfileHTML);
    } catch (error) {
        console.error('خطأ في تحميل بيانات الملف الشخصي:', error);
        showError('خطأ في تحميل البيانات');
    }
}

// تبديل تبويبات الأصدقاء
function switchFriendsTab(tab) {
    document.querySelectorAll('.friends-tabs .tab-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelector(`[data-tab="${tab}"]`).classList.add('active');

    switch(tab) {
        case 'suggestions':
            loadFriendsSuggestions();
            break;
        case 'requests':
            loadFriendRequests();
            break;
        case 'friends':
            loadFriendsList();
            break;
    }
}

// تحميل اقتراحات الأصدقاء
async function loadFriendsSuggestions() {
    try {
        const { data: suggestions, error } = await supabase
            .from('profiles')
            .select('*')
            .neq('id', currentUser.id)
            .limit(10);

        if (error) throw error;

        const friendsContent = document.getElementById('friends-content');
        friendsContent.innerHTML = suggestions.length === 0 ?
            '<p style="text-align: center; padding: 40px; color: #666;">لا توجد اقتراحات متاحة</p>' :
            suggestions.map(user => createFriendCardHTML(user, 'suggestion')).join('');

        setupFriendsEventListeners();
    } catch (error) {
        console.error('خطأ في تحميل اقتراحات الأصدقاء:', error);
    }
}

// تحميل طلبات الصداقة
async function loadFriendRequests() {
    try {
        const { data: requests, error } = await supabase
            .from('follows')
            .select(`
                *,
                profiles!follows_follower_id_fkey(name, avatar_url, bio)
            `)
            .eq('following_id', currentUser.id);

        if (error) throw error;

        const friendsContent = document.getElementById('friends-content');
        friendsContent.innerHTML = requests.length === 0 ?
            '<p style="text-align: center; padding: 40px; color: #666;">لا توجد طلبات صداقة</p>' :
            requests.map(request => createFriendCardHTML(request.profiles, 'request')).join('');

        setupFriendsEventListeners();
    } catch (error) {
        console.error('خطأ في تحميل طلبات الصداقة:', error);
    }
}

// تحميل قائمة الأصدقاء
async function loadFriendsList() {
    try {
        const { data: friends, error } = await supabase
            .from('follows')
            .select(`
                *,
                profiles!follows_following_id_fkey(name, avatar_url, bio)
            `)
            .eq('follower_id', currentUser.id);

        if (error) throw error;

        const friendsContent = document.getElementById('friends-content');
        friendsContent.innerHTML = friends.length === 0 ?
            '<p style="text-align: center; padding: 40px; color: #666;">لا توجد أصدقاء حتى الآن</p>' :
            friends.map(friend => createFriendCardHTML(friend.profiles, 'friend')).join('');

        setupFriendsEventListeners();
    } catch (error) {
        console.error('خطأ في تحميل قائمة الأصدقاء:', error);
    }
}

// التحقق من الاتصال بالإنترنت
function checkConnection() {
    if (!navigator.onLine) {
        showError('لا يوجد اتصال بالإنترنت. يرجى التحقق من الاتصال والمحاولة مرة أخرى.');
        return false;
    }
    return true;
}

// معالجة أخطاء Supabase بشكل أفضل
function handleSupabaseError(error) {
    console.error('خطأ Supabase:', error);

    if (error.message.includes('JWT')) {
        showError('انتهت صلاحية الجلسة. يرجى تسجيل الدخول مرة أخرى.');
        handleLogout();
        return;
    }

    if (error.message.includes('network')) {
        showError('خطأ في الشبكة. يرجى التحقق من الاتصال.');
        return;
    }

    if (error.message.includes('duplicate')) {
        showError('هذا العنصر موجود بالفعل.');
        return;
    }

    showError('حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى.');
}

// حفظ البيانات محلياً كـ backup
function saveToLocalStorage(key, data) {
    try {
        localStorage.setItem(key, JSON.stringify(data));
    } catch (error) {
        console.warn('فشل في حفظ البيانات محلياً:', error);
    }
}

// قراءة البيانات المحفوظة محلياً
function getFromLocalStorage(key) {
    try {
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : null;
    } catch (error) {
        console.warn('فشل في قراءة البيانات المحلية:', error);
        return null;
    }
}

// تحديث آخر نشاط للمستخدم
async function updateLastActivity() {
    if (!currentUser) return;

    try {
        await supabase
            .from('profiles')
            .update({ last_seen: new Date().toISOString() })
            .eq('id', currentUser.id);
    } catch (error) {
        console.warn('فشل في تحديث آخر نشاط:', error);
    }
}

// تشغيل تحديث النشاط كل دقيقة
setInterval(updateLastActivity, 60000);

// مستمعي أحداث الاتصال بالإنترنت
window.addEventListener('online', () => {
    showSuccess('تم استعادة الاتصال بالإنترنت');
    // إعادة تحميل البيانات
    if (currentUser) {
        loadUserData();
        if (currentPage === 'feed') loadFeed();
    }
});

window.addEventListener('offline', () => {
    showError('انقطع الاتصال بالإنترنت. بعض الميزات قد لا تعمل.');
});

// تحسين أداء التطبيق بتأخير العمليات
function debounce(func, delay) {
    let timeoutId;
    return function (...args) {
        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => func.apply(this, args), delay);
    };
}

// تطبيق debounce على البحث
const debouncedSearch = debounce(handleSearch, 500);
const searchInput = document.getElementById('search-input');
if (searchInput) {
    searchInput.addEventListener('input', debouncedSearch);
}

// ========== وظائف صفحة الإعدادات ==========

// تحميل صفحة الإعدادات
function loadSettings() {
    // تحميل الإعدادات المحفوظة
    loadSavedSettings();
}

// تحميل الإعدادات المحفوظة
function loadSavedSettings() {
    // الوضع المظلم
    const darkMode = localStorage.getItem('darkMode') === 'true';
    document.getElementById('dark-mode-toggle').checked = darkMode;
    if (darkMode) document.body.classList.add('dark-mode');

    // حجم الخط
    const fontSize = localStorage.getItem('fontSize') || 'medium';
    document.getElementById('font-size').value = fontSize;
    document.body.className = document.body.className.replace(/font-\w+/g, '') + ` font-${fontSize}`;

    // إعدادات الإشعارات
    document.getElementById('browser-notifications').checked = localStorage.getItem('browserNotifications') === 'true';
    document.getElementById('like-notifications').checked = localStorage.getItem('likeNotifications') !== 'false';
    document.getElementById('comment-notifications').checked = localStorage.getItem('commentNotifications') !== 'false';
    document.getElementById('message-notifications').checked = localStorage.getItem('messageNotifications') !== 'false';

    // إعدادات الخصوصية
    document.getElementById('private-profile').checked = localStorage.getItem('privateProfile') === 'true';
    document.getElementById('show-status').checked = localStorage.getItem('showStatus') !== 'false';
    document.getElementById('searchable').checked = localStorage.getItem('searchable') !== 'false';

    // إعدادات أخرى
    document.getElementById('sound-effects').checked = localStorage.getItem('soundEffects') !== 'false';
    document.getElementById('data-saver').checked = localStorage.getItem('dataSaver') === 'true';

    // اللون النشط
    const activeColor = localStorage.getItem('themeColor') || 'blue';
    document.querySelectorAll('.color-option').forEach(option => {
        option.classList.remove('active');
        if (option.dataset.color === activeColor) {
            option.classList.add('active');
        }
    });
}

// تبديل الوضع المظلم
function toggleDarkMode() {
    const darkMode = document.getElementById('dark-mode-toggle').checked;
    localStorage.setItem('darkMode', darkMode);

    if (darkMode) {
        document.body.classList.add('dark-mode');
        showSuccess('تم تفعيل الوضع المظلم');
    } else {
        document.body.classList.remove('dark-mode');
        showSuccess('تم إلغاء الوضع المظلم');
    }
}

// تغيير حجم الخط
function changeFontSize() {
    const fontSize = document.getElementById('font-size').value;
    localStorage.setItem('fontSize', fontSize);

    // إزالة الأحجام السابقة وإضافة الجديد
    document.body.className = document.body.className.replace(/font-\w+/g, '') + ` font-${fontSize}`;

    showSuccess(`تم تغيير حجم الخط إلى ${fontSize === 'small' ? 'صغير' : fontSize === 'large' ? 'كبير' : 'متوسط'}`);
}

// تغيير لون التطبيق
function changeThemeColor(color) {
    localStorage.setItem('themeColor', color);

    // تحديث اللون النشط
    document.querySelectorAll('.color-option').forEach(option => {
        option.classList.remove('active');
        if (option.dataset.color === color) {
            option.classList.add('active');
        }
    });

    // تطبيق اللون (يمكن إضافة المزيد من المنطق هنا)
    const root = document.documentElement;
    switch(color) {
        case 'blue':
            root.style.setProperty('--primary-color', '#6366f1');
            break;
        case 'purple':
            root.style.setProperty('--primary-color', '#8b5cf6');
            break;
        case 'pink':
            root.style.setProperty('--primary-color', '#ec4899');
            break;
        case 'green':
            root.style.setProperty('--primary-color', '#10b981');
            break;
        case 'orange':
            root.style.setProperty('--primary-color', '#f59e0b');
            break;
    }

    showSuccess('تم تغيير لون التطبيق بنجاح');
}

// تبديل إشعارات المتصفح
async function toggleNotifications() {
    const enabled = document.getElementById('browser-notifications').checked;

    if (enabled) {
        const permission = await requestNotificationPermission();
        if (permission) {
            localStorage.setItem('browserNotifications', 'true');
            showSuccess('تم تفعيل إشعارات المتصفح');
        } else {
            document.getElementById('browser-notifications').checked = false;
            showError('تم رفض إذن الإشعارات');
        }
    } else {
        localStorage.setItem('browserNotifications', 'false');
        showSuccess('تم إلغاء إشعارات المتصفح');
    }
}

// تبديل إشعارات الإعجابات
function toggleLikeNotifications() {
    const enabled = document.getElementById('like-notifications').checked;
    localStorage.setItem('likeNotifications', enabled);
    showSuccess(enabled ? 'تم تفعيل إشعارات الإعجابات' : 'تم إلغاء إشعارات الإعجابات');
}

// تبديل إشعارات التعليقات
function toggleCommentNotifications() {
    const enabled = document.getElementById('comment-notifications').checked;
    localStorage.setItem('commentNotifications', enabled);
    showSuccess(enabled ? 'تم تفعيل إشعارات التعليقات' : 'تم إلغاء إشعارات التعليقات');
}

// تبديل إشعارات الرسائل
function toggleMessageNotifications() {
    const enabled = document.getElementById('message-notifications').checked;
    localStorage.setItem('messageNotifications', enabled);
    showSuccess(enabled ? 'تم تفعيل إشعارات الرسائل' : 'تم إلغاء إشعارات الرسائل');
}

// تبديل الملف الشخصي الخاص
function togglePrivateProfile() {
    const enabled = document.getElementById('private-profile').checked;
    localStorage.setItem('privateProfile', enabled);
    showSuccess(enabled ? 'تم تفعيل الملف الشخصي الخاص' : 'تم إلغاء الملف الشخصي الخاص');
}

// تبديل إظهار حالة الاتصال
function toggleShowStatus() {
    const enabled = document.getElementById('show-status').checked;
    localStorage.setItem('showStatus', enabled);
    showSuccess(enabled ? 'سيتم إظهار حالة الاتصال' : 'لن يتم إظهار حالة الاتصال');
}

// تغيير إمكانية البحث
function toggleSearchable() {
    const enabled = document.getElementById('searchable').checked;
    localStorage.setItem('searchable', enabled);
    showSuccess(enabled ? 'سيتم إظهارك في نتائج البحث' : 'لن يتم إظهارك في نتائج البحث');
}

// تغيير اللغة
function changeLanguage() {
    const language = document.getElementById('language').value;
    localStorage.setItem('language', language);
    showSuccess('سيتم تطبيق اللغة عند إعادة تحميل الصفحة');
    // يمكن إضافة منطق تغيير اللغة هنا
}

// تبديل تأثيرات الصوت
function toggleSoundEffects() {
    const enabled = document.getElementById('sound-effects').checked;
    localStorage.setItem('soundEffects', enabled);
    showSuccess(enabled ? 'تم تفعيل تأثيرات الصوت' : 'تم إلغاء تأثيرات الصوت');
}

// تبديل توفير البيانات
function toggleDataSaver() {
    const enabled = document.getElementById('data-saver').checked;
    localStorage.setItem('dataSaver', enabled);
    showSuccess(enabled ? 'تم تفعيل وضع توفير البيانات' : 'تم إلغاء وضع توفير البيانات');
}

// عرض نافذة تغيير كلمة المرور
function showChangePassword() {
    const changePasswordHTML = `
        <div class="change-password-form">
            <div class="form-group">
                <label for="current-password">كلمة المرور الحالية:</label>
                <input type="password" id="current-password" placeholder="أدخل كلمة المرور الحالية">
            </div>
            <div class="form-group">
                <label for="new-password">كلمة المرور الجديدة:</label>
                <input type="password" id="new-password" placeholder="أدخل كلمة المرور الجديدة">
            </div>
            <div class="form-group">
                <label for="confirm-password">تأكيد كلمة المرور:</label>
                <input type="password" id="confirm-password" placeholder="أعد إدخال كلمة المرور الجديدة">
            </div>
            <div class="form-actions">
                <button onclick="changePassword()" class="btn-primary">تغيير كلمة المرور</button>
                <button onclick="closeModal()" class="btn-secondary">إلغاء</button>
            </div>
        </div>
    `;

    showModal('تغيير كلمة المرور', changePasswordHTML);
}

// تغيير كلمة المرور
async function changePassword() {
    const currentPassword = document.getElementById('current-password').value;
    const newPassword = document.getElementById('new-password').value;
    const confirmPassword = document.getElementById('confirm-password').value;

    if (!currentPassword || !newPassword || !confirmPassword) {
        showError('يرجى ملء جميع الحقول');
        return;
    }

    if (newPassword !== confirmPassword) {
        showError('كلمة المرور الجديدة غير متطابقة');
        return;
    }

    if (newPassword.length < 6) {
        showError('كلمة المرور يجب أن تكون 6 أحرف على الأقل');
        return;
    }

    try {
        if (supabase) {
            const { error } = await supabase.auth.updateUser({
                password: newPassword
            });

            if (error) throw error;
        }

        closeModal();
        showSuccess('تم تغيير كلمة المرور بنجاح');
    } catch (error) {
        showError('خطأ في تغيير كلمة المرور: ' + error.message);
    }
}

// عرض نافذة حذف الحساب
function showDeleteAccount() {
    const deleteAccountHTML = `
        <div class="delete-account-form">
            <div class="warning-message">
                <i class="fas fa-exclamation-triangle" style="color: #ef4444; font-size: 3rem; margin-bottom: 16px;"></i>
                <h3 style="color: #ef4444; margin-bottom: 16px;">تحذير!</h3>
                <p style="margin-bottom: 24px; line-height: 1.6;">
                    هذا الإجراء لا يمكن التراجع عنه. سيتم حذف حسابك وجميع بياناتك نهائياً.
                </p>
                <div class="form-group">
                    <label for="delete-confirmation">اكتب "حذف حسابي" للتأكيد:</label>
                    <input type="text" id="delete-confirmation" placeholder="حذف حسابي">
                </div>
            </div>
            <div class="form-actions">
                <button onclick="deleteAccount()" class="danger-btn">حذف الحساب نهائياً</button>
                <button onclick="closeModal()" class="btn-secondary">إلغاء</button>
            </div>
        </div>
    `;

    showModal('حذف الحساب', deleteAccountHTML);
}

// حذف الحساب
async function deleteAccount() {
    const confirmation = document.getElementById('delete-confirmation').value;

    if (confirmation !== 'حذف حسابي') {
        showError('يرجى كتابة "حذف حسابي" للتأكيد');
        return;
    }

    try {
        if (supabase && currentUser) {
            // حذف جميع بيانات المستخدم
            await supabase.from('posts').delete().eq('user_id', currentUser.id);
            await supabase.from('comments').delete().eq('user_id', currentUser.id);
            await supabase.from('likes').delete().eq('user_id', currentUser.id);
            await supabase.from('follows').delete().eq('follower_id', currentUser.id);
            await supabase.from('follows').delete().eq('following_id', currentUser.id);
            await supabase.from('messages').delete().eq('sender_id', currentUser.id);
            await supabase.from('notifications').delete().eq('user_id', currentUser.id);
            await supabase.from('profiles').delete().eq('id', currentUser.id);

            // حذف الحساب
            await supabase.auth.admin.deleteUser(currentUser.id);
        }

        closeModal();
        showSuccess('تم حذف الحساب بنجاح');
        setTimeout(() => {
            handleLogout();
        }, 2000);
    } catch (error) {
        showError('خطأ في حذف الحساب: ' + error.message);
    }
}

// تصدير البيانات
async function exportData() {
    try {
        if (!currentUser) {
            showError('يجب تسجيل الدخول أولاً');
            return;
        }

        showSuccess('جاري تجهيز البيانات للتصدير...');

        const userData = {
            profile: await getUserData(),
            posts: await getUserPosts(),
            friends: await getUserFriends(),
            exportDate: new Date().toISOString()
        };

        const dataStr = JSON.stringify(userData, null, 2);
        const dataBlob = new Blob([dataStr], {type: 'application/json'});

        const link = document.createElement('a');
        link.href = URL.createObjectURL(dataBlob);
        link.download = `my-social-data-${new Date().toISOString().split('T')[0]}.json`;
        link.click();

        showSuccess('تم تصدير البيانات بنجاح');
    } catch (error) {
        showError('خطأ في تصدير البيانات: ' + error.message);
    }
}

// الحصول على بيانات المستخدم للتصدير
async function getUserData() {
    if (supabase) {
        const { data } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', currentUser.id)
            .single();
        return data;
    }
    return null;
}

// الحصول على منشورات المستخدم للتصدير
async function getUserPosts() {
    if (supabase) {
        const { data } = await supabase
            .from('posts')
            .select('*')
            .eq('user_id', currentUser.id);
        return data;
    }
    return [];
}

// الحصول على أصدقاء المستخدم للتصدير
async function getUserFriends() {
    if (supabase) {
        const { data } = await supabase
            .from('follows')
            .select('*')
            .eq('follower_id', currentUser.id);
        return data;
    }
    return [];
}

// ========== وظائف لوحة الإدارة ==========

// تحميل لوحة الإدارة
async function loadAdminPanel() {
    try {
        // التحقق من صلاحيات الأدمن
        const { data: userData } = await supabase
            .from('profiles')
            .select('role, is_admin, email')
            .eq('id', currentUser.id)
            .single();

        const isAdmin = userData.role === 'admin' || userData.is_admin === true || userData.email === 'admin@example.com';

        if (!isAdmin) {
            showError('غير مصرح لك بالوصول إلى لوحة الإدارة');
            switchPage('feed');
            return;
        }

        // تحميل إحصائيات عامة
        await loadAdminStats();

        // تحميل قائمة المستخدمين بشكل افتراضي
        loadUsersManagement();

    } catch (error) {
        console.error('خطأ في تحميل لوحة الإدارة:', error);
        showError('خطأ في تحميل لوحة الإدارة');
    }
}

// تحميل إحصائيات الإدارة
async function loadAdminStats() {
    try {
        // عدد المستخدمين
        const { count: usersCount } = await supabase
            .from('profiles')
            .select('*', { count: 'exact', head: true });

        // عدد المنشورات
        const { count: postsCount } = await supabase
            .from('posts')
            .select('*', { count: 'exact', head: true });

        // عدد الريلز
        const { count: reelsCount } = await supabase
            .from('posts')
            .select('*', { count: 'exact', head: true })
            .eq('type', 'reel');

        // عدد الإعجابات
        const { count: likesCount } = await supabase
            .from('likes')
            .select('*', { count: 'exact', head: true });

        // تحديث الإحصائيات في واجهة المستخدم
        const totalUsersEl = document.getElementById('total-users');
        const totalPostsEl = document.getElementById('total-posts');
        const totalReelsEl = document.getElementById('total-reels');
        const totalLikesEl = document.getElementById('total-likes');

        if (totalUsersEl) totalUsersEl.textContent = usersCount || 0;
        if (totalPostsEl) totalPostsEl.textContent = postsCount || 0;
        if (totalReelsEl) totalReelsEl.textContent = reelsCount || 0;
        if (totalLikesEl) totalLikesEl.textContent = likesCount || 0;

    } catch (error) {
        console.error('خطأ في تحميل إحصائيات الإدارة:', error);
    }
}

// تبديل تبويبات الإدارة
function switchAdminTab(tab) {
    // إخفاء جميع التبويبات
    document.querySelectorAll('.admin-tab-content').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.admin-tab-btn').forEach(b => b.classList.remove('active'));

    // إظهار التبويب المحدد
    document.getElementById(`admin-${tab}-tab`).classList.add('active');
    document.querySelector(`[onclick="switchAdminTab('${tab}')"]`).classList.add('active');

    // تحميل محتوى التبويب
    switch(tab) {
        case 'users':
            loadUsersManagement();
            break;
        case 'posts':
            loadPostsManagement();
            break;
        case 'reports':
            loadReportsManagement();
            break;
    }
}

// تحميل إدارة المستخدمين
async function loadUsersManagement() {
    try {
        // إضافة أزرار الفلتر المتقدم
        const adminSection = document.querySelector('#admin-users-tab .admin-section');
        if (adminSection && !adminSection.querySelector('.advanced-search-controls')) {
            const searchControls = `
                <div class="advanced-search-controls">
                    <div class="search-filters">
                        <button onclick="advancedUserFilter()" class="filter-btn">
                            <i class="fas fa-filter"></i> فلتر متقدم
                        </button>
                        <button onclick="exportUsersData()" class="export-btn">
                            <i class="fas fa-download"></i> تصدير البيانات
                        </button>
                        <button onclick="loadUsersManagement()" class="refresh-btn">
                            <i class="fas fa-sync"></i> تحديث
                        </button>
                    </div>
                </div>
            `;
            adminSection.querySelector('.admin-search').insertAdjacentHTML('afterend', searchControls);
        }

        const usersListContainer = document.getElementById('admin-users-list');
        usersListContainer.innerHTML = '<div class="loading"><i class="fas fa-spinner fa-spin"></i><p>جاري تحميل المستخدمين...</p></div>';

        const { data: users, error } = await supabase
            .from('profiles')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(50);

        if (error) throw error;

        const usersHTML = users.map(user => createUserManagementHTML(user)).join('');
        usersListContainer.innerHTML = usersHTML;

    } catch (error) {
        console.error('خطأ في تحميل المستخدمين:', error);
        document.getElementById('admin-users-list').innerHTML = '<div class="error">خطأ في تحميل المستخدمين</div>';
    }
}

// تصدير بيانات المستخدمين
async function exportUsersData() {
    try {
        showSuccess('جاري تحضير البيانات للتصدير...');

        const { data: users, error } = await supabase
            .from('profiles')
            .select('id, name, email, role, verified, is_suspended, created_at, last_seen')
            .order('created_at', { ascending: false });

        if (error) throw error;

        // تحويل البيانات إلى CSV
        const csvContent = convertToCSV(users);

        // تنزيل الملف
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `users-export-${new Date().toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        showSuccess('تم تصدير البيانات بنجاح');

        // تسجيل العملية
        await logAdminAction('export_users', 'system', 'users_export', {
            count: users.length
        });

    } catch (error) {
        console.error('خطأ في تصدير البيانات:', error);
        showError('خطأ في تصدير البيانات');
    }
}

// تحويل البيانات إلى CSV
function convertToCSV(data) {
    const headers = ['ID', 'الاسم', 'البريد الإلكتروني', 'الدور', 'موثق', 'معلق', 'تاريخ الانضمام', 'آخر ظهور'];
    const csvRows = [headers.join(',')];

    data.forEach(user => {
        const row = [
            user.id,
            `"${user.name || ''}"`,
            `"${user.email || ''}"`,
            user.role || 'user',
            user.verified ? 'نعم' : 'لا',
            user.is_suspended ? 'نعم' : 'لا',
            user.created_at ? new Date(user.created_at).toLocaleDateString('ar-SA') : '',
            user.last_seen ? new Date(user.last_seen).toLocaleDateString('ar-SA') : ''
        ];
        csvRows.push(row.join(','));
    });

    return '\uFEFF' + csvRows.join('\n'); // إضافة BOM للتعامل مع العربية
}

// إنشاء HTML لإدارة المستخدم
function createUserManagementHTML(user) {
    const lastSeen = user.last_seen ? formatDate(user.last_seen) : 'غير محدد';
    const isOnline = user.last_seen && (new Date() - new Date(user.last_seen)) < 300000; // 5 minutes

    return `
        <div class="admin-user-card" data-user-id="${user.id}">
            <div class="user-info">
                <div class="user-avatar-container">
                    <img src="${user.avatar_url}" alt="${user.name}" class="user-avatar">
                    ${isOnline ? '<div class="online-indicator" title="متصل الآن"></div>' : ''}
                </div>
                <div class="user-details">
                    <h4>
                        ${user.name}
                        ${user.verified ? '<i class="fas fa-check-circle verified-badge" title="حساب موثق"></i>' : ''}
                        ${user.role === 'admin' ? '<i class="fas fa-crown admin-badge" title="مدير"></i>' : ''}
                        ${user.is_suspended ? '<i class="fas fa-ban" style="color: #ef4444;" title="حساب معلق"></i>' : ''}
                    </h4>
                    <p>${user.email}</p>
                    <small>انضم في: ${formatDate(user.created_at)}</small>
                    <small>آخر ظهور: ${lastSeen}</small>
                    ${user.is_suspended ? `<div class="suspension-info"><small style="color: #ef4444;">معلق: ${user.suspension_reason}</small></div>` : ''}
                </div>
            </div>
            <div class="user-actions">
                <button onclick="editUserName('${user.id}')" class="admin-btn edit-btn" title="تعديل الاسم">
                    <i class="fas fa-edit"></i>
                </button>
                <button onclick="toggleUserVerification('${user.id}', ${user.verified || false})"
                        class="admin-btn verify-btn ${user.verified ? 'verified' : ''}"
                        title="${user.verified ? 'إلغاء التوثيق' : 'توثيق الحساب'}">
                    <i class="fas fa-check-circle"></i>
                </button>
                <button onclick="toggleUserRole('${user.id}', '${user.role || 'user'}')"
                        class="admin-btn role-btn ${user.role === 'admin' ? 'admin' : ''}"
                        title="تغيير الصلاحية">
                    <i class="fas fa-crown"></i>
                </button>
                ${user.is_suspended ? `
                    <button onclick="unsuspendUser('${user.id}')" class="admin-btn" style="background: #10b981;" title="إلغاء التعليق">
                        <i class="fas fa-unlock"></i>
                    </button>
                ` : `
                    <button onclick="suspendUser('${user.id}')" class="admin-btn" style="background: #f59e0b;" title="تعليق الحساب">
                        <i class="fas fa-ban"></i>
                    </button>
                `}
                <button onclick="viewUserDetails('${user.id}')" class="admin-btn view-btn" title="عرض التفاصيل">
                    <i class="fas fa-eye"></i>
                </button>
                <button onclick="deleteUserAccount('${user.id}')" class="admin-btn delete-btn" title="حذف الحساب">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        </div>
    `;
}

// إلغاء تعليق المستخدم
async function unsuspendUser(userId) {
    try {
        const { error } = await supabase
            .from('profiles')
            .update({
                is_suspended: false,
                suspension_reason: null
            })
            .eq('id', userId);

        if (error) throw error;

        // تسجيل العملية
        await logAdminAction('unsuspend_user', 'user', userId);

        showSuccess('تم إلغاء تعليق الحساب بنجاح');
        loadUsersManagement(); // إعادة تحميل القائمة

    } catch (error) {
        console.error('خطأ في إلغاء تعليق الحساب:', error);
        showError('خطأ في إلغاء تعليق الحساب');
    }
}

// عرض تفاصيل المستخدم
async function viewUserDetails(userId) {
    try {
        // الحصول على بيانات المستخدم مع الإحصائيات
        const [userResult, postsResult, followersResult, followingResult] = await Promise.all([
            supabase.from('profiles').select('*').eq('id', userId).single(),
            supabase.from('posts').select('*', { count: 'exact', head: true }).eq('user_id', userId),
            supabase.from('follows').select('*', { count: 'exact', head: true }).eq('following_id', userId),
            supabase.from('follows').select('*', { count: 'exact', head: true }).eq('follower_id', userId)
        ]);

        if (userResult.error) throw userResult.error;

        const user = userResult.data;
        const postsCount = postsResult.count || 0;
        const followersCount = followersResult.count || 0;
        const followingCount = followingResult.count || 0;

        const userDetailsHTML = `
            <div class="user-details-view">
                <h4>تفاصيل المستخدم</h4>
                <div class="user-profile-detailed">
                    <img src="${user.avatar_url}" alt="${user.name}" style="width: 100px; height: 100px; border-radius: 50%; margin-bottom: 15px;">
                    <h5>${user.name} ${user.verified ? '<i class="fas fa-check-circle verified-badge"></i>' : ''}</h5>
                    <p><strong>البريد الإلكتروني:</strong> ${user.email}</p>
                    <p><strong>النبذة:</strong> ${user.bio || 'لا توجد نبذة'}</p>
                    <p><strong>الدور:</strong> ${user.role === 'admin' ? 'مدير' : 'مستخدم'}</p>
                    <p><strong>تاريخ الانضمام:</strong> ${formatDate(user.created_at)}</p>
                    <p><strong>آخر ظهور:</strong> ${formatDate(user.last_seen)}</p>
                    ${user.is_suspended ? `<p style="color: #ef4444;"><strong>حالة التعليق:</strong> ${user.suspension_reason}</p>` : ''}

                    <div class="user-stats-detailed">
                        <h6>الإحصائيات:</h6>
                        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 15px; margin-top: 10px;">
                            <div style="text-align: center; padding: 10px; background: rgba(124, 58, 237, 0.1); border-radius: 8px;">
                                <strong>${postsCount}</strong><br><small>منشور</small>
                            </div>
                            <div style="text-align: center; padding: 10px; background: rgba(124, 58, 237, 0.1); border-radius: 8px;">
                                <strong>${followersCount}</strong><br><small>متابع</small>
                            </div>
                            <div style="text-align: center; padding: 10px; background: rgba(124, 58, 237, 0.1); border-radius: 8px;">
                                <strong>${followingCount}</strong><br><small>يتابع</small>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="user-actions-detailed" style="margin-top: 20px; text-align: center;">
                    <button onclick="editUserName('${user.id}')" class="admin-btn edit-btn">تعديل الاسم</button>
                    <button onclick="toggleUserVerification('${user.id}', ${user.verified})" class="admin-btn verify-btn">
                        ${user.verified ? 'إلغاء التوثيق' : 'توثيق الحساب'}
                    </button>
                    <button onclick="closeModal()" class="btn-secondary">إغلاق</button>
                </div>
            </div>
        `;

        showModal('تفاصيل المستخدم', userDetailsHTML);
    } catch (error) {
        console.error('خطأ في تحميل تفاصيل المستخدم:', error);
        showError('خطأ في تحميل التفاصيل');
    }
}

// فلترة المستخدمين المتقدمة
async function advancedUserFilter() {
    const filterHTML = `
        <div class="advanced-filter-form">
            <h4>البحث المتقدم</h4>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin: 15px 0;">
                <div>
                    <label>الدور:</label>
                    <select id="role-filter">
                        <option value="all">الكل</option>
                        <option value="user">مستخدم</option>
                        <option value="admin">مدير</option>
                    </select>
                </div>
                <div>
                    <label>حالة التوثيق:</label>
                    <select id="verified-filter">
                        <option value="all">الكل</option>
                        <option value="true">موثق</option>
                        <option value="false">غير موثق</option>
                    </select>
                </div>
                <div>
                    <label>حالة الحساب:</label>
                    <select id="status-filter">
                        <option value="all">الكل</option>
                        <option value="active">نشط</option>
                        <option value="suspended">معلق</option>
                    </select>
                </div>
                <div>
                    <label>تاريخ الانضمام:</label>
                    <select id="date-filter">
                        <option value="all">الكل</option>
                        <option value="today">اليوم</option>
                        <option value="week">هذا الأسبوع</option>
                        <option value="month">هذا الشهر</option>
                    </select>
                </div>
            </div>
            <div style="text-align: center; margin-top: 20px;">
                <button onclick="applyAdvancedFilter()" class="btn-primary">تطبيق الفلتر</button>
                <button onclick="closeModal()" class="btn-secondary" style="margin-right: 10px;">إلغاء</button>
            </div>
        </div>
    `;

    showModal('البحث المتقدم', filterHTML);
}

// تطبيق الفلتر المتقدم
async function applyAdvancedFilter() {
    try {
        const role = document.getElementById('role-filter').value;
        const verified = document.getElementById('verified-filter').value;
        const status = document.getElementById('status-filter').value;
        const dateRange = document.getElementById('date-filter').value;

        let query = supabase
            .from('profiles')
            .select('*')
            .order('created_at', { ascending: false });

        // تطبيق الفلاتر
        if (role !== 'all') {
            query = query.eq('role', role);
        }

        if (verified !== 'all') {
            query = query.eq('verified', verified === 'true');
        }

        if (status !== 'all') {
            query = query.eq('is_suspended', status === 'suspended');
        }

        if (dateRange !== 'all') {
            const date = new Date();
            switch(dateRange) {
                case 'today':
                    date.setHours(0, 0, 0, 0);
                    break;
                case 'week':
                    date.setDate(date.getDate() - 7);
                    break;
                case 'month':
                    date.setMonth(date.getMonth() - 1);
                    break;
            }
            query = query.gte('created_at', date.toISOString());
        }

        const { data: users, error } = await query.limit(100);

        if (error) throw error;

        const usersListContainer = document.getElementById('admin-users-list');
        if (users.length === 0) {
            usersListContainer.innerHTML = '<div class="no-results">لا توجد نتائج تطابق الفلتر</div>';
        } else {
            const usersHTML = users.map(user => createUserManagementHTML(user)).join('');
            usersListContainer.innerHTML = usersHTML;
        }

        closeModal();
        showSuccess(`تم العثور على ${users.length} مستخدم`);

    } catch (error) {
        console.error('خطأ في تطبيق الفلتر:', error);
        showError('خطأ في تطبيق الفلتر');
    }
}

// تعديل اسم المستخدم
async function editUserName(userId) {
    try {
        // الحصول على البيانات الحالية
        const { data: user, error } = await supabase
            .from('profiles')
            .select('name')
            .eq('id', userId)
            .single();

        if (error) throw error;

        const editNameHTML = `
            <div class="edit-user-name">
                <h4>تعديل اسم المستخدم</h4>
                <div class="form-group">
                    <label for="new-user-name">الاسم الجديد:</label>
                    <input type="text" id="new-user-name" value="${user.name}" placeholder="أدخل الاسم الجديد">
                </div>
                <div class="form-actions">
                    <button onclick="saveUserName('${userId}')" class="btn-primary">حفظ التغييرات</button>
                    <button onclick="closeModal()" class="btn-secondary">إلغاء</button>
                </div>
            </div>
        `;

        showModal('تعديل الاسم', editNameHTML);
    } catch (error) {
        console.error('خطأ في تحميل بيانات المستخدم:', error);
        showError('خطأ في تحميل البيانات');
    }
}

// حفظ اسم المستخدم الجديد
async function saveUserName(userId) {
    const newName = document.getElementById('new-user-name').value.trim();

    if (!newName) {
        showError('يرجى إدخال اسم صحيح');
        return;
    }

    try {
        // الحصول على الاسم القديم
        const { data: oldUser } = await supabase
            .from('profiles')
            .select('name')
            .eq('id', userId)
            .single();

        const { error } = await supabase
            .from('profiles')
            .update({ name: newName })
            .eq('id', userId);

        if (error) throw error;

        // تسجيل العملية
        await logAdminAction('edit_user', 'user', userId, {
            field: 'name',
            old_value: oldUser?.name,
            new_value: newName
        });

        closeModal();
        showSuccess('تم تحديث اسم المستخدم بنجاح!');
        loadUsersManagement(); // إعادة تحميل القائمة
    } catch (error) {
        console.error('خطأ في تحديث الاسم:', error);
        showError('خطأ في تحديث الاسم');
    }
}

// تبديل توثيق المستخدم
async function toggleUserVerification(userId, currentStatus) {
    const newStatus = !currentStatus;

    try {
        const { error } = await supabase
            .from('profiles')
            .update({ verified: newStatus })
            .eq('id', userId);

        if (error) throw error;

        // تسجيل العملية
        await logAdminAction(
            newStatus ? 'verify_user' : 'unverify_user',
            'user',
            userId,
            { verified: newStatus }
        );

        showSuccess(newStatus ? 'تم توثيق الحساب بنجاح!' : 'تم إلغاء توثيق الحساب');
        loadUsersManagement(); // إعادة تحميل القائمة

        // إنشاء إشعار للمستخدم
        if (newStatus) {
            await createNotificationForUser(userId, 'verification', 'تم توثيق حسابك بنجاح! 🎉');
        }
    } catch (error) {
        console.error('خطأ في تبديل التوثيق:', error);
        showError('خطأ في تحديث حالة التوثيق');
    }
}

// تبديل صلاحية المستخدم
async function toggleUserRole(userId, currentRole) {
    const newRole = currentRole === 'admin' ? 'user' : 'admin';

    const confirmHTML = `
        <div class="role-confirm">
            <h4>${newRole === 'admin' ? 'ترقية إلى مدير' : 'إزالة صلاحية الإدارة'}</h4>
            <p>هل أنت متأكد من تغيير صلاحية هذا المستخدم؟</p>
            <div style="margin-top: 20px; text-align: center;">
                <button onclick="confirmRoleChange('${userId}', '${newRole}')" class="btn-primary">تأكيد</button>
                <button onclick="closeModal()" class="btn-secondary" style="margin-right: 10px;">إلغاء</button>
            </div>
        </div>
    `;

    showModal('تغيير الصلاحية', confirmHTML);
}

// تأكيد تغيير الصلاحية
async function confirmRoleChange(userId, newRole) {
    try {
        // الحصول على الدور القديم
        const { data: oldUser } = await supabase
            .from('profiles')
            .select('role')
            .eq('id', userId)
            .single();

        const { error } = await supabase
            .from('profiles')
            .update({ role: newRole, is_admin: newRole === 'admin' })
            .eq('id', userId);

        if (error) throw error;

        // تسجيل العملية
        await logAdminAction(
            newRole === 'admin' ? 'promote_user' : 'demote_user',
            'user',
            userId,
            { old_role: oldUser?.role, new_role: newRole }
        );

        closeModal();
        showSuccess(`تم ${newRole === 'admin' ? 'ترقية المستخدم إلى مدير' : 'إزالة صلاحية الإدارة'} بنجاح!`);
        loadUsersManagement(); // إعادة تحميل القائمة
    } catch (error) {
        console.error('خطأ في تغيير الصلاحية:', error);
        showError('خطأ في تحديث الصلاحية');
    }
}

// حذف حساب المستخدم
async function deleteUserAccount(userId) {
    try {
        // الحصول على اسم المستخدم
        const { data: user } = await supabase
            .from('profiles')
            .select('name')
            .eq('id', userId)
            .single();

        const confirmHTML = `
            <div class="delete-user-confirm">
                <i class="fas fa-exclamation-triangle" style="color: #ef4444; font-size: 3rem; margin-bottom: 16px;"></i>
                <h4 style="color: #ef4444;">حذف الحساب نهائياً</h4>
                <p>هل أنت متأكد من حذف حساب <strong>${user?.name || 'هذا المستخدم'}</strong>؟</p>
                <p style="color: #ef4444; font-size: 14px;">⚠️ هذا الإجراء لا يمكن التراجع عنه وسيتم حذف جميع البيانات نهائياً!</p>
                <div style="margin-top: 20px; text-align: center;">
                    <button onclick="confirmUserDeletion('${userId}')" class="danger-btn">حذف الحساب نهائياً</button>
                    <button onclick="closeModal()" class="btn-secondary" style="margin-right: 10px;">إلغاء</button>
                </div>
            </div>
        `;

        showModal('تحذير - حذف الحساب', confirmHTML);
    } catch (error) {
        console.error('خطأ في تحميل بيانات المستخدم:', error);
        showError('خطأ في تحميل البيانات');
    }
}

// تأكيد حذف المستخدم
async function confirmUserDeletion(userId) {
    try {
        // الحصول على بيانات المستخدم قبل الحذف
        const { data: userData } = await supabase
            .from('profiles')
            .select('name, email')
            .eq('id', userId)
            .single();

        // حذف جميع البيانات المرتبطة بالمستخدم
        await supabase.from('comments').delete().eq('user_id', userId);
        await supabase.from('likes').delete().eq('user_id', userId);
        await supabase.from('follows').delete().eq('follower_id', userId);
        await supabase.from('follows').delete().eq('following_id', userId);
        await supabase.from('messages').delete().eq('sender_id', userId);
        await supabase.from('notifications').delete().eq('user_id', userId);
        await supabase.from('reports').delete().eq('reporter_id', userId);
        await supabase.from('reports').delete().eq('reported_user_id', userId);
        await supabase.from('hidden_posts').delete().eq('user_id', userId);
        await supabase.from('blocked_users').delete().eq('blocker_id', userId);
        await supabase.from('blocked_users').delete().eq('blocked_id', userId);
        await supabase.from('posts').delete().eq('user_id', userId);

        // حذف الملف الشخصي
        const { error } = await supabase
            .from('profiles')
            .delete()
            .eq('id', userId);

        if (error) throw error;

        // تسجيل العملية
        await logAdminAction('delete_user', 'user', userId, {
            user_name: userData?.name,
            user_email: userData?.email
        });

        closeModal();
        showSuccess('تم حذف الحساب وجميع البيانات المرتبطة به بنجاح');
        loadUsersManagement(); // إعادة تحميل القائمة
    } catch (error) {
        console.error('خطأ في حذف المستخدم:', error);
        showError('خطأ في حذف الحساب');
    }
}

// البحث عن المستخدمين
async function searchUsers() {
    const searchInput = document.getElementById('admin-user-search');
    const query = searchInput.value.trim();

    if (!query) {
        loadUsersManagement();
        return;
    }

    try {
        const { data: users, error } = await supabase
            .from('profiles')
            .select('*')
            .or(`name.ilike.%${query}%,email.ilike.%${query}%`)
            .order('created_at', { ascending: false });

        if (error) throw error;

        const usersListContainer = document.getElementById('admin-users-list');
        if (users.length === 0) {
            usersListContainer.innerHTML = '<div class="no-results">لا توجد نتائج للبحث</div>';
        } else {
            const usersHTML = users.map(user => createUserManagementHTML(user)).join('');
            usersListContainer.innerHTML = usersHTML;
        }
    } catch (error) {
        console.error('خطأ في البحث:', error);
        showError('خطأ في البحث');
    }
}

// إنشاء إشعار للمستخدم
async function createNotificationForUser(userId, type, content) {
    try {
        await supabase
            .from('notifications')
            .insert([{
                user_id: userId,
                type: type,
                content: content,
                related_user_id: currentUser.id
            }]);
    } catch (error) {
        console.error('خطأ في إنشاء الإشعار:', error);
    }
}

// تحميل إدارة المنشورات
async function loadPostsManagement() {
    try {
        const postsListContainer = document.getElementById('admin-posts-list');
        postsListContainer.innerHTML = '<div class="loading"><i class="fas fa-spinner fa-spin"></i><p>جاري تحميل المنشورات...</p></div>';

        const { data: posts, error } = await supabase
            .from('posts')
            .select(`
                *,
                profiles(name, avatar_url, verified)
            `)
            .order('created_at', { ascending: false })
            .limit(30);

        if (error) throw error;

        const postsHTML = posts.map(post => createPostManagementHTML(post)).join('');
        postsListContainer.innerHTML = postsHTML;

    } catch (error) {
        console.error('خطأ في تحميل المنشورات:', error);
        document.getElementById('admin-posts-list').innerHTML = '<div class="error">خطأ في تحميل المنشورات</div>';
    }
}

// إنشاء HTML لإدارة المنشور
function createPostManagementHTML(post) {
    return `
        <div class="admin-post-card" data-post-id="${post.id}">
            <div class="post-info">
                <div class="post-author">
                    <img src="${post.profiles.avatar_url}" alt="${post.profiles.name}" class="author-avatar">
                    <div>
                        <h5>
                            ${post.profiles.name}
                            ${post.profiles.verified ? '<i class="fas fa-check-circle verified-badge"></i>' : ''}
                        </h5>
                        <small>${formatDate(post.created_at)}</small>
                    </div>
                </div>
                <div class="post-content-preview">
                    <p>${post.content.length > 100 ? post.content.substring(0, 100) + '...' : post.content}</p>
                    ${post.image_url ? '<i class="fas fa-image" title="يحتوي على صورة"></i>' : ''}
                </div>
            </div>
            <div class="post-actions">
                <button onclick="viewFullPost('${post.id}')" class="admin-btn view-btn" title="عرض المنشور">
                    <i class="fas fa-eye"></i>
                </button>
                <button onclick="deletePostAdmin('${post.id}')" class="admin-btn delete-btn" title="حذف المنشور">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        </div>
    `;
}

// عرض المنشور الكامل
async function viewFullPost(postId) {
    try {
        const { data: post, error } = await supabase
            .from('posts')
            .select(`
                *,
                profiles(name, avatar_url, verified)
            `)
            .eq('id', postId)
            .single();

        if (error) throw error;

        const postHTML = `
            <div class="full-post-view">
                <div class="post-header">
                    <img src="${post.profiles.avatar_url}" alt="${post.profiles.name}">
                    <div>
                        <h4>
                            ${post.profiles.name}
                            ${post.profiles.verified ? '<i class="fas fa-check-circle verified-badge"></i>' : ''}
                        </h4>
                        <small>${formatDate(post.created_at)}</small>
                    </div>
                </div>
                <div class="post-content">
                    <p>${post.content}</p>
                    ${post.image_url ? `<img src="${post.image_url}" alt="صورة المنشور" style="width: 100%; max-height: 400px; object-fit: cover; border-radius: 8px; margin-top: 10px;">` : ''}
                </div>
                <div class="admin-actions" style="margin-top: 20px; text-align: center;">
                    <button onclick="deletePostAdmin('${post.id}')" class="danger-btn">حذف المنشور</button>
                    <button onclick="closeModal()" class="btn-secondary" style="margin-right: 10px;">إغلاق</button>
                </div>
            </div>
        `;

        showModal('عرض المنشور', postHTML);
    } catch (error) {
        console.error('خطأ في تحميل المنشور:', error);
        showError('خطأ في تحميل المنشور');
    }
}

// حذف منشور من قبل الأدمن
async function deletePostAdmin(postId) {
    const confirmHTML = `
        <div class="delete-confirm">
            <h4>حذف المنشور</h4>
            <p>هل أنت متأكد من حذف هذا المنشور؟</p>
            <div style="margin-top: 20px; text-align: center;">
                <button onclick="confirmPostDeletion('${postId}')" class="danger-btn">حذف المنشور</button>
                <button onclick="closeModal()" class="btn-secondary" style="margin-right: 10px;">إلغاء</button>
            </div>
        </div>
    `;

    showModal('تأكيد الحذف', confirmHTML);
}

// تأكيد حذف المنشور
async function confirmPostDeletion(postId) {
    try {
        // الحصول على بيانات المنشور قبل الحذف
        const { data: postData } = await supabase
            .from('posts')
            .select('content, user_id, profiles(name)')
            .eq('id', postId)
            .single();

        // حذف التعليقات والإعجابات المرتبطة
        await supabase.from('comments').delete().eq('post_id', postId);
        await supabase.from('likes').delete().eq('post_id', postId);
        await supabase.from('reports').delete().eq('reported_post_id', postId);
        await supabase.from('hidden_posts').delete().eq('post_id', postId);

        // حذف المنشور
        const { error } = await supabase
            .from('posts')
            .delete()
            .eq('id', postId);

        if (error) throw error;

        // تسجيل العملية
        await logAdminAction('delete_post', 'post', postId, {
            content_preview: postData?.content?.substring(0, 100),
            author: postData?.profiles?.name
        });

        closeModal();
        showSuccess('تم حذف المنشور بنجاح');
        loadPostsManagement(); // إعادة تحميل القائمة
    } catch (error) {
        console.error('خطأ في حذف المنشور:', error);
        showError('خطأ في حذف المنشور');
    }
}

// تحميل إدارة التقارير
async function loadReportsManagement() {
    try {
        // تحديث الإحصائيات أولاً
        await loadAdminStats();

        // تحميل التقارير
        await loadReportsList();

        // تحميل سجل الإدارة
        await loadAdminLogs();

    } catch (error) {
        console.error('خطأ في تحميل التقارير:', error);
        showError('خطأ في تحميل بيانات التقارير');
    }
}

// تحميل قائمة التقارير
async function loadReportsList() {
    try {
        const { data: reports, error } = await supabase
            .from('reports')
            .select(`
                *,
                reporter:profiles!reports_reporter_id_fkey(name, avatar_url),
                reported_user:profiles!reports_reported_user_id_fkey(name, avatar_url),
                reported_post:posts!reports_reported_post_id_fkey(content, created_at),
                reviewer:profiles!reports_reviewed_by_fkey(name)
            `)
            .order('created_at', { ascending: false })
            .limit(50);

        if (error) throw error;

        // إضافة قسم التقارير إلى صفحة التقارير
        const reportsSection = `
            <div class="admin-section">
                <h3><i class="fas fa-flag"></i> التقارير المرسلة</h3>
                <div class="admin-filters">
                    <select id="reports-filter" onchange="filterReports()">
                        <option value="all">جميع التقارير</option>
                        <option value="pending">قيد المراجعة</option>
                        <option value="reviewed">تمت المراجعة</option>
                        <option value="resolved">تم الحل</option>
                        <option value="dismissed">تم الرفض</option>
                    </select>
                </div>
                <div id="reports-list" class="reports-list">
                    ${reports.length === 0 ? '<div class="no-results">لا توجد تقارير</div>' :
                        reports.map(report => createReportHTML(report)).join('')}
                </div>
            </div>
        `;

        // البحث عن القسم في الصفحة وإضافته
        const reportsTab = document.getElementById('admin-reports-tab');
        const existingSection = reportsTab.querySelector('.admin-section');
        if (existingSection) {
            existingSection.outerHTML = reportsSection;
        } else {
            reportsTab.innerHTML = reportsSection + reportsTab.innerHTML;
        }

    } catch (error) {
        console.error('خطأ في تحميل التقارير:', error);
    }
}

// إنشاء HTML للتقرير
function createReportHTML(report) {
    const statusColors = {
        'pending': '#f59e0b',
        'reviewed': '#3b82f6',
        'resolved': '#10b981',
        'dismissed': '#ef4444'
    };

    const statusLabels = {
        'pending': 'قيد المراجعة',
        'reviewed': 'تمت المراجعة',
        'resolved': 'تم الحل',
        'dismissed': 'تم الرفض'
    };

    return `
        <div class="report-card" data-report-id="${report.id}">
            <div class="report-header">
                <div class="report-info">
                    <div class="reporter-info">
                        <img src="${report.reporter.avatar_url}" alt="${report.reporter.name}" class="report-avatar">
                        <div>
                            <h5>${report.reporter.name}</h5>
                            <small>أبلغ في ${formatDate(report.created_at)}</small>
                        </div>
                    </div>
                    <div class="report-status" style="background: ${statusColors[report.status]}20; color: ${statusColors[report.status]}; border: 1px solid ${statusColors[report.status]}40;">
                        ${statusLabels[report.status]}
                    </div>
                </div>
            </div>

            <div class="report-content">
                <div class="report-reason">
                    <strong>السبب:</strong> ${getReasonLabel(report.reason)}
                </div>
                ${report.details ? `<div class="report-details"><strong>التفاصيل:</strong> ${report.details}</div>` : ''}

                ${report.reported_user ? `
                    <div class="reported-user">
                        <strong>المستخدم المُبلغ عنه:</strong>
                        <div class="user-info">
                            <img src="${report.reported_user.avatar_url}" alt="${report.reported_user.name}" style="width: 30px; height: 30px; border-radius: 50%;">
                            <span>${report.reported_user.name}</span>
                        </div>
                    </div>
                ` : ''}

                ${report.reported_post ? `
                    <div class="reported-post">
                        <strong>المنشور المُبلغ عنه:</strong>
                        <div class="post-preview">
                            ${report.reported_post.content.substring(0, 100)}...
                        </div>
                    </div>
                ` : ''}
            </div>

            <div class="report-actions">
                ${report.status === 'pending' ? `
                    <button onclick="reviewReport('${report.id}', 'resolved')" class="admin-btn" style="background: #10b981;">
                        <i class="fas fa-check"></i> حل التقرير
                    </button>
                    <button onclick="reviewReport('${report.id}', 'dismissed')" class="admin-btn" style="background: #ef4444;">
                        <i class="fas fa-times"></i> رفض التقرير
                    </button>
                ` : ''}
                ${report.reported_post ? `
                    <button onclick="viewReportedPost('${report.reported_post_id}')" class="admin-btn view-btn">
                        <i class="fas fa-eye"></i> عرض المنشور
                    </button>
                ` : ''}
                ${report.reported_user ? `
                    <button onclick="viewReportedUser('${report.reported_user_id}')" class="admin-btn edit-btn">
                        <i class="fas fa-user"></i> عرض المستخدم
                    </button>
                ` : ''}
            </div>

            ${report.status !== 'pending' && report.reviewer ? `
                <div class="report-review">
                    <small>تمت المراجعة بواسطة ${report.reviewer.name} في ${formatDate(report.reviewed_at)}</small>
                    ${report.admin_notes ? `<div class="admin-notes">ملاحظات: ${report.admin_notes}</div>` : ''}
                </div>
            ` : ''}
        </div>
    `;
}

// الحصول على تسمية السبب
function getReasonLabel(reason) {
    const reasons = {
        'spam': 'رسائل مزعجة',
        'harassment': 'تحرش أو تنمر',
        'hate': 'خطاب كراهية',
        'violence': 'عنف أو محتوى ضار',
        'false': 'معلومات كاذبة',
        'adult': 'محتوى للبالغين',
        'other': 'أخرى'
    };
    return reasons[reason] || reason;
}

// مراجعة التقرير
async function reviewReport(reportId, status) {
    const notesHTML = `
        <div class="review-report-form">
            <h4>${status === 'resolved' ? 'حل التقرير' : 'رفض التقرير'}</h4>
            <p>هل تريد إضافة ملاحظات إدارية؟</p>
            <textarea id="admin-notes" placeholder="ملاحظات إضافية (اختياري)" style="width: 100%; height: 80px; margin: 10px 0; padding: 8px; border: 1px solid #ddd; border-radius: 4px;"></textarea>
            <div style="margin-top: 15px; text-align: center;">
                <button onclick="confirmReportReview('${reportId}', '${status}')" class="btn-primary">تأكيد</button>
                <button onclick="closeModal()" class="btn-secondary" style="margin-right: 10px;">إلغاء</button>
            </div>
        </div>
    `;

    showModal('مراجعة التقرير', notesHTML);
}

// تأكيد مراجعة التقرير
async function confirmReportReview(reportId, status) {
    const adminNotes = document.getElementById('admin-notes').value.trim();

    try {
        const { error } = await supabase
            .from('reports')
            .update({
                status: status,
                admin_notes: adminNotes || null,
                reviewed_by: currentUser.id,
                reviewed_at: new Date().toISOString()
            })
            .eq('id', reportId);

        if (error) throw error;

        // تسجيل العملية في سجل الإدارة
        await logAdminAction('review_report', 'report', reportId, {
            status: status,
            notes: adminNotes
        });

        closeModal();
        showSuccess(`تم ${status === 'resolved' ? 'حل' : 'رفض'} التقرير بنجاح`);
        loadReportsList(); // إعادة تحميل القائمة

    } catch (error) {
        console.error('خطأ في مراجعة التقرير:', error);
        showError('خطأ في مراجعة التقرير');
    }
}

// عرض المنشور المُبلغ عنه
async function viewReportedPost(postId) {
    try {
        const { data: post, error } = await supabase
            .from('posts')
            .select(`
                *,
                profiles(name, avatar_url, verified)
            `)
            .eq('id', postId)
            .single();

        if (error) throw error;

        const postHTML = `
            <div class="reported-post-view">
                <h4>المنشور المُبلغ عنه</h4>
                <div class="post-header">
                    <img src="${post.profiles.avatar_url}" alt="${post.profiles.name}">
                    <div>
                        <h5>
                            ${post.profiles.name}
                            ${post.profiles.verified ? '<i class="fas fa-check-circle verified-badge"></i>' : ''}
                        </h5>
                        <small>${formatDate(post.created_at)}</small>
                    </div>
                </div>
                <div class="post-content">
                    <p>${post.content}</p>
                    ${post.image_url ? `<img src="${post.image_url}" alt="صورة المنشور" style="width: 100%; max-height: 300px; object-fit: cover; border-radius: 8px; margin-top: 10px;">` : ''}
                </div>
                <div class="admin-actions" style="margin-top: 20px; text-align: center;">
                    <button onclick="deletePostAdmin('${post.id}')" class="danger-btn">حذف المنشور</button>
                    <button onclick="closeModal()" class="btn-secondary" style="margin-right: 10px;">إغلاق</button>
                </div>
            </div>
        `;

        showModal('المنشور المُبلغ عنه', postHTML);
    } catch (error) {
        console.error('خطأ في تحميل المنشور:', error);
        showError('خطأ في تحميل المنشور');
    }
}

// عرض المستخدم المُبلغ عنه
async function viewReportedUser(userId) {
    try {
        const { data: user, error } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', userId)
            .single();

        if (error) throw error;

        const userHTML = `
            <div class="reported-user-view">
                <h4>المستخدم المُبلغ عنه</h4>
                <div class="user-profile-admin">
                    <img src="${user.avatar_url}" alt="${user.name}" style="width: 80px; height: 80px; border-radius: 50%; margin-bottom: 15px;">
                    <h5>${user.name} ${user.verified ? '<i class="fas fa-check-circle verified-badge"></i>' : ''}</h5>
                    <p>${user.email}</p>
                    <p>${user.bio || 'لا توجد نبذة'}</p>
                    <small>انضم في ${formatDate(user.created_at)}</small>
                </div>
                <div class="admin-actions" style="margin-top: 20px; text-align: center;">
                    <button onclick="suspendUser('${user.id}')" class="danger-btn">تعليق الحساب</button>
                    <button onclick="editUserName('${user.id}')" class="admin-btn edit-btn">تعديل الاسم</button>
                    <button onclick="closeModal()" class="btn-secondary" style="margin-right: 10px;">إغلاق</button>
                </div>
            </div>
        `;

        showModal('المستخدم المُبلغ عنه', userHTML);
    } catch (error) {
        console.error('خطأ في تحميل المستخدم:', error);
        showError('خطأ في تحميل المستخدم');
    }
}

// تعليق المستخدم
async function suspendUser(userId) {
    const suspendHTML = `
        <div class="suspend-user-form">
            <h4>تعليق الحساب</h4>
            <p>هل أنت متأكد من تعليق هذا الحساب؟</p>
            <textarea id="suspension-reason" placeholder="سبب التعليق" style="width: 100%; height: 80px; margin: 10px 0; padding: 8px; border: 1px solid #ddd; border-radius: 4px;" required></textarea>
            <div style="margin-top: 15px; text-align: center;">
                <button onclick="confirmSuspendUser('${userId}')" class="danger-btn">تعليق الحساب</button>
                <button onclick="closeModal()" class="btn-secondary" style="margin-right: 10px;">إلغاء</button>
            </div>
        </div>
    `;

    showModal('تعليق الحساب', suspendHTML);
}

// تأكيد تعليق المستخدم
async function confirmSuspendUser(userId) {
    const reason = document.getElementById('suspension-reason').value.trim();

    if (!reason) {
        showError('يرجى إدخال سبب التعليق');
        return;
    }

    try {
        const { error } = await supabase
            .from('profiles')
            .update({
                is_suspended: true,
                suspension_reason: reason
            })
            .eq('id', userId);

        if (error) throw error;

        // تسجيل العملية
        await logAdminAction('suspend_user', 'user', userId, { reason: reason });

        closeModal();
        showSuccess('تم تعليق الحساب بنجاح');
        loadUsersManagement(); // إعادة تحميل القائمة

    } catch (error) {
        console.error('خطأ في تعليق الحساب:', error);
        showError('خطأ في تعليق الحساب');
    }
}

// تحميل سجل الإدارة
async function loadAdminLogs() {
    try {
        const { data: logs, error } = await supabase
            .from('admin_logs')
            .select(`
                *,
                admin:profiles!admin_logs_admin_id_fkey(name, avatar_url)
            `)
            .order('created_at', { ascending: false })
            .limit(50);

        if (error) throw error;

        const logsSection = `
            <div class="admin-section">
                <h3><i class="fas fa-history"></i> سجل إجراءات الإدارة</h3>
                <div id="admin-logs-list" class="admin-logs-list">
                    ${logs.length === 0 ? '<div class="no-results">لا توجد إجراءات مسجلة</div>' :
                        logs.map(log => createAdminLogHTML(log)).join('')}
                </div>
            </div>
        `;

        // إضافة القسم إلى صفحة التقارير
        const reportsTab = document.getElementById('admin-reports-tab');
        reportsTab.innerHTML += logsSection;

    } catch (error) {
        console.error('خطأ في تحميل السجل:', error);
    }
}

// إنشاء HTML لسجل الإدارة
function createAdminLogHTML(log) {
    const actionLabels = {
        'edit_user': 'تعديل مستخدم',
        'verify_user': 'توثيق مستخدم',
        'unverify_user': 'إلغاء توثيق مستخدم',
        'promote_user': 'ترقية مستخدم',
        'demote_user': 'تخفيض رتبة مستخدم',
        'suspend_user': 'تعليق مستخدم',
        'unsuspend_user': 'إلغاء تعليق مستخدم',
        'delete_user': 'حذف مستخدم',
        'delete_post': 'حذف منشور',
        'review_report': 'مراجعة تقرير'
    };

    return `
        <div class="admin-log-item">
            <div class="log-admin">
                <img src="${log.admin.avatar_url}" alt="${log.admin.name}" style="width: 30px; height: 30px; border-radius: 50%;">
                <span>${log.admin.name}</span>
            </div>
            <div class="log-action">
                <strong>${actionLabels[log.action] || log.action}</strong>
                <small>${log.target_type}: ${log.target_id}</small>
                ${log.details ? `<div class="log-details">${JSON.stringify(log.details)}</div>` : ''}
            </div>
            <div class="log-time">
                ${formatDate(log.created_at)}
            </div>
        </div>
    `;
}

// تسجيل إجراء إداري
async function logAdminAction(action, targetType, targetId, details = null) {
    try {
        await supabase
            .from('admin_logs')
            .insert([{
                admin_id: currentUser.id,
                action: action,
                target_type: targetType,
                target_id: targetId.toString(),
                details: details
            }]);
    } catch (error) {
        console.error('خطأ في تسجيل الإجراء:', error);
    }
}

// فلترة التقارير
function filterReports() {
    const filter = document.getElementById('reports-filter').value;
    const reports = document.querySelectorAll('.report-card');

    reports.forEach(report => {
        const status = report.querySelector('.report-status').textContent.trim();
        const statusMap = {
            'قيد المراجعة': 'pending',
            'تمت المراجعة': 'reviewed',
            'تم الحل': 'resolved',
            'تم الرفض': 'dismissed'
        };

        if (filter === 'all' || statusMap[status] === filter) {
            report.style.display = 'block';
        } else {
            report.style.display = 'none';
        }
    });
}

// إحصائيات متقدمة للإدارة
async function loadAdvancedStats() {
    try {
        // إحصائيات اليوم
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const { count: todayUsers } = await supabase
            .from('profiles')
            .select('*', { count: 'exact', head: true })
            .gte('created_at', today.toISOString());

        const { count: todayPosts } = await supabase
            .from('posts')
            .select('*', { count: 'exact', head: true })
            .gte('created_at', today.toISOString());

        const { count: pendingReports } = await supabase
            .from('reports')
            .select('*', { count: 'exact', head: true })
            .eq('status', 'pending');

        const { count: suspendedUsers } = await supabase
            .from('profiles')
            .select('*', { count: 'exact', head: true })
            .eq('is_suspended', true);

        // إضافة إحصائيات اليوم
        const todayStatsHTML = `
            <div class="admin-stats">
                <div class="stat-card">
                    <i class="fas fa-user-plus"></i>
                    <h4>مستخدمون جدد اليوم</h4>
                    <span>${todayUsers || 0}</span>
                </div>
                <div class="stat-card">
                    <i class="fas fa-plus"></i>
                    <h4>منشورات اليوم</h4>
                    <span>${todayPosts || 0}</span>
                </div>
                <div class="stat-card">
                    <i class="fas fa-flag"></i>
                    <h4>تقارير قيد المراجعة</h4>
                    <span>${pendingReports || 0}</span>
                </div>
                <div class="stat-card">
                    <i class="fas fa-user-lock"></i>
                    <h4>حسابات معلقة</h4>
                    <span>${suspendedUsers || 0}</span>
                </div>
            </div>
        `;

        // إضافة الإحصائيات الجديدة
        const existingStats = document.querySelector('.admin-stats');
        if (existingStats) {
            existingStats.insertAdjacentHTML('afterend', todayStatsHTML);
        }

    } catch (error) {
        console.error('خطأ في تحميل الإحصائيات المتقدمة:', error);
    }
}

// ========== إنشاء الجداول المطلوبة في قاعدة البيانات ==========

// دالة لإنشاء الجداول المطلوبة (يجب تشغيلها مرة واحدة)
async function createRequiredTables() {
    try {
        console.log('Creating required tables...');

        // جدول التقارير
        await supabase.rpc('create_reports_table');

        // جدول المنشورات المخفية
        await supabase.rpc('create_hidden_posts_table');

        // جدول المستخدمين المحظورين
        await supabase.rpc('create_blocked_users_table');

        console.log('Tables created successfully');
    } catch (error) {
        console.log('Tables might already exist or error creating them:', error);
    }
}

// تشغيل إنشاء الجداول عند تحميل الصفحة (فقط للتطوير)
// createRequiredTables();

// إضافة عمود الخصوصية إلى جدول المنشورات
async function addPrivacyColumnToPosts() {
    try {
        // سيتم إضافة هذا في قاعدة البيانات:
        // ALTER TABLE posts ADD COLUMN privacy VARCHAR DEFAULT 'public';
        console.log('Privacy column should be added to posts table manually');
    } catch (error) {
        console.log('Privacy column might already exist:', error);
    }
}

// إشعار للمطور لإضافة الجداول المطلوبة
if (typeof window !== 'undefined' && window.location.hostname === 'localhost') {
    console.log(`
        يرجى إضافة الجداول التالية في قاعدة البيانات Supabase:

        1. جدول التقارير:
        CREATE TABLE reports (
            id BIGSERIAL PRIMARY KEY,
            reporter_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
            post_id BIGINT REFERENCES posts(id) ON DELETE CASCADE,
            reason VARCHAR(50) NOT NULL,
            details TEXT,
            status VARCHAR(20) DEFAULT 'pending',
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );

        2. جدول المنشورات المخفية:
        CREATE TABLE hidden_posts (
            id BIGSERIAL PRIMARY KEY,
            user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
            post_id BIGINT REFERENCES posts(id) ON DELETE CASCADE,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            UNIQUE(user_id, post_id)
        );

        3. جدول المستخدمين المحظورين:
        CREATE TABLE blocked_users (
            id BIGSERIAL PRIMARY KEY,
            blocker_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
            blocked_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            UNIQUE(blocker_id, blocked_id)
        );

        4. إضافة عمود الخصوصية:
        ALTER TABLE posts ADD COLUMN privacy VARCHAR(20) DEFAULT 'public';
    `);
}

// إضافة loading state للأزرار
function setButtonLoading(button, loading = true) {
    if (loading) {
        button.disabled = true;
        button.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري المعالجة...';
    } else {
        button.disabled = false;
        button.innerHTML = button.getAttribute('data-original-text') || 'تم';
    }
}

// حفظ النص الأصلي للأزرار
document.querySelectorAll('button').forEach(btn => {
    if (btn.textContent.trim()) {
        btn.setAttribute('data-original-text', btn.textContent.trim());
    }
});

// عرض التعليقات
async function showComments(postId) {
    try {
        const { data: comments, error } = await supabase
            .from('comments')
            .select(`
                *,
                profiles(name, avatar_url)
            `)
            .eq('post_id', postId)
            .order('created_at', { ascending: true });

        if (error) throw error;

        // عرض تعليقين فقط في البداية
        const maxInitialComments = 2;
        const visibleComments = comments.slice(0, maxInitialComments);
        const remainingComments = comments.slice(maxInitialComments);

        const commentsHTML = `
            <div class="comments-section" data-post-id="${postId}">
                <h4>التعليقات (${comments.length})</h4>
                <div class="add-comment" style="display: flex;gap: 15px;margin-bottom: 20px;padding: 15px;background: rgba(15, 23, 42, 0.95);border-radius: 10px;">
                    <img src="${document.getElementById('user-avatar').src}" alt="أنت" style="width: 40px; height: 40px; border-radius: 50%;">
                    <div style="flex: 1;">
                        <textarea id="comment-text" placeholder="اكتب تعليق..." style="width: 100%;border: none;background: #827f7f1a;color: white;border-radius: 8px;padding: 10px;resize: none;outline: none;min-height: 56px;"></textarea>
                        <button onclick="addComment(${postId})" class="comment-btn" style="margin-top: 10px; background: #667eea; color: white; border: none; padding: 8px 20px; border-radius: 20px; cursor: pointer;">تعليق</button>
                    </div>
                </div>
                <div class="comments-list" id="comments-list-${postId}">
                    ${comments.length === 0 ? '<p style="text-align: center; color: #666; padding: 20px;">لا توجد تعليقات حتى الآن</p>' :
                        visibleComments.map(comment => createCommentHTML(comment)).join('')
                    }
                    ${remainingComments.length > 0 ? `
                        <div class="hidden-comments" id="hidden-comments-${postId}" style="display: none;">
                            ${remainingComments.map(comment => createCommentHTML(comment)).join('')}
                        </div>
                        <button onclick="toggleMoreComments(${postId})" id="show-more-comments-${postId}"
                                style="background: transparent; color: #667eea; border: none; padding: 10px; cursor: pointer; font-size: 14px; margin-top: 10px;">
                            <i class="fas fa-chevron-down"></i> عرض ${remainingComments.length} تعليق${remainingComments.length > 1 ? 'ات' : ''} أخرى
                        </button>
                    ` : ''}
                </div>
            </div>
        `;

        showModal('التعليقات', commentsHTML);
    } catch (error) {
        console.error('خطأ في تحميل التعليقات:', error);
        showError('خطأ في تحميل التعليقات');
    }
}

// إنشاء HTML للتعليق الواحد مع ميزة عرض المزيد
function createCommentHTML(comment) {
    const maxLength = 150; // الحد الأقصى لطول النص
    const content = comment.content;
    const isLongContent = content.length > maxLength;

    let contentHTML;
    if (isLongContent) {
        const shortContent = content.substring(0, maxLength) + '...';
        contentHTML = `
            <div class="comment-content">
                <span class="comment-short" id="comment-short-${comment.id}">${shortContent}</span>
                <span class="comment-full" id="comment-full-${comment.id}" style="display: none;">${content}</span>
                <button onclick="toggleCommentContent(${comment.id})" id="toggle-comment-${comment.id}"
                        style="background: none; border: none; color: #667eea; cursor: pointer; font-size: 12px; padding: 2px 0; margin-right: 8px;">
                    عرض المزيد
                </button>
            </div>
        `;
    } else {
        contentHTML = `<div class="comment-content">${content}</div>`;
    }

    return `
        <div class="comment" style="display: flex;gap: 10px;margin-bottom: 15px;padding: 10px;border-radius: 8px;background: rgba(15, 23, 42, 0.95);box-shadow: 0px 0px 0px 1px rgb(255 255 255 / 64%);">
            <img src="${comment.profiles.avatar_url}" alt="${comment.profiles.name}" style="width: 40px; height: 40px; border-radius: 50%;">
            <div style="flex: 1;">
                <h5 style="margin: 0 0 5px 0; color: #fff;">${comment.profiles.name}</h5>
                <div style="margin: 0 0 5px 0; color: #fff;">${contentHTML}</div>
                <span style="font-size: 12px; color: #abb3b5;">${formatDate(comment.created_at)}</span>
            </div>
        </div>
    `;
}

// تبديل عرض المزيد من التعليقات
function toggleMoreComments(postId) {
    const hiddenComments = document.getElementById(`hidden-comments-${postId}`);
    const toggleButton = document.getElementById(`show-more-comments-${postId}`);

    if (hiddenComments.style.display === 'none') {
        // عرض المزيد من التعليقات
        hiddenComments.style.display = 'block';
        hiddenComments.style.animation = 'fadeIn 0.3s ease-out';
        toggleButton.innerHTML = '<i class="fas fa-chevron-up"></i> عرض أقل';
    } else {
        // إخفاء التعليقات الإضافية
        hiddenComments.style.display = 'none';
        const remainingCount = hiddenComments.children.length;
        toggleButton.innerHTML = `<i class="fas fa-chevron-down"></i> عرض ${remainingCount} تعليق${remainingCount > 1 ? 'ات' : ''} أخرى`;
    }
}

// تبديل عرض محتوى التعليق
function toggleCommentContent(commentId) {
    const shortContent = document.getElementById(`comment-short-${commentId}`);
    const fullContent = document.getElementById(`comment-full-${commentId}`);
    const toggleButton = document.getElementById(`toggle-comment-${commentId}`);

    if (fullContent.style.display === 'none') {
        // عرض النص الكامل
        shortContent.style.display = 'none';
        fullContent.style.display = 'inline';
        toggleButton.textContent = 'عرض أقل';
    } else {
        // عرض النص المختصر
        shortContent.style.display = 'inline';
        fullContent.style.display = 'none';
        toggleButton.textContent = 'عرض المزيد';
    }
}

// إضافة تعليق
async function addComment(postId) {
    const commentInput = document.getElementById('comment-text');

    if (!commentInput) {
        showError('خطأ في تحميل مربع التعليق');
        return;
    }

    const commentText = commentInput.value.trim();

    if (!commentText) {
        showError('يرجى كتابة تعليق');
        return;
    }

    // إظهار حالة التحميل
    const commentButton = document.querySelector('.comment-btn');
    const originalText = commentButton.textContent;
    commentButton.disabled = true;
    commentButton.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الإرسال...';

    try {
        const { data: newComment, error } = await supabase
            .from('comments')
            .insert([{
                user_id: currentUser.id,
                post_id: postId,
                content: commentText
            }])
            .select(`
                *,
                profiles(name, avatar_url)
            `)
            .single();

        if (error) throw error;

        // مسح النص
        commentInput.value = '';

        // إضافة التعليق الجديد إلى القائمة
        const commentsList = document.getElementById(`comments-list-${postId}`);
        const newCommentHTML = createCommentHTML(newComment);

        // إضافة التعليق الجديد في نهاية القائمة
        const hiddenComments = document.getElementById(`hidden-comments-${postId}`);
        if (hiddenComments) {
            hiddenComments.insertAdjacentHTML('beforeend', newCommentHTML);
        } else {
            const existingComments = commentsList.querySelector('.hidden-comments');
            if (existingComments) {
                existingComments.insertAdjacentHTML('beforeend', newCommentHTML);
            } else {
                commentsList.insertAdjacentHTML('beforeend', newCommentHTML);
            }
        }

        // تحديث عدد التعليقات في العنوان
        const commentsTitle = document.querySelector('.comments-section h4');
        if (commentsTitle) {
            const currentCount = parseInt(commentsTitle.textContent.match(/\d+/)[0]) + 1;
            commentsTitle.textContent = `التعليقات (${currentCount})`;
        }

        // تحديث زر عرض المزيد إذا كان موجوداً
        const showMoreButton = document.getElementById(`show-more-comments-${postId}`);
        if (showMoreButton && hiddenComments && hiddenComments.style.display === 'none') {
            const hiddenCount = hiddenComments.children.length;
            showMoreButton.innerHTML = `<i class="fas fa-chevron-down"></i> عرض ${hiddenCount} تعليق${hiddenCount > 1 ? 'ات' : ''} أخرى`;
        }

        showSuccess('تم إضافة التعليق بنجاح!');

        // إعادة تحميل الخلاصة لتحديث عدد التعليقات
        if (currentPage === 'feed') {
            setTimeout(() => loadFeed(), 1000);
        } else if (currentPage === 'profile') {
            setTimeout(() => loadProfile(), 1000);
        }

    } catch (error) {
        console.error('خطأ في إضافة التعليق:', error);
        showError('خطأ في إضافة التعليق');
    } finally {
        // إعادة تفعيل الزر
        commentButton.disabled = false;
        commentButton.textContent = originalText;
    }
}

// الحصول على خيارات قائمة المنشور
function getPostMenuOptions(postId, isOwner) {
    if (isOwner) {
        return `
            <button class="post-menu-item" onclick="editPost(${postId})">
                <i class="fas fa-edit"></i> تعديل المنشور
            </button>
            <button class="post-menu-item" onclick="changePostPrivacy(${postId})">
                <i class="fas fa-eye"></i> إعدادات الخصوصية
            </button>
            <button class="post-menu-item danger" onclick="deletePost(${postId})">
                <i class="fas fa-trash"></i> حذف المنشور
            </button>
        `;
    } else {
        return `
            <button class="post-menu-item" onclick="reportPost(${postId})">
                <i class="fas fa-flag"></i> إبلاغ عن المنشور
            </button>
            <button class="post-menu-item" onclick="hidePost(${postId})">
                <i class="fas fa-eye-slash"></i> إخفاء المنشور
            </button>
            <button class="post-menu-item" onclick="copyPostLinkFromMenu(${postId})">
                <i class="fas fa-link"></i> نسخ الرابط
            </button>
            <button class="post-menu-item danger" onclick="blockUser(${postId})">
                <i class="fas fa-ban"></i> حظر المستخدم
            </button>
        `;
    }
}

// تبديل قائمة المنشور
function togglePostMenu(postId, isOwner) {
    const menu = document.getElementById(`post-menu-${postId}`);
    const allMenus = document.querySelectorAll('.post-menu-dropdown');

    // إغلاق جميع القوائم الأخرى
    allMenus.forEach(m => {
        if (m.id !== `post-menu-${postId}`) {
            m.classList.add('hidden');
        }
    });

    // تبديل القائمة الحالية
    menu.classList.toggle('hidden');
}

// إغلاق جميع قوائم المنشورات عند النقر خارجها
document.addEventListener('click', function(e) {
    if (!e.target.closest('.post-menu')) {
        document.querySelectorAll('.post-menu-dropdown').forEach(menu => {
            menu.classList.add('hidden');
        });
    }
});

// تعديل المنشور
async function editPost(postId) {
    try {
        // إغلاق القائمة
        document.getElementById(`post-menu-${postId}`).classList.add('hidden');

        // الحصول على بيانات المنشور
        const { data: post, error } = await supabase
            .from('posts')
            .select('content, image_url')
            .eq('id', postId)
            .eq('user_id', currentUser.id)
            .single();

        if (error) throw error;

        const editHTML = `
            <div class="edit-post-form">
                <h4>تعديل المنشور</h4>
                <textarea id="edit-post-content" placeholder="ما الذي تفكر فيه؟" style="width: 100%; height: 120px; padding: 12px; border: 1px solid #ddd; border-radius: 8px; font-family: inherit; resize: vertical;">${post.content}</textarea>
                ${post.image_url ? `<img src="${post.image_url}" alt="صورة المنشور" style="width: 100%; max-height: 200px; object-fit: cover; border-radius: 8px; margin: 10px 0;">` : ''}
                <div class="edit-post-actions" style="margin-top: 15px; text-align: center;">
                    <button onclick="savePostEdit(${postId})" class="btn-primary">حفظ التغييرات</button>
                    <button onclick="closeModal()" class="btn-secondary" style="margin-right: 10px;">إلغاء</button>
                </div>
            </div>
        `;

        showModal('تعديل المنشور', editHTML);
    } catch (error) {
        console.error('خطأ في تحميل المنشور:', error);
        showError('خطأ في تحميل بيانات المنشور');
    }
}

// حفظ تعديل المنشور
async function savePostEdit(postId) {
    const content = document.getElementById('edit-post-content').value.trim();

    if (!content) {
        showError('يرجى كتابة محتوى للمنشور');
        return;
    }

    try {
        const { error } = await supabase
            .from('posts')
            .update({
                content: content,
                updated_at: new Date().toISOString()
            })
            .eq('id', postId)
            .eq('user_id', currentUser.id);

        if (error) throw error;

        closeModal();
        showSuccess('تم تحديث المنشور بنجاح!');

        // إعادة تحميل الخلاصة
        if (currentPage === 'feed') {
            loadFeed();
        } else if (currentPage === 'profile') {
            loadProfile();
        }
    } catch (error) {
        console.error('خطأ في تحديث المنشور:', error);
        showError('خطأ في تحديث المنشور');
    }
}

// حذف المنشور
async function deletePost(postId) {
    // إغلاق القائمة
    document.getElementById(`post-menu-${postId}`).classList.add('hidden');

    const confirmHTML = `
        <div class="delete-confirm">
            <h4>حذف المنشور</h4>
            <p>هل أنت متأكد من حذف هذا المنشور؟ لا يمكن التراجع عن هذا الإجراء.</p>
            <div style="margin-top: 20px; text-align: center;">
                <button onclick="confirmDeletePost(${postId})" class="danger-btn">حذف المنشور</button>
                <button onclick="closeModal()" class="btn-secondary" style="margin-right: 10px;">إلغاء</button>
            </div>
        </div>
    `;

    showModal('تأكيد الحذف', confirmHTML);
}

// تأكيد حذف المنشور
async function confirmDeletePost(postId) {
    try {
        // حذف التعليقات المرتبطة
        await supabase
            .from('comments')
            .delete()
            .eq('post_id', postId);

        // حذف الإعجابات المرتبطة
        await supabase
            .from('likes')
            .delete()
            .eq('post_id', postId);

        // حذف المنشور
        const { error } = await supabase
            .from('posts')
            .delete()
            .eq('id', postId)
            .eq('user_id', currentUser.id);

        if (error) throw error;

        closeModal();
        showSuccess('تم حذف المنشور بنجاح!');

        // إزالة المنشور من واجهة المستخدم مباشرة
        const postElement = document.querySelector(`[data-post-id="${postId}"]`);
        if (postElement) {
            postElement.style.animation = 'fadeOut 0.3s ease-out';
            setTimeout(() => postElement.remove(), 300);
        }
    } catch (error) {
        console.error('خطأ في حذف المنشور:', error);
        showError('خطأ في حذف المنشور');
    }
}

// تغيير إعدادات خصوصية المنشور
async function changePostPrivacy(postId) {
    // إغلاق القائمة
    document.getElementById(`post-menu-${postId}`).classList.add('hidden');

    try {
        // الحصول على الإعدادات الحالية
        const { data: post, error } = await supabase
            .from('posts')
            .select('privacy')
            .eq('id', postId)
            .eq('user_id', currentUser.id)
            .single();

        if (error) throw error;

        const currentPrivacy = post.privacy || 'public';

        const privacyHTML = `
            <div class="privacy-settings">
                <h4>إعدادات الخصوصية</h4>
                <p>من يمكنه رؤية هذا المنشور؟</p>
                <div class="privacy-options">
                    <label class="privacy-option">
                        <input type="radio" name="privacy" value="public" ${currentPrivacy === 'public' ? 'checked' : ''}>
                        <i class="fas fa-globe"></i>
                        <div>
                            <strong>عام</strong>
                            <p>يمكن لأي شخص رؤية هذا المنشور</p>
                        </div>
                    </label>
                    <label class="privacy-option">
                        <input type="radio" name="privacy" value="friends" ${currentPrivacy === 'friends' ? 'checked' : ''}>
                        <i class="fas fa-users"></i>
                        <div>
                            <strong>الأصدقاء فقط</strong>
                            <p>الأصدقاء فقط يمكنهم رؤية هذا المنشور</p>
                        </div>
                    </label>
                    <label class="privacy-option">
                        <input type="radio" name="privacy" value="private" ${currentPrivacy === 'private' ? 'checked' : ''}>
                        <i class="fas fa-lock"></i>
                        <div>
                            <strong>أنا فقط</strong>
                            <p>أنت فقط يمكنك رؤية هذا المنشور</p>
                        </div>
                    </label>
                </div>
                <div style="margin-top: 20px; text-align: center;">
                    <button onclick="savePrivacySettings(${postId})" class="btn-primary">حفظ الإعدادات</button>
                    <button onclick="closeModal()" class="btn-secondary" style="margin-right: 10px;">إلغاء</button>
                </div>
            </div>
        `;

        showModal('إعدادات الخصوصية', privacyHTML);
    } catch (error) {
        console.error('خطأ في تحميل إعدادات الخصوصية:', error);
        showError('خطأ في تحميل الإعدادات');
    }
}

// حفظ إعدادات الخصوصية
async function savePrivacySettings(postId) {
    const selectedPrivacy = document.querySelector('input[name="privacy"]:checked').value;

    try {
        const { error } = await supabase
            .from('posts')
            .update({ privacy: selectedPrivacy })
            .eq('id', postId)
            .eq('user_id', currentUser.id);

        if (error) throw error;

        closeModal();
        showSuccess('تم تحديث إعدادات الخصوصية بنجاح!');
    } catch (error) {
        console.error('خطأ في تحديث إعدادات الخصوصية:', error);
        showError('خطأ في تحديث الإعدادات');
    }
}

// إبلاغ عن المنشور
async function reportPost(postId) {
    // إغلاق القائمة
    document.getElementById(`post-menu-${postId}`).classList.add('hidden');

    const reportHTML = `
        <div class="report-form">
            <h4>إبلاغ عن المنشور</h4>
            <p>ما السبب في الإبلاغ عن هذا المنشور؟</p>
            <div class="report-reasons">
                <label><input type="radio" name="reason" value="spam"> رسائل مزعجة أو محتوى غير مرغوب فيه</label>
                <label><input type="radio" name="reason" value="harassment"> تحرش أو تنمر</label>
                <label><input type="radio" name="reason" value="hate"> خطاب كراهية أو تمييز</label>
                <label><input type="radio" name="reason" value="violence"> عنف أو محتوى ضار</label>
                <label><input type="radio" name="reason" value="false"> معلومات كاذبة</label>
                <label><input type="radio" name="reason" value="adult"> محتوى للبالغين</label>
                <label><input type="radio" name="reason" value="other"> أخرى</label>
            </div>
            <textarea id="report-details" placeholder="تفاصيل إضافية (اختياري)" style="width: 100%; height: 80px; margin-top: 10px; padding: 8px; border: 1px solid #ddd; border-radius: 4px;"></textarea>
            <div style="margin-top: 15px; text-align: center;">
                <button onclick="submitReport(${postId})" class="danger-btn">إرسال البلاغ</button>
                <button onclick="closeModal()" class="btn-secondary" style="margin-right: 10px;">إلغاء</button>
            </div>
        </div>
    `;

    showModal('إبلاغ عن المنشور', reportHTML);
}

// إرسال البلاغ
async function submitReport(postId) {
    const reason = document.querySelector('input[name="reason"]:checked');
    const details = document.getElementById('report-details').value.trim();

    if (!reason) {
        showError('يرجى اختيار سبب البلاغ');
        return;
    }

    try {
        const { error } = await supabase
            .from('reports')
            .insert([{
                reporter_id: currentUser.id,
                post_id: postId,
                reason: reason.value,
                details: details,
                status: 'pending'
            }]);

        if (error) throw error;

        closeModal();
        showSuccess('تم إرسال البلاغ بنجاح. سيتم مراجعته قريباً.');
    } catch (error) {
        console.error('خطأ في إرسال البلاغ:', error);
        showError('خطأ في إرسال البلاغ');
    }
}

// إخفاء المنشور
async function hidePost(postId) {
    try {
        // إضافة المنشور إلى قائمة المنشورات المخفية
        const { error } = await supabase
            .from('hidden_posts')
            .insert([{
                user_id: currentUser.id,
                post_id: postId
            }]);

        if (error) throw error;

        // إخفاء المنشور من واجهة المستخدم
        const postElement = document.querySelector(`[data-post-id="${postId}"]`);
        if (postElement) {
            postElement.style.animation = 'fadeOut 0.3s ease-out';
            setTimeout(() => postElement.remove(), 300);
        }

        showSuccess('تم إخفاء المنشور');
    } catch (error) {
        console.error('خطأ في إخفاء المنشور:', error);
        showError('خطأ في إخفاء المنشور');
    }
}

// نسخ رابط المنشور من القائمة
function copyPostLinkFromMenu(postId) {
    // إغلاق القائمة
    document.getElementById(`post-menu-${postId}`).classList.add('hidden');

    copyPostLink(postId);
}

// حظر المستخدم
async function blockUser(postId) {
    // إغلاق القائمة
    document.getElementById(`post-menu-${postId}`).classList.add('hidden');

    try {
        // الحصول على معرف صاحب المنشور
        const { data: post, error } = await supabase
            .from('posts')
            .select('user_id, profiles(name)')
            .eq('id', postId)
            .single();

        if (error) throw error;

        const confirmHTML = `
            <div class="block-confirm">
                <h4>حظر المستخدم</h4>
                <p>هل أنت متأكد من حظر <strong>${post.profiles.name}</strong>؟</p>
                <p style="font-size: 14px; color: #666;">لن تتمكن من رؤية منشوراته أو التفاعل معه.</p>
                <div style="margin-top: 20px; text-align: center;">
                    <button onclick="confirmBlockUser(${post.user_id})" class="danger-btn">حظر المستخدم</button>
                    <button onclick="closeModal()" class="btn-secondary" style="margin-right: 10px;">إلغاء</button>
                </div>
            </div>
        `;

        showModal('تأكيد الحظر', confirmHTML);
    } catch (error) {
        console.error('خطأ في تحميل بيانات المستخدم:', error);
        showError('خطأ في تحميل البيانات');
    }
}

// تأكيد حظر المستخدم
async function confirmBlockUser(userId) {
    try {
        const { error } = await supabase
            .from('blocked_users')
            .insert([{
                blocker_id: currentUser.id,
                blocked_id: userId
            }]);

        if (error) throw error;

        closeModal();
        showSuccess('تم حظر المستخدم بنجاح');

        // إخفاء جميع منشورات هذا المستخدم
        document.querySelectorAll('.post').forEach(post => {
            const postUserId = post.getAttribute('data-user-id');
            if (postUserId == userId) {
                post.style.animation = 'fadeOut 0.3s ease-out';
                setTimeout(() => post.remove(), 300);
            }
        });
    } catch (error) {
        console.error('خطأ في حظر المستخدم:', error);
        showError('خطأ في حظر المستخدم');
    }
}

// تحميل الإعدادات المحفوظة عند بدء التطبيق
function loadSavedSettingsOnStart() {
    // الوضع المظلم
    const darkMode = localStorage.getItem('darkMode') === 'true';
    if (darkMode) document.body.classList.add('dark-mode');

    // حجم الخط
    const fontSize = localStorage.getItem('fontSize') || 'medium';
    document.body.className = document.body.className.replace(/font-\w+/g, '') + ` font-${fontSize}`;

    // اللون الرئيسي
    const themeColor = localStorage.getItem('themeColor') || 'blue';
    const root = document.documentElement;
    switch(themeColor) {
        case 'blue':
            root.style.setProperty('--primary-color', '#6366f1');
            root.style.setProperty('--gradient-start', '#6366f1');
            root.style.setProperty('--gradient-end', '#8b5cf6');
            break;
        case 'purple':
            root.style.setProperty('--primary-color', '#8b5cf6');
            root.style.setProperty('--gradient-start', '#8b5cf6');
            root.style.setProperty('--gradient-end', '#a855f7');
            break;
        case 'pink':
            root.style.setProperty('--primary-color', '#ec4899');
            root.style.setProperty('--gradient-start', '#ec4899');
            root.style.setProperty('--gradient-end', '#f97316');
            break;
        case 'green':
            root.style.setProperty('--primary-color', '#10b981');
            root.style.setProperty('--gradient-start', '#10b981');
            root.style.setProperty('--gradient-end', '#059669');
            break;
        case 'orange':
            root.style.setProperty('--primary-color', '#f59e0b');
            root.style.setProperty('--gradient-start', '#f59e0b');
            root.style.setProperty('--gradient-end', '#ea580c');
            break;
    }
}

// ========== وظائف تحديث الصورة الشخصية ==========

// معاينة الصورة الشخصية الجديدة
function previewAvatar(input) {
    if (input.files && input.files[0]) {
        const file = input.files[0];

        // التحقق من نوع الملف
        if (!file.type.startsWith('image/')) {
            showError('يرجى اختيار ملف صورة صحيح');
            return;
        }

        // التحقق من حجم الملف (5MB max)
        if (file.size > 5 * 1024 * 1024) {
            showError('حجم الصورة يجب أن يكون أقل من 5 ميجابايت');
            return;
        }

        const reader = new FileReader();
        reader.onload = function(e) {
            const previewImg = document.getElementById('preview-avatar');
            if (previewImg) {
                previewImg.src = e.target.result;
            }
        };
        reader.readAsDataURL(file);
    }
}

// رفع الصورة الشخصية إلى Supabase Storage
async function uploadAvatar(file) {
    try {
        // إنشاء اسم ملف فريد
        const fileExt = file.name.split('.').pop();
        const fileName = `${currentUser.id}_${Date.now()}.${fileExt}`;

        // رفع الصورة إلى storage
        const { data, error } = await supabase.storage
            .from('avatars')
            .upload(fileName, file, {
                cacheControl: '3600',
                upsert: false
            });

        if (error) throw error;

        // الحصول على الرابط العام للصورة
        const { data: { publicUrl } } = supabase.storage
            .from('avatars')
            .getPublicUrl(fileName);

        return publicUrl;
    } catch (error) {
        console.error('خطأ في رفع الصورة:', error);
        throw error;
    }
}

// حذف الصورة الشخصية القديمة من storage
async function deleteOldAvatar() {
    try {
        // الحصول على الصورة القديمة
        const { data: profile } = await supabase
            .from('profiles')
            .select('avatar_url')
            .eq('id', currentUser.id)
            .single();

        if (profile && profile.avatar_url && !profile.avatar_url.includes('ui-avatars.com')) {
            // استخراج اسم الملف من الرابط
            const urlParts = profile.avatar_url.split('/');
            const fileName = urlParts[urlParts.length - 1];

            // حذف الملف من storage
            await supabase.storage
                .from('avatars')
                .remove([fileName]);
        }
    } catch (error) {
        console.warn('لم يتم حذف الصورة القديمة:', error);
    }
}
