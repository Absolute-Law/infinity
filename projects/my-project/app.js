// تهيئة المتغيرات الأساسية
let currentUser = null;
let currentQuestionIndex = 0;
let userQuestions = [];
let userAnswers = [];

// مجموعة الأسئلة الافتراضية
const defaultQuestions = [
    'ما هو الشيء الذي يجعلك تضحك دائمًا؟',
    'إذا كان بإمكانك السفر عبر الزمن، إلى أين ستذهب؟',
    'ما هي هوايتك السرية التي لا يعرفها كثيرون؟',
    'ما هو أصعب شيء تحاول تعلمه حاليًا؟',
    'إذا كان بإمكانك تغيير شيء واحد في العالم، ماذا سيكون؟',
    'ما هي ذكرى الطفولة المفضلة لديك؟',
    'ماذا تفعل عندما تشعر بالتوتر؟',
    'ما هي الجملة التي تجعل يومك أفضل؟',
    'إذا وجدت محفظة مال على الطريق، ما الذي ستفعله؟',
    'ما هو الشيء الذي تتمنى أن تتعلمه هذا العام؟'
];

// تهيئة التطبيق عند تحميل الصفحة
window.onload = function() {
    // التحقق من وجود مستخدم مسجل
    const savedUser = localStorage.getItem('currentUser');
    if (savedUser) {
        currentUser = savedUser;
        showMainScreen();
        document.getElementById('current-user').textContent = currentUser;
        document.getElementById('profile-username').textContent = currentUser;
        loadUserData();
    }
    
    // تحميل الأسئلة الإضافية من التخزين المحلي
    const savedQuestions = localStorage.getItem('userQuestions');
    if (savedQuestions) {
        userQuestions = JSON.parse(savedQuestions);
    }
};

// دخول المستخدم إلى التطبيق
function enterApp() {
    const usernameInput = document.getElementById('username');
    const username = usernameInput.value.trim();

    if (username === '') {
        alert('يرجى إدخال اسمك');
        return;
    }

    if (username.length < 3) {
        alert('يجب أن يكون الاسم مكونًا من 3 أحرف على الأقل');
        return;
    }

    currentUser = username;
    localStorage.setItem('currentUser', currentUser);
    
    // إعداد واجهة المستخدم
    document.getElementById('current-user').textContent = currentUser;
    document.getElementById('profile-username').textContent = currentUser;
    
    showMainScreen();
    loadUserData();
}

// تحميل بيانات المستخدم
function loadUserData() {
    // تحميل الإجابات
    const savedAnswers = localStorage.getItem(`answers_${currentUser}`);
    if (savedAnswers) {
        userAnswers = JSON.parse(savedAnswers);
        updateAnswersDisplay();
        updateProfileStats();
    } else {
        userAnswers = [];
    }
    
    // تحديث عدادات الملف الشخصي
    updateProfileStats();
}

// تحديث عدادات الملف الشخصي
function updateProfileStats() {
    document.getElementById('questions-count').textContent = defaultQuestions.length + userQuestions.length;
    document.getElementById('answers-count').textContent = userAnswers.length;
    
    // تحديث إجابات الملف الشخصي
    const profileAnswersContainer = document.getElementById('profile-answers-container');
    profileAnswersContainer.innerHTML = '';

    if (userAnswers.length === 0) {
        profileAnswersContainer.innerHTML = '<p class="no-answers">لم تقم بإضافة أي إجابات بعد</p>';
        return;
    }

    // إظهار أحدث 5 إجابات
    const recentAnswers = [...userAnswers].reverse().slice(0, 5);
    recentAnswers.forEach(answer => {
        const answerEl = document.createElement('div');
        answerEl.className = 'profile-answer-item';
        answerEl.innerHTML = `
            <div class="answer-preview">
                <p class="answer-question">${answer.question}</p>
                <p class="answer-text">${answer.text}</p>
                <span class="answer-time">${formatTimeAgo(answer.timestamp)}</span>
            </div>
        `;
        profileAnswersContainer.appendChild(answerEl);
    });
}

