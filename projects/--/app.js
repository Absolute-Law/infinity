// جلب عناصر واجهة المستخدم
const chatMessages = document.getElementById('chat-messages');
const messageInput = document.getElementById('message-input');
const sendButton = document.getElementById('send-button');
const typingIndicator = document.getElementById('typing-indicator');
const quickActions = document.querySelectorAll('.quick-action');
const clearChatButton = document.getElementById('clear-chat');
const toggleThemeButton = document.getElementById('toggle-theme');

let currentTheme = 'dark';
let isChatting = false;
let messages = [];

// وظيفة إرسال الرسالة
function sendMessage(message) {
    if (message.trim() === '') return;
    
    // إضافة الرسالة إلى الشات
    messages.push({ role: 'user', content: message });
    renderChat();
    
    // استجابة الذكاء الاصطناعي
    isChatting = true;
    typingIndicator.style.display = 'flex';
    setTimeout(() => {
        const aiResponse = getAIResponse(message);
        messages.push({ role: 'ai', content: aiResponse });
        typingIndicator.style.display = 'none';
        renderChat();
        isChatting = false;
    }, 1000);
}

// عرض الرسائل
function renderChat() {
    chatMessages.innerHTML = '';
    messages.forEach((msg, index) => {
        const className = msg.role === 'user' ? 'message user' : 'message ai';
        const html = `
            <div class="${className}">
                <div class="message-header">
                    <span class="message-role">${msg.role}</span>
                    <span class="message-time">الآن</span>
                </div>
                <div class="message-content">
                    ${msg.content}
                </div>
            </div>
        `;
        chatMessages.insertAdjacentHTML('beforeend', html);
    });
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// الحصول على استجابة الذكاء الاصطناعي (محاكاة بسيطة)
function getAIResponse(message) {
    // استبدل هذه الوظيفة بوحدة ذكاء اصطناعي حقيقية لاحقًا
    return 'شكرًا على الرسالة! كيف يمكنني مساعدتك؟';
}

// إضافة الحدث للزر ارسال
sendButton.addEventListener('click', () => {
    const message = messageInput.value;
    messageInput.value = '';
    sendButton.disabled = true;
    sendMessage(message);
    setTimeout(() => sendButton.disabled = false, 300);
});

// تفعيل الإجراءات السريعة
quickActions.forEach(button => {
    button.addEventListener('click', () => {
        const message = button.getAttribute('data-message');
        sendMessage(message);
    });
});

// مسح الدردشة
clearChatButton.addEventListener('click', () => {
    messages = [];
    renderChat();
});

// تبديل المظهر
toggleThemeButton.addEventListener('click', () => {
    document.body.classList.toggle('light-theme');
    currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('theme', currentTheme);
});

// حفظ المظهر في لوكال ستوريج
doctype html><html lang="ar" dir="rtl"><head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>نموذج ذكاء اصطناعي</title>
    <link rel="stylesheet" href="styles.css">
</head>
<body>

</body>
</html>