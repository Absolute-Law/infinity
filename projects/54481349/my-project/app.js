function showWelcome() {
    document.getElementById('welcome-screen').classList.add('active');
    document.getElementById('login-screen').classList.remove('active');
    document.getElementById('register-screen').classList.remove('active');
    document.getElementById('main-screen').classList.remove('active');
}

function showLogin() {
    document.getElementById('login-screen').classList.add('active');
    document.getElementById('welcome-screen').classList.remove('active');
    document.getElementById('register-screen').classList.remove('active');
}

function showRegister() {
    document.getElementById('register-screen').classList.add('active');
    document.getElementById('welcome-screen').classList.remove('active');
    document.getElementById('login-screen').classList.remove('active');
}

function handleLogin(event) {
    event.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    // هنا يجب إضافة التحقق من البيانات وإرسالها للخادم
    alert(`تسجيل الدخول بنجاح\nالبريد: ${email}\nكلمة المرور: ${password}`);
    showMain();
}

function handleRegister(event) {
    event.preventDefault();
    const name = document.getElementById('register-name').value;
    const email = document.getElementById('register-email').value;
    const password = document.getElementById('register-password').value;
    const interests = document.getElementById('register-interests').value;
    // هنا يجب إضافة التحقق من البيانات وإرسالها للخادم
    alert(`تم إنشاء الحساب بنجاح\nالاسم: ${name}\nالبريد: ${email}\nكلمة المرور: ${password}\nاهتماماتك: ${interests}`);
    showMain();
}

function showMain() {
    document.getElementById('main-screen').classList.add('active');
    document.getElementById('welcome-screen').classList.remove('active');
    document.getElementById('login-screen').classList.remove('active');
    document.getElementById('register-screen').classList.remove('active');
}

function showSection(sectionId) {
    const sections = document.querySelectorAll('.content-section');
    sections.forEach(section => section.classList.remove('active'));
    document.getElementById(`${sectionId}-section`).classList.add('active');
}

function showCreateCircle() {
    document.getElementById('create-circle-modal').classList.add('active');
}

function closeCreateCircle() {
    document.getElementById('create-circle-modal').classList.remove('active');
}

function handleCreateCircle(event) {
    event.preventDefault();
    const circleName = document.getElementById('circle-name').value;
    const circleTopic = document.getElementById('circle-topic').value;
    const circleDescription = document.getElementById('circle-description').value;
    const circleType = document.getElementById('circle-type').value;
    // هنا يجب إضافة التحقق من البيانات وإرسالها للخادم
    alert(`تم إنشاء الدائرة بنجاح\nالاسم: ${circleName}\nالموضوع: ${circleTopic}\nالوصف: ${circleDescription}\nالنوع: ${circleType}`);
    closeCreateCircle();
}

function showCircleSettings() {
    alert('إعدادات الدائرة');
}

function startChallenge() {
    alert('بدء تحدي جماعي');
}

function inviteMember() {
    alert('دعوة عضو جديد');
}

function showProfile() {
    alert('عرض الملف الشخصي');
}

function logout() {
    alert('تسجيل الخروج');
    showWelcome();
}

function answerQuestion(answer) {
    alert(`تم اختيار الإجابة: ${answer}`);
}

function clearNotifications() {
    alert('مسح الإشعارات');
}
