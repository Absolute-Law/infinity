// جافاسكريبت تطبيق نطبيقي الجوال

// إخفاء شاشة التحميل عند تحميل الصفحة
window.addEventListener('load', () => {
    document.querySelector('.splash-screen').style.display = 'none';
});

// تفعيل شاشة التحميل عند إعادة التحميل
window.addEventListener('beforeunload', () => {
    document.querySelector('.splash-screen').style.display = 'flex';
});

// تبديل القائمة الجانبية
const menuBtn = document.getElementById('menu-btn');
const sidebar = document.getElementById('sidebar');
const overlay = document.getElementById('sidebar-overlay');

menuBtn.addEventListener('click', () => {
    sidebar.classList.toggle('show');
    overlay.classList.toggle('show');
});

overlay.addEventListener('click', () => {
    sidebar.classList.remove('show');
    overlay.classList.remove('show');
});

// التنقل بين الصفحات
const navLinks = document.querySelectorAll('.nav-link');
const pages = document.querySelectorAll('.page');

navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
        e.preventDefault();
        const pageId = link.getAttribute('data-page');
        pages.forEach(page => {
            if (page.id === pageId + '-page') {
                page.classList.add('active');
            } else {
                page.classList.remove('active');
            }
        });
        navLinks.forEach(activeLink => activeLink.classList.remove('active'));
        link.classList.add('active');
    });
});

// زر العودة للأعلى
const scrollTopBtn = document.getElementById('scroll-top');

window.addEventListener('scroll', () => {
    if (window.scrollY > 500) {
        scrollTopBtn.style.display = 'block';
    } else {
        scrollTopBtn.style.display = 'none';
    }
});

scrollTopBtn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
});

// تفعيل الوضع الليلي
const darkModeToggle = document.getElementById('dark-mode-toggle');
darkModeToggle.addEventListener('change', () => {
    document.body.classList.toggle('dark-mode');
});

// تغيير حجم الخط
const fontBtns = document.querySelectorAll('.font-btn');

fontBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        fontBtns.forEach(activeBtn => activeBtn.classList.remove('active'));
        btn.classList.add('active');
        const fontSize = btn.getAttribute('data-size');
        document.body.style.fontSize = fontSize === 'small' ? '14px' : fontSize === 'medium' ? '16px' : '20px';
    });
});