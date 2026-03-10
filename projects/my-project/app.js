// إحصائيات المشاكل
let totalProblems = 0;
let openProblems = 0;
let fixedProblems = 0;

// تحديث الإحصائيات
function updateStats() {
    document.getElementById('totalProblems').textContent = totalProblems;
    document.getElementById('openProblems').textContent = openProblems;
    document.getElementById('fixedProblems').textContent = fixedProblems;
    document.getElementById('fixRate').textContent = totalProblems === 0 ? '0%' : ((fixedProblems / totalProblems) * 100).toFixed(2) + '%';
}

// إضافة مشكلة جديدة
function addProblem(problem) {
    const problemsList = document.getElementById('problemsList');
    const problemCard = document.createElement('div');
    problemCard.classList.add('problem-card', 'fade-in');
    problemCard.innerHTML = `
        <div class="problem-header">
            <h3 class="problem-title">${problem.title}</h3>
            <span class="problem-status ${problem.status}">${problem.status}</span>
        </div>
        <div class="problem-meta">
            <p>المبلغ: ${problem.reporterName}</p>
            <p>الفئة: ${problem.category}</p>
            <p>الأولوية: ${problem.priority}</p>
        </div>
        <p class="problem-description">${problem.description}</p>
        <div class="problem-actions">
            <button class="btn btn-primary" onclick="editProblem(${totalProblems})">تعديل</button>
            <button class="btn btn-success" onclick="changeStatus(${totalProblems}, 'inProgress')">بدء الإصلاح</button>
            <button class="btn btn-success" onclick="changeStatus(${totalProblems}, 'fixed')">إنهاء الإصلاح</button>
            <button class="btn btn-danger" onclick="deleteProblem(${totalProblems})">حذف</button>
        </div>
    `;
    problemsList.appendChild(problemCard);
    totalProblems++;
    if (problem.status === 'مفتوحة') openProblems++;
    updateStats();
}

// تعديل مشكلة
function editProblem(index) {
    const problem = problemsList.children[index];
    const modalContent = document.getElementById('modalContent');
    modalContent.innerHTML = `
        <h2>تعديل المشكلة</h2>
        <form class="edit-form">
            <label for="editTitle">عنوان المشكلة:</label>
            <input type="text" id="editTitle" value="${problem.querySelector('.problem-title').textContent}">
            <br><br>
            <label for="editDescription">وصف المشكلة:</label>
            <textarea id="editDescription">${problem.querySelector('.problem-description').textContent}</textarea>
            <br><br>
            <button type="submit" class="btn btn-primary">حفظ التغييرات</button>
        </form>
    `;
    showModal();
}

// تغيير حالة المشكلة
function changeStatus(index, status) {
    const problem = problemsList.children[index];
    const statusElement = problem.querySelector('.problem-status');
    switch (status) {
        case 'inProgress':
            statusElement.classList.remove('status-open');
            statusElement.classList.add('status-in-progress');
            statusElement.textContent = 'قيد الإصلاح';
            openProblems--;
            break;
        case 'fixed':
            statusElement.classList.remove('status-in-progress');
            statusElement.classList.add('status-fixed');
            statusElement.textContent = 'تم الإصلاح';
            fixedProblems++;
            openProblems--;
            break;
    }
    updateStats();
}

// حذف مشكلة
function deleteProblem(index) {
    problemsList.children[index].remove();
    totalProblems--;
    updateStats();
}

// إظهار النافذة المنبثقة
function showModal() {
    document.getElementById('problemModal').style.display = 'block';
}

// إخفاء النافذة المنبثقة
function hideModal() {
    document.getElementById('problemModal').style.display = 'none';
}

document.getElementById('problemModal').addEventListener('click', (e) => {
    if (e.target === document.getElementById('problemModal')) {
        hideModal();
    }
});

// نموذج إضافة مشكلة جديدة
const problemForm = document.getElementById('problemForm');
problemForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const problem = {
        title: document.getElementById('problemTitle').value,
        description: document.getElementById('problemDescription').value,
        category: document.getElementById('problemCategory').value,
        priority: document.getElementById('problemPriority').value,
        reporterName: document.getElementById('reporterName').value,
        status: 'مفتوحة'
    };
    addProblem(problem);
    problemForm.reset();
    hideModal();
});