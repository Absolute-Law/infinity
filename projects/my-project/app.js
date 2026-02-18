let currentScreen = 'loadingScreen';
let username = '';
let displayName = '';
let friends = [];
let chats = [];
let currentChat = null;
let recording = false;
let audioPlayer = null;
let progressFill = null;
let currentTime = 0;
let totalTime = 0;

// شاشة التحميل
function showLoadingScreen() {
    document.getElementById('loadingScreen').classList.add('active');
}

// شاشة التسجيل والدخول
function showAuthScreen() {
    document.getElementById('authScreen').classList.add('active');
    document.getElementById('username').focus();
}

function hideAuthScreen() {
    document.getElementById('authScreen').classList.remove('active');
}

function startApp() {
    username = document.getElementById('username').value.trim();
    displayName = document.getElementById('displayName').value.trim();
    if (username && displayName) {
        hideAuthScreen();
        showMainScreen();
    }
}

// الشاشة الرئيسية
function showMainScreen() {
    document.getElementById('mainScreen').classList.add('active');
    document.getElementById('profileButton').addEventListener('click', showProfileScreen);
    document.getElementById('newChatButton').addEventListener('click', showNewChatModal);
    document.getElementById('settingsButton').addEventListener('click', showSettingsScreen);
    document.getElementById('logoutButton').addEventListener('click', logout);
    loadChats();
}

function showProfileScreen() {
    // عرض شاشة الملف الشخصي
}

function showNewChatModal() {
    document.getElementById('newChatModal').classList.add('active');
    document.getElementById('searchFriend').focus();
}

function showSettingsScreen() {
    document.getElementById('settingsScreen').classList.add('active');
}

function logout() {
    // تسجيل الخروج
}

function loadChats() {
    // تحميل الدردشات
}

document.addEventListener('DOMContentLoaded', function() {
    showLoadingScreen();
    setTimeout(function() {
        showAuthScreen();
    }, 2000);
});
