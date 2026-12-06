import crypto from 'node:crypto';
import express from 'express';
import {
  buildCsvString,
  buildExcelBuffer,
  loadTodos,
  saveTodos,
  syncExcelFile,
} from './storage.ts';
import type { CreateTodoPayload, TodoItem, UpdateTodoPayload } from '../src/types/todo.ts';

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use((_request, response, next) => {
  response.setHeader('Access-Control-Allow-Origin', '*');
  response.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
  response.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  next();
});
app.use(express.json());

app.get('/api/todos', async (_request, response) => {
  try {
    const result = await loadTodos();
    response.json(result);
  } catch (error) {
    response.status(500).json({ error: (error as Error).message });
  }
});

app.post('/api/todos', async (request, response) => {
  try {
    const payload = request.body as Partial<CreateTodoPayload>;
    const title = typeof payload.title === 'string' ? payload.title.trim() : '';
    if (!title) {
      response.status(400).json({ error: '할 일 내용을 입력해 주세요.' });
      return;
    }

    const dueDate = typeof payload.dueDate === 'string' ? payload.dueDate.trim() : '';
    const dueTime = typeof payload.dueTime === 'string' ? payload.dueTime.trim() : '';
    const notes = typeof payload.notes === 'string' ? payload.notes.trim() : '';

    const { todos } = await loadTodos();
    const newTodo: TodoItem = {
      id: crypto.randomUUID(),
      title,
      dueDate,
      dueTime,
      notes,
      completed: false,
      createdAt: new Date().toISOString(),
      completedAt: null,
    };

    const nextTodos = [newTodo, ...todos];
    const sync = await saveTodos(nextTodos);
    response.status(201).json({ todo: newTodo, todos: nextTodos, sync });
  } catch (error) {
    response.status(500).json({ error: (error as Error).message });
  }
});

app.delete('/api/todos/completed', async (_request, response) => {
  try {
    const { todos } = await loadTodos();
    const nextTodos = todos.filter((todo) => !todo.completed);
    const sync = await saveTodos(nextTodos);
    response.json({ todos: nextTodos, sync });
  } catch (error) {
    response.status(500).json({ error: (error as Error).message });
  }
});

app.patch('/api/todos/:id', async (request, response) => {
  try {
    const { id } = request.params;
    const payload = request.body as UpdateTodoPayload;
    const { todos } = await loadTodos();

    const targetIndex = todos.findIndex((todo) => todo.id === id);
    if (targetIndex === -1) {
      response.status(404).json({ error: '해당 할 일을 찾을 수 없습니다.' });
      return;
    }

    const existingTodo = todos[targetIndex];
    const nextTitle =
      typeof payload.title === 'string' ? payload.title.trim() : existingTodo.title;
    if (!nextTitle) {
      response.status(400).json({ error: '할 일 내용은 비워둘 수 없습니다.' });
      return;
    }

    const nextCompleted =
      typeof payload.completed === 'boolean' ? payload.completed : existingTodo.completed;
    let nextCompletedAt = existingTodo.completedAt;
    if (nextCompleted !== existingTodo.completed) {
      nextCompletedAt = nextCompleted ? new Date().toISOString() : null;
    }

    const updatedTodo: TodoItem = {
      ...existingTodo,
      title: nextTitle,
      dueDate: typeof payload.dueDate === 'string' ? payload.dueDate.trim() : existingTodo.dueDate,
      dueTime: typeof payload.dueTime === 'string' ? payload.dueTime.trim() : existingTodo.dueTime,
      notes: typeof payload.notes === 'string' ? payload.notes.trim() : existingTodo.notes,
      completed: nextCompleted,
      completedAt: nextCompletedAt,
    };

    const nextTodos = [...todos];
    nextTodos[targetIndex] = updatedTodo;
    const sync = await saveTodos(nextTodos);
    response.json({ todo: updatedTodo, todos: nextTodos, sync });
  } catch (error) {
    response.status(500).json({ error: (error as Error).message });
  }
});

app.delete('/api/todos/:id', async (request, response) => {
  try {
    const { id } = request.params;
    const { todos } = await loadTodos();
    const nextTodos = todos.filter((todo) => todo.id !== id);
    if (nextTodos.length === todos.length) {
      response.status(404).json({ error: '해당 할 일을 찾을 수 없습니다.' });
      return;
    }

    const sync = await saveTodos(nextTodos);
    response.json({ todos: nextTodos, sync });
  } catch (error) {
    response.status(500).json({ error: (error as Error).message });
  }
});

app.post('/api/export/sync', async (_request, response) => {
  try {
    const { todos } = await loadTodos();
    const sync = await syncExcelFile(todos);
    response.json({ sync });
  } catch (error) {
    response.status(500).json({ error: (error as Error).message });
  }
});

app.get('/api/export/xlsx', async (_request, response) => {
  try {
    const { todos } = await loadTodos();
    const excelBuffer = await buildExcelBuffer(todos);
    const todayDate = new Date().toISOString().slice(0, 10);
    response.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="todos-${todayDate}.xlsx"`,
    );
    response.send(excelBuffer);
  } catch (error) {
    response.status(500).json({ error: (error as Error).message });
  }
});

app.get('/api/export/csv', async (_request, response) => {
  try {
    const { todos } = await loadTodos();
    const csvContent = buildCsvString(todos);
    const todayDate = new Date().toISOString().slice(0, 10);
    response.setHeader('Content-Type', 'text/csv; charset=utf-8');
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="todos-${todayDate}.csv"`,
    );
    response.send(csvContent);
  } catch (error) {
    response.status(500).json({ error: (error as Error).message });
  }
});

app.listen(PORT, () => {
  console.log(`[Todo API] 로컬 동기화 서버가 http://localhost:${PORT} 에서 실행 중입니다.`);
});
