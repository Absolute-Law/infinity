let messageInput = document.getElementById('message-input');
let sendBtn = document.getElementById('send-btn');
let chatMessages = document.getElementById('chat-messages');

// إرسال الرسائل
sendBtn.addEventListener('click', () => {
    let message = messageInput.value.trim();
    if (message) {
        // إنشاء رسالة المستخدم
        createMessage(message, true);
        messageInput.value = '';
    }
});

// إنشاء رسالة جديدة
function createMessage(text, isUser) {
    let message = document.createElement('div');
    message.classList.add('message');
    if (isUser) message.classList.add('user-message');
    else message.classList.add('system-message');

    let avatar = document.createElement('div');
    avatar.classList.add('message-avatar');
    if (isUser) {
        avatar.innerHTML = '<i class="fas fa-user"></i>';
    } else {
        avatar.innerHTML = '<i class="fas fa-robot"></i>';
    }
    message.appendChild(avatar);

    let content = document.createElement('div');
    content.classList.add('message-content');

    let header = document.createElement('div');
    header.classList.add('message-header');
    let author = document.createElement('span');
    author.classList.add('message-author');
    if (isUser) {
        author.textContent = 'أنت';
    } else {
        author.textContent = 'الكاء الذكي';
    }
    header.appendChild(author);
    let time = document.createElement('span');
    time.classList.add('message-time');
    time.textContent = 'الآن';
    header.appendChild(time);
    content.appendChild(header);

    let textNode = document.createElement('div');
    textNode.classList.add('message-text');
    if (isUser) {
        textNode.style.background = 'linear-gradient(135deg, var(--primary-color), var(--primary-dark))';
        textNode.style.color = 'var(--text-light)';
    }
    textNode.textContent = text;
    content.appendChild(textNode);
    message.appendChild(content);

    chatMessages.appendChild(message);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// مؤشر الكتابة
messageInput.addEventListener('input', () => {
    let charCount = messageInput.value.length;
    document.getElementById('char-count').textContent = `${charCount}/1000`;
});

// إرسال الرسالة عند الضغط على Enter
messageInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        sendBtn.click();
    }
});