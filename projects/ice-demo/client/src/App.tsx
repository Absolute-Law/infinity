import React, { useState, useEffect } from 'react';
import './App.css';

interface Task {
  id: number;
  title: string;
  completed: boolean;
  createdAt: string;
}

function App() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [newTask, setNewTask] = useState('');
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState({ total: 0, completed: 0, pending: 0 });

  // تحميل المهام من الخادم
  useEffect(() => {
    fetchTasks();
  }, []);

  const fetchTasks = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/tasks');
      const data = await response.json();
      setTasks(data);
      updateStats(data);
    } catch (error) {
      console.error('خطأ في تحميل المهام:', error);
    } finally {
      setLoading(false);
    }
  };

  const updateStats = (tasksList: Task[]) => {
    const total = tasksList.length;
    const completed = tasksList.filter(task => task.completed).length;
    const pending = total - completed;
    setStats({ total, completed, pending });
  };

  const addTask = async () => {
    if (!newTask.trim()) return;

    try {
      const response = await fetch('/api/tasks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: newTask,
          completed: false,
        }),
      });

      const createdTask = await response.json();
      const updatedTasks = [...tasks, createdTask];
      setTasks(updatedTasks);
      updateStats(updatedTasks);
      setNewTask('');
    } catch (error) {
      console.error('خطأ في إضافة المهمة:', error);
    }
  };

  const toggleTask = async (id: number) => {
    try {
      const task = tasks.find(t => t.id === id);
      if (!task) return;

      const response = await fetch(`/api/tasks/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ completed: !task.completed }),
      });

      const updatedTask = await response.json();
      const updatedTasks = tasks.map(t => t.id === id ? updatedTask : t);
      setTasks(updatedTasks);
      updateStats(updatedTasks);
    } catch (error) {
      console.error('خطأ في تحديث المهمة:', error);
    }
  };

  const deleteTask = async (id: number) => {
    try {
      await fetch(`/api/tasks/${id}`, {
        method: 'DELETE',
      });

      const updatedTasks = tasks.filter(t => t.id !== id);
      setTasks(updatedTasks);
      updateStats(updatedTasks);
    } catch (error) {
      console.error('خطأ في حذف المهمة:', error);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      addTask();
    }
  };

  return (
    <div className="app">
      <header className="app-header">
        <h1>🎯 قائمة المهام - آيس</h1>
        <p className="subtitle">تطبيق كامل من تصميم آيس</p>
      </header>

      <div className="stats-container">
        <div className="stat-card">
          <span className="stat-number">{stats.total}</span>
          <span className="stat-label">إجمالي المهام</span>
        </div>
        <div className="stat-card">
          <span className="stat-number">{stats.completed}</span>
          <span className="stat-label">مكتملة</span>
        </div>
        <div className="stat-card">
          <span className="stat-number">{stats.pending}</span>
          <span className="stat-label">قيد الانتظار</span>
        </div>
      </div>

      <div className="input-section">
        <input
          type="text"
          value={newTask}
          onChange={(e) => setNewTask(e.target.value)}
          onKeyPress={handleKeyPress}
          placeholder="أضف مهمة جديدة..."
          className="task-input"
        />
        <button onClick={addTask} className="add-button">
          ➕ إضافة
        </button>
      </div>

      {loading ? (
        <div className="loading">جاري التحميل...</div>
      ) : (
        <div className="tasks-container">
          {tasks.length === 0 ? (
            <div className="empty-state">
              <p>لا توجد مهام بعد. أضف أول مهمة لك!</p>
            </div>
          ) : (
            <ul className="tasks-list">
              {tasks.map((task) => (
                <li key={task.id} className={`task-item ${task.completed ? 'completed' : ''}`}>
                  <div className="task-content">
                    <input
                      type="checkbox"
                      checked={task.completed}
                      onChange={() => toggleTask(task.id)}
                      className="task-checkbox"
                    />
                    <span className="task-title">{task.title}</span>
                  </div>
                  <div className="task-actions">
                    <button
                      onClick={() => deleteTask(task.id)}
                      className="delete-button"
                    >
                      🗑️
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <footer className="app-footer">
        <p>تم الإنشاء بواسطة آيس - ICE Engine</p>
      </footer>
    </div>
  );
}

export default App;