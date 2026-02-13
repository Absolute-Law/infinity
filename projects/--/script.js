let currentScreen = 'loadingScreen';
let playerRole = '';
let playerName = '';
let gameTimer = 180;
let tasksCompleted = 0;
let tasksTotal = 5;

// شاشة التحميل
function showLoadingScreen() {
    document.getElementById('loadingScreen').classList.add('active');
    document.getElementById('loadingProgress').style.width = '0%';
    let loadingInterval = setInterval(() => {
        let progress = document.getElementById('loadingProgress');
        let currentProgress = parseInt(progress.style.width);
        if (currentProgress < 100) {
            progress.style.width = (currentProgress + 10) + '%';
        } else {
            clearInterval(loadingInterval);
            showMainMenuScreen();
        }
    }, 100);
}

// شاشة القائمة الرئيسية
function showMainMenuScreen() {
    currentScreen = 'mainMenuScreen';
    document.getElementById('mainMenuScreen').classList.add('active');
}

// شاشة إعدادات اللعبة
function showGameSetupScreen() {
    currentScreen = 'gameSetupScreen';
    document.getElementById('gameSetupScreen').classList.add('active');
}

// شاشة الانتظار
function showWaitingScreen() {
    currentScreen = 'waitingScreen';
    document.getElementById('waitingScreen').classList.add('active');
}

// شاشة اللعبة الرئيسية
function showGameScreen() {
    currentScreen = 'gameScreen';
    document.getElementById('gameScreen').classList.add('active');
}

// شاشة نهاية اللعبة
function showGameOverScreen() {
    currentScreen = 'gameOverScreen';
    document.getElementById('gameOverScreen').classList.add('active');
}

// شاشة كيفية اللعب
function showHowToPlayScreen() {
    currentScreen = 'howToPlayScreen';
    document.getElementById('howToPlayScreen').classList.add('active');
}

// شاشة الإعدادات
function showSettingsScreen() {
    currentScreen = 'settingsScreen';
    document.getElementById('settingsScreen').classList.add('active');
}

// إخفاء جميع الشاشات
function hideAllScreens() {
    document.querySelectorAll('.screen').forEach(screen => screen.classList.remove('active'));
}

// تحميل اللعبة
showLoadingScreen();

// إنشاء اللعبة
setTimeout(() => {
    showMainMenuScreen();
}, 3000);

// إدارة الشاشات
document.getElementById('startGameBtn').addEventListener('click', () => {
    hideAllScreens();
    showGameSetupScreen();
});

// إنشاء لعبة جديدة
setTimeout(() => {
    document.getElementById('createGameBtn').addEventListener('click', () => {
        hideAllScreens();
        showWaitingScreen();
    });
}, 100);
