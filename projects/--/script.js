document.addEventListener('DOMContentLoaded', () => {
    const greetingButton = document.getElementById('greetBtn');
    const userNameInput = document.getElementById('userName');
    const responseElement = document.getElementById('response');
    const moodButtons = document.querySelectorAll('.mood-btn');

    greetingButton.addEventListener('click', () => {
        const userName = userNameInput.value.trim();
        if (userName !== '') {
            const greeting = `مرحباً ${userName}، كيف حالك اليوم؟`;
            showResponse(`السلام عليكم`, `${greeting}`);
        } else {
            alert('الرجاء إدخال اسمك');
        }
    });

    moodButtons.forEach(button => {
        button.addEventListener('click', () => {
            const mood = button.getAttribute('data-mood');
            let moodText = '';
            switch (mood) {
                case 'happy':
                    moodText = '😊 أنت تبدو سعيداً اليوم!';;
                    break;
                case 'sad':
                    moodText = '😢 أنت تبدو حزيناً اليوم.';
                    break;
                case 'excited':
                    moodText = '🤩 أنت متحمس اليوم!';;
                    break;
                case 'tired':
                    moodText = '😴 أنت تشعر بالتعب اليوم.';
                    break;
                default:
                    break;
            }
            showResponse('كيف حالك؟', `${moodText}`);
            button.classList.add('active');
            moodButtons.forEach(otherButton => {
                if (otherButton !== button) {
                    otherButton.classList.remove('active');
                }
            });
        });
    });

    function showResponse(title, message) {
        const responseTitle = document.getElementById('responseTitle');
        const responseText = document.getElementById('responseText');
        responseTitle.textContent = title;
        responseText.textContent = message;
        responseElement.style.display = 'block';
    }
});