// إظهار الشاشة الرئيسية
function showMainScreen() {
    // إخفاء جميع الشاشات
    document.querySelectorAll('.screen').forEach(screen => {
        screen.classList.remove('active', 'enter', 'exit');
    });
    
    // إظهار الشاشة الرئيسية
    document.getElementById('main-screen').classList.add('active', 'enter');
    
    // تحديث عناصر التنقل
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
    });
    event.currentTarget.classList.add('active');
    
    // تحميل سؤال عشوائي
    getNewQuestion();
    updateAnswersDisplay();
}

// إظهار شاشة الاكتشاف
function showDiscover() {
    // إخفاء جميع الشاشات
    document.querySelectorAll('.screen').forEach(screen => {
        screen.classList.remove('active', 'enter', 'exit');
    });
    
    // إظهار شاشة الاكتشاف
    document.getElementById('discover-screen').classList.add('active', 'enter');
    
    // تحديث عناصر التنقل
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
    });
    event.currentTarget.classList.add('active');
    
    // توليد مستخدمين وهميين للاكتشاف
    generateFakeUsers();
}

// إظهار الملف الشخصي
function showProfile() {
    // إخفاء جميع الشاشات
    document.querySelectorAll('.screen').forEach(screen => {
        screen.classList.remove('active', 'enter', 'exit');
    });
    
    // إظهار الملف الشخصي
    document.getElementById('profile-screen').classList.add('active', 'enter');
    
    // تحديث عناصر التنقل
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
    });
    event.currentTarget.classList.add('active');
    
    // تحديث إحصائيات الملف
    updateProfileStats();
}

// الخروج من التطبيق
function logout() {
    currentUser = null;
    localStorage.removeItem('currentUser');
    
    // إخفاء جميع الشاشات
    document.querySelectorAll('.screen').forEach(screen => {
        screen.classList.remove('active', 'enter', 'exit');
    });
    
    // إظهار شاشة الترحيب
    document.getElementById('welcome-screen').classList.add('active', 'enter');
}

// العودة إلى الشاشة الرئيسية
function backToMain() {
    // إخفاء الشاشة الحالية (الإجابة أو الاكتشاف)
    document.querySelector('.screen.active').classList.add('exit');
    
    // بعد انتهاء التمرين نظهر الشاشة الرئيسية
    setTimeout(() => {
        showMainScreen();
    }, 300);
}

// إظهار شاشة الإجابة
function answerQuestion() {
    const currentQuestion = document.getElementById('current-question').textContent;
    document.getElementById('answer-question-text').textContent = currentQuestion;
    
    // إخفاء جميع الشاشات
    document.querySelectorAll('.screen').forEach(screen => {
        screen.classList.remove('active', 'enter', 'exit');
    });
    
    // إظهار شاشة الإجابة
    document.getElementById('answer-screen').classList.add('active', 'enter');
}

// إرسال الإجابة
function submitAnswer() {
    const answerInput = document.getElementById('answer-input');
    const answerText = answerInput.value.trim();

    if (answerText === '') {
        alert('يرجى كتابة إجابة');
        return;
    }

    if (answerText.length < 5) {
        alert('يجب أن تكون الإجابة مكونة من 5 أحرف على الأقل');
        return;
    }

    const currentQuestion = document.getElementById('answer-question-text').textContent;
    const timestamp = new Date().toISOString();

    // إنشاء كائن الإجابة
    const answer = {
        question: currentQuestion,
        text: answerText,
        timestamp: timestamp,
        username: currentUser
    };

    // إضافة الإجابة إلى المصفوفة
    userAnswers.push(answer);

    // حفظ في التخزين المحلي
    localStorage.setItem(`answers_${currentUser}`, JSON.stringify(userAnswers));

    // تنظيف حقل الإدخال
    answerInput.value = '';

    // العودة إلى الشاشة الرئيسية وتحديث العرض
    backToMain();
    updateAnswersDisplay();
    updateProfileStats();
}

