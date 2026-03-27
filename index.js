const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const session = require('express-session');

const app = express();
const port = process.env.PORT || 3000;

const dataDir = path.join(__dirname, 'data');
const usersFile = path.join(dataDir, 'users.json');
const tasksFile = path.join(dataDir, 'tasks.json');

// 1. Inicialização de arquivos
function ensureDataFiles() {
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir);
    if (!fs.existsSync(usersFile)) {
        fs.writeFileSync(usersFile, JSON.stringify([{ id: 1, username: 'aluno', password: '123' }], null, 2));
    }
    if (!fs.existsSync(tasksFile)) {
        fs.writeFileSync(tasksFile, JSON.stringify([], null, 2));
    }
}

function readJson(file) {
    return JSON.parse(fs.readFileSync(file, 'utf-8'));
}

function writeJson(file, data) {
    fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

ensureDataFiles();

// 2. Middlewares
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
    secret: 'spa-todo-aula-secret',
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true }
}));

// Middleware de Autenticação
function requireAuth(req, res, next) {
    if (req.session?.user?.username) return next();
    return res.status(401).json({ message: 'Não autenticado' });
}

// 3. Rotas de Autenticação
app.post('/login', (req, res) => {
    const { username, password } = req.body || {};
    const users = readJson(usersFile);
    const user = users.find(u => u.username === username && u.password === password);

    if (!user) return res.status(401).json({ success: false, message: 'Credenciais Inválidas' });

    req.session.user = { id: user.id, username: user.username };
    return res.json({ success: true, user: req.session.user });
});

app.post('/logout', (req, res) => {
    req.session.destroy(() => res.json({ success: true }));
});

app.get('/me', (req, res) => {
    if (!req.session?.user) return res.status(401).json({ authenticated: false });
    res.json({ authenticated: true, user: req.session.user });
});

// 4. CRUD de Tarefas (Com Filtro e Segurança)

// LISTAR (Com suporte a Filtro)
app.get('/tasks', requireAuth, (req, res) => {
    const tasks = readJson(tasksFile);
    // Filtra apenas as tarefas do usuário logado
    let userTasks = tasks.filter(t => t.username === req.session.user.username);
    
    // Lógica do Filtro (Item 3 do quadro)
    const { status } = req.query;
    if (status === 'pendentes') {
        userTasks = userTasks.filter(t => !t.completed);
    } else if (status === 'concluidas') {
        userTasks = userTasks.filter(t => t.completed);
    }

    // Ordenação (Item 1 do quadro): Mais novas primeiro
    userTasks.sort((a, b) => b.id - a.id);

    res.json(userTasks);
});

// ADICIONAR
app.post('/tasks', requireAuth, (req, res) => {
    const { title } = req.body || {};
    if (!title) return res.status(400).json({ message: 'Título é obrigatório' });

    const tasks = readJson(tasksFile);
    const nextId = tasks.reduce((max, t) => Math.max(max, t.id), 0) + 1;

    const newTask = { 
        id: nextId, 
        title, 
        completed: false, 
        username: req.session.user.username // Salva quem criou
    };

    tasks.push(newTask);
    writeJson(tasksFile, tasks);
    res.json(newTask);
});

// ATUALIZAR / EDITAR (Item 2 do quadro)
app.put('/tasks/:id', requireAuth, (req, res) => {
    const id = parseInt(req.params.id, 10);
    const { title, completed } = req.body;
    
    let tasks = readJson(tasksFile);
    const index = tasks.findIndex(t => t.id === id && t.username === req.session.user.username);

    if (index !== -1) {
        // Atualiza título se enviado, ou status se enviado
        if (title !== undefined) tasks[index].title = title;
        if (completed !== undefined) tasks[index].completed = completed;

        writeJson(tasksFile, tasks);
        return res.json(tasks[index]);
    }
    res.status(404).json({ message: 'Tarefa não encontrada' });
});

// EXCLUIR (Com confirmação feita no Front-end)
app.delete('/tasks/:id', requireAuth, (req, res) => {
    const id = parseInt(req.params.id, 10);
    let tasks = readJson(tasksFile);

    const index = tasks.findIndex(t => t.id === id && t.username === req.session.user.username);

    if (index === -1) return res.status(404).json({ message: 'Tarefa não encontrada' });

    const [removed] = tasks.splice(index, 1);
    writeJson(tasksFile, tasks);
    res.json(removed);
});

// Redirecionamento para o Front
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(port, () => {
    console.log(`Servidor rodando em http://localhost:${port}`);
});