// ✅ زر فتح اختيار ملف القصة
document.getElementById('add-story-btn').addEventListener('click', () => {
    document.getElementById('story-upload').click();
});

// ✅ رفع القصة (صورة أو فيديو + نص)
document.getElementById('story-upload').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    try {
        const fileName = `story_${Date.now()}_${file.name}`;
        const fileType = file.type.startsWith("video") ? "video" : "image";
        const caption = document.getElementById("story-caption").value.trim();

        // رفع الملف إلى bucket "stories"
        const { data: uploadData, error: uploadError } = await supabase.storage
            .from('stories')
            .upload(fileName, file, {
                cacheControl: '3600',
                upsert: false
            });

        if (uploadError) throw uploadError;

        // الحصول على الرابط العام
        const { data } = supabase.storage.from('stories').getPublicUrl(fileName);
        const fileUrl = data.publicUrl;

        // إدخال القصة في جدول stories
        await supabase.from('stories').insert([{
            user_id: currentUser.id,
            image_url: fileUrl,
            caption: caption || null,
            type: fileType
        }]);

        showSuccess("✅ تمت إضافة القصة");
        document.getElementById("story-caption").value = "";
        loadStories();
    } catch (error) {
        console.error("خطأ في رفع القصة:", error);
        showError("⚠️ فشل رفع القصة: " + error.message);
    }
});

// ✅ تحميل القصص (آخر 24 ساعة) - مجمعة لكل مستخدم
async function loadStories() {
    const { data: stories, error } = await supabase
        .from('stories')
        .select(`
            id, user_id, image_url, caption, type, created_at,
            profiles(name, avatar_url)
        `)
        .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
        .order('created_at', { ascending: false });

    if (error) {
        console.error("خطأ في تحميل القصص:", error);
        return;
    }

    const container = document.getElementById("stories-container");
    if (!container) return;

    if (!stories || stories.length === 0) {
        container.innerHTML = `<p style="color:#aaa">لا توجد قصص</p>`;
        return;
    }

    // تجميع القصص حسب المستخدم
    const groupedStories = {};
    stories.forEach(story => {
        if (!groupedStories[story.user_id]) {
            groupedStories[story.user_id] = {
                user: story.profiles,
                stories: []
            };
        }
        groupedStories[story.user_id].stories.push(story);
    });

    // عرض كل مستخدم مرة واحدة
    container.innerHTML = Object.values(groupedStories).map(group => `
        <div class="story" onclick='viewUserStories(${JSON.stringify(group.stories)}, "${group.user.name}")'>
            <img src="${group.user.avatar_url}" alt="${group.user.name}">
            <span>${group.user.name}</span>
        </div>
    `).join('');
}

// ✅ عرض كل قصص المستخدم كـ slider مع progress bar + auto next
function viewUserStories(stories, username) {
    let currentIndex = 0;
    let timer;

    function renderStory() {
        const current = stories[currentIndex];
        const isImage = current.type === "image";

        const storyHTML = `
            <div class="story-view">
                <h4>${username}</h4>
                <div class="progress-bar"><div id="progress-fill"></div></div>
                ${isImage ? 
                    `<img src="${current.image_url}" style="max-width:100%; border-radius:15px;">` : 
                    `<video id="story-video" src="${current.image_url}" autoplay style="max-width:100%; border-radius:15px;"></video>`
                }
                ${current.caption ? `<p class="story-caption">${current.caption}</p>` : ""}
            </div>
        `;
        showModal("📖 القصة", storyHTML);

        const fill = document.getElementById("progress-fill");
        clearInterval(timer);

        if (isImage) {
            // ⏳ للصور: عداد ثابت 5 ثواني
            fill.style.width = "0%";
            let width = 0;
            timer = setInterval(() => {
                width += 2;
                fill.style.width = width + "%";
                if (width >= 100) {
                    clearInterval(timer);
                    nextStory();
                }
            }, 100);
        } else {
            // 🎥 للفيديو: يتحرك حسب مدة الفيديو
            const video = document.getElementById("story-video");
            video.addEventListener("loadedmetadata", () => {
                const duration = video.duration; // مدة الفيديو بالثواني
                let start = Date.now();

                timer = setInterval(() => {
                    const elapsed = (Date.now() - start) / 1000;
                    const progress = Math.min((elapsed / duration) * 100, 100);
                    fill.style.width = progress + "%";

                    if (progress >= 100) {
                        clearInterval(timer);
                        nextStory();
                    }
                }, 100);
            });

            // لو الفيديو خلص أسرع من المؤقت
            video.addEventListener("ended", () => {
                clearInterval(timer);
                nextStory();
            });
        }
    }

    function nextStory() {
        if (currentIndex < stories.length - 1) {
            currentIndex++;
            renderStory();
        } else {
            closeModal(); // خلصت كل القصص
        }
    }

    renderStory();
}
