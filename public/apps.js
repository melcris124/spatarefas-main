let filtroAtual = 'todas'; // Variável global para controlar o filtro (Item 3)

function show(panel) {
    document.getElementById('loginPanel').style.display = panel === 'login' ? 'block' : 'none';
    document.getElementById('appPanel').style.display = panel === 'app' ? 'block' : 'none';
}

// 🟢 Função para mudar o filtro e recarregar (Item 3)
async function setFiltro(status) {
    filtroAtual = status;
    await fetchTasks();
}

// Função para mostrar as tarefas
function renderTasks(list) {
    const ul = document.getElementById('taskList');
    ul.innerHTML = '';

    // A lista já vem ordenada do backend (Item 1)
    list.forEach(t => {
        const li = document.createElement('li');

        const title = document.createElement('span');
        title.className = 'task-title';
        title.textContent = t.title;

        const cb = document.createElement('input');
        cb.className = 'checkbox';
        cb.type = 'checkbox';
        cb.checked = !!t.completed;

        cb.addEventListener('change', async () => {
            await fetch(`/tasks/${t.id}`, {
                method: 'PUT',
                headers: { 'Content-type': 'application/json' },
                body: JSON.stringify({ completed: cb.checked })
            });
            await fetchTasks();
        });

        // 🟢 BOTÃO EDITAR (Item 2)
        const edit = document.createElement('button');
        edit.textContent = '✏️'; // Ícone de lápis
        edit.className = 'btn-edit';
        edit.style.width = 'auto';
        edit.style.marginRight = '5px';
        edit.style.padding = '5px';
        edit.addEventListener('click', async () => {
            const novoTitulo = prompt('Edite o nome da tarefa:', t.title);
            if (novoTitulo !== null && novoTitulo.trim() !== "") {
                await fetch(`/tasks/${t.id}`, {
                    method: 'PUT',
                    headers: { 'Content-type': 'application/json' },
                    body: JSON.stringify({ title: novoTitulo.trim() })
                });
                await fetchTasks();
            }
        });

        const del = document.createElement('button');
        del.textContent = 'Excluir';
        del.style.width = 'auto';
        del.style.marginTop = '0';
        del.style.padding = '8px 10px';
        
        // 🟢 CONFIRMAÇÃO ANTES DE EXCLUIR (Item 4)
        del.addEventListener('click', async () => {
            const sim = confirm(`Tem certeza que deseja excluir a tarefa "${t.title}"?`);
            if (sim) {
                await fetch(`/tasks/${t.id}`, { method: 'DELETE' });
                await fetchTasks();
            }
        });

        const actions = document.createElement('span');
        actions.className = 'task-cta';
        
        actions.appendChild(cb);
        actions.appendChild(edit); // Adiciona o editar aqui
        actions.appendChild(del);
        
        li.appendChild(title);
        li.appendChild(actions);
        ul.appendChild(li);
    });
}

// 🟢 FETCH COM FILTRO (Item 3)
async function fetchTasks() {
    let url = '/tasks';
    if (filtroAtual !== 'todas') {
        url += `?status=${filtroAtual}`;
    }

    const res = await fetch(url);

    if (res.status === 401) {
        show('login');
        return;
    }

    const data = await res.json();
    renderTasks(data);
}

async function checkAuthAndInit() {
    const me = await fetch('/me');
    if (me.ok) {
        show('app');
        await fetchTasks();
    } else {
        show('login');
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    const btnLogin = document.getElementById('btnLogin');
    const btnAdd = document.getElementById('btnAdd');
    const btnLogout = document.getElementById('btnLogout');
    const username = document.getElementById('username');
    const password = document.getElementById('password');
    const loginMsg = document.getElementById('loginMsg');
    const newTask = document.getElementById('newTask');

    btnLogin.addEventListener('click', async () => {
        loginMsg.style.display = 'none';
        const res = await fetch('/login', {
            method: 'POST',
            headers: { 'Content-type': 'application/json' },
            body: JSON.stringify({
                username: (username.value || '').trim(),
                password: (password.value || '').trim()
            })
        });

        if (!res.ok) {
            loginMsg.textContent = 'Credenciais Inválidas';
            loginMsg.style.display = 'block';
            return;
        }

        show('app');
        await fetchTasks();
    });

    btnLogout.addEventListener('click', async () => {
        await fetch('/logout', { method: 'POST' });
        show('login');
    });

    btnAdd.addEventListener('click', async () => {
        const title = (newTask.value || '').trim();
        if (!title) return;

        const res = await fetch('/tasks', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title, completed: false })
        });

        if (res.status === 401) {
            show('login');
            return;
        }

        newTask.value = '';
        await fetchTasks();
    });

    await checkAuthAndInit();
});