// تحديث عرض الإجابات
function updateAnswersDisplay() {
    const answersContainer = document.getElementById('answers-container');
    answersContainer.innerHTML = '';

    if (userAnswers.length === 0) {
        answersContainer.innerHTML = '<p class="no-answers">لا توجد إجابات بعد، كن أول من يرد على السؤال!</p>';
        return;
    }

    // إظهار أحدث 5 إجابات
    const recentAnswers = [...userAnswers].reverse().slice(0, 5);
    recentAnswers.forEach(answer => {
        const answerEl = document.createElement('div');
        answerEl.className = 'answer-item';
        answerEl.innerHTML = `
            <div class="answer-user">${answer.username}</div>
            <div class="answer-text">${answer.text}</div>
            <div class="answer-time">${formatTimeAgo(answer.timestamp)}</div>
        `;
        answersContainer.appendChild(answerEl);
    });
}

// التنسيق الزمني "منذ كم"
function formatTimeAgo(timestamp) {
    const pastDate = new Date(timestamp);
    const now = new Date();
    const diffInSeconds = Math.floor((now - pastDate) / 1000);

    if (diffInSeconds < 60) return `قبل ${diffInSeconds} ثانية`;
    if (diffInSeconds < 3600) return `قبل ${Math.floor(diffInSeconds / 60)} دقيقة`;
    if (diffInSeconds < 86400) return `قبل ${Math.floor(diffInSeconds / 3600)} ساعة`;
    return `قبل ${Math.floor(diffInSeconds / 86400)} يوم`;
}

// الحصول على سؤال عشوائي جديد
function getNewQuestion() {
    let allQuestions = [...defaultQuestions, ...userQuestions];
    
    // التأكد من وجود أسئلة
    if (allQuestions.length === 0) {
        document.getElementById('current-question').textContent = 
            'لم تتم إضافة أي أسئلة بعد، أضف سؤالك الخاص!';
        return;
    }

    // اختيار سؤال عشوائي
    let randomIndex;
    do {
        randomIndex = Math.floor(Math.random() * allQuestions.length);
    } while (randomIndex === currentQuestionIndex && allQuestions.length > 1);

    currentQuestionIndex = randomIndex;
    document.getElementById('question-number').textContent = currentQuestionIndex + 1;
    document.getElementById('current-question').textContent = allQuestions[randomIndex];
}

// تخطي السؤال الحالي
function skipQuestion() {
    getNewQuestion();
}

// إظهار نافذة إضافة سؤال
function showAddQuestion() {
    document.getElementById('add-question-modal').style.display = 'flex';
}

// إخفاء نافذة إضافة سؤال
function closeAddQuestion() {
    document.getElementById('add-question-modal').style.display = 'none';
    document.getElementById('new-question-input').value = '';
}

// إضافة سؤال جديد
function addNewQuestion() {
    const questionInput = document.getElementById('new-question-input');
    const newQuestion = questionInput.value.trim();

    if (newQuestion === '') {
        alert('يرجى إدخال سؤال');
        return;
    }

    if (newQuestion.length < 10) {
        alert('يجب أن يكون السؤال مكونًا من 10 أحرف على الأقل');
        return;
    }

    userQuestions.push(newQuestion);
    localStorage.setItem('userQuestions', JSON.stringify(userQuestions));

    closeAddQuestion();
    alert('تمت إضافة سؤالك بنجاح!');
}

// توليد مستخدمين وهميين لشاشة الاكتشاف
function generateFakeUsers() {
    const usersContainer = document.getElementById('users-container');
    usersContainer.innerHTML = '';

    const fakeUsernames = [
        'سارة', 'محمد', 'ليان', 'خالد', 'نورة',
        'فهد', 'أحمد', 'منى', 'عبدالله', 'ريان'
    ];

    fakeUsernames.forEach(username => {
        const userCard = document.createElement('div');
        userCard.className = 'user-card';
        userCard.innerHTML = `
            <div class="user-avatar">${username.charAt(0)}</div>
            <h4>${username}</h4>
            <p class="user-status">متصل الآن</p>
            <button class="btn-connect" onclick="alert('${username} تمت إضافته إلى جهات الاتصال')">إضافة</button>
        `;
        usersContainer.appendChild(userCard);
    });
}