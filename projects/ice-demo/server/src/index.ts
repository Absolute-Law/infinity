import express, { Request, Response } from 'express';
import bodyParser from 'body-parser';
import cors from 'cors';

const app = express();
const port = 3001;

let tasks: { id: number; title: string; completed: boolean; createdAt: string }[] = [];
let taskId = 1;

app.use(cors());
app.use(bodyParser.json());

// API لإضافة مهمة جديدة
app.post('/api/tasks', (req: Request, res: Response) => {
  const { title } = req.body;
  if (!title) return res.status(400).send({ message: 'العنوان مطلوب' });

  const newTask = {
    id: taskId++,
    title,
    completed: false,
    createdAt: new Date().toISOString(),
  };
  tasks.push(newTask);
  res.send(newTask);
});

// API لاستعراض جميع المهام
app.get('/api/tasks', (req: Request, res: Response) => {
  res.send(tasks);
});

// API لتحديث مهمة
app.put('/api/tasks/:id', (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  const task = tasks.find((t) => t.id === id);
  if (!task) return res.status(404).send({ message: 'المهمة غير موجودة' });
  const { completed } = req.body;
  task.completed = completed;
  res.send(task);
});

// API لحذف مهمة
app.delete('/api/tasks/:id', (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  tasks = tasks.filter((task) => task.id !== id);
  res.status(204).send();
});

app.listen(port, () => {
  console.log(`الخادم يعمل على المنفذ ${port}`);
});