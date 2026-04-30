(function () {
  'use strict';

  // ── Storage ────────────────────────────────────────────────────────────────

  const STORAGE_KEY = 'todos_v1';

  function loadFromStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveToStorage() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.todos));
  }

  // ── State ──────────────────────────────────────────────────────────────────

  const state = {
    todos: loadFromStorage(),
    filter: 'all',
    editingId: null,
  };

  // ── Utils ──────────────────────────────────────────────────────────────────

  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2);
  }

  // Escapes text safely for insertion as innerHTML attribute values.
  // For text content we use textContent directly, so this is only
  // needed for the edit input's value attribute.
  function escapeAttr(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  // ── Actions ────────────────────────────────────────────────────────────────

  function addTodo(text) {
    text = text.trim();
    if (!text) return false;
    state.todos.push({
      id: generateId(),
      text,
      completed: false,
      createdAt: Date.now(),
    });
    saveToStorage();
    render();
    return true;
  }

  function toggleTodo(id) {
    const todo = state.todos.find(t => t.id === id);
    if (!todo) return;
    todo.completed = !todo.completed;
    if (state.editingId === id) state.editingId = null;
    saveToStorage();
    render();
  }

  function deleteTodo(id) {
    state.todos = state.todos.filter(t => t.id !== id);
    if (state.editingId === id) state.editingId = null;
    saveToStorage();
    render();
  }

  function commitEdit(id, newText) {
    newText = newText.trim();
    state.editingId = null;
    if (!newText) {
      deleteTodo(id);
      return;
    }
    const todo = state.todos.find(t => t.id === id);
    if (todo) {
      todo.text = newText;
      saveToStorage();
    }
    render();
  }

  function cancelEdit() {
    state.editingId = null;
    render();
  }

  function startEditing(id) {
    state.editingId = id;
    render();
  }

  function setFilter(f) {
    state.filter = f;
    render();
  }

  function clearCompleted() {
    state.todos = state.todos.filter(t => !t.completed);
    saveToStorage();
    render();
  }

  // ── Computed ───────────────────────────────────────────────────────────────

  function filteredTodos() {
    switch (state.filter) {
      case 'active':    return state.todos.filter(t => !t.completed);
      case 'completed': return state.todos.filter(t => t.completed);
      default:          return state.todos;
    }
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  function render() {
    const total       = state.todos.length;
    const activeCount = state.todos.filter(t => !t.completed).length;
    const doneCount   = total - activeCount;
    const shown       = filteredTodos();

    // Welcome vs main
    document.getElementById('welcome').classList.toggle('hidden', total > 0);
    document.getElementById('main').classList.toggle('hidden',    total === 0);

    if (total === 0) return;

    // Stats + controls
    document.getElementById('active-count').textContent = `${activeCount} 件残り`;
    document.getElementById('clear-completed').classList.toggle('hidden', doneCount === 0);

    // Filter button active state
    document.querySelectorAll('.filter-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.filter === state.filter);
    });

    // Empty filtered view
    const emptyMsg = document.getElementById('empty-filtered');
    const list     = document.getElementById('todo-list');

    if (shown.length === 0) {
      list.innerHTML = '';
      emptyMsg.classList.remove('hidden');
      return;
    }

    emptyMsg.classList.add('hidden');

    // Build list HTML — text content set via textContent afterward to avoid XSS
    const fragment = document.createDocumentFragment();

    shown.forEach(todo => {
      const li = document.createElement('li');
      li.className = 'todo-item' + (todo.completed ? ' completed' : '');
      li.dataset.id = todo.id;

      // Checkbox
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'todo-checkbox';
      cb.checked = todo.completed;
      cb.setAttribute('aria-label', '完了にする');
      li.appendChild(cb);

      // Text or edit input
      if (state.editingId === todo.id) {
        const inp = document.createElement('input');
        inp.type = 'text';
        inp.className = 'todo-edit-input';
        inp.value = todo.text;
        inp.dataset.id = todo.id;
        inp.autocomplete = 'off';
        li.appendChild(inp);
      } else {
        const span = document.createElement('span');
        span.className = 'todo-text';
        span.title = 'ダブルクリックで編集';
        span.textContent = todo.text;
        li.appendChild(span);
      }

      // Action buttons
      const actions = document.createElement('div');
      actions.className = 'todo-actions';

      if (!todo.completed && state.editingId !== todo.id) {
        const editBtn = document.createElement('button');
        editBtn.className = 'edit-btn';
        editBtn.dataset.id = todo.id;
        editBtn.title = '編集';
        editBtn.textContent = '編集';
        actions.appendChild(editBtn);
      }

      const delBtn = document.createElement('button');
      delBtn.className = 'delete-btn';
      delBtn.dataset.id = todo.id;
      delBtn.title = '削除';
      delBtn.textContent = '✕';
      actions.appendChild(delBtn);

      li.appendChild(actions);
      fragment.appendChild(li);
    });

    list.innerHTML = '';
    list.appendChild(fragment);

    // Focus edit input after render
    if (state.editingId) {
      const inp = list.querySelector(`.todo-edit-input[data-id="${state.editingId}"]`);
      if (inp) { inp.focus(); inp.select(); }
    }
  }

  // ── Events ─────────────────────────────────────────────────────────────────

  function setupEvents() {
    const newInput = document.getElementById('new-todo');
    const addBtn   = document.getElementById('add-btn');

    // Enable / disable add button
    newInput.addEventListener('input', () => {
      addBtn.disabled = !newInput.value.trim();
    });

    // Add on Enter
    newInput.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      if (addTodo(newInput.value)) {
        newInput.value = '';
        addBtn.disabled = true;
      }
    });

    // Add button click
    addBtn.addEventListener('click', () => {
      if (addTodo(newInput.value)) {
        newInput.value = '';
        addBtn.disabled = true;
        newInput.focus();
      }
    });

    // Filter buttons (delegated from document since they are static)
    document.addEventListener('click', e => {
      if (e.target.classList.contains('filter-btn')) {
        setFilter(e.target.dataset.filter);
      }
    });

    // Clear completed
    document.getElementById('clear-completed').addEventListener('click', clearCompleted);

    // ── List events (delegated) ──────────────────────────────────────────────
    const list = document.getElementById('todo-list');

    list.addEventListener('click', e => {
      const item = e.target.closest('.todo-item');
      if (!item) return;

      if (e.target.classList.contains('todo-checkbox')) {
        toggleTodo(item.dataset.id);
        return;
      }

      if (e.target.classList.contains('delete-btn')) {
        deleteTodo(e.target.dataset.id);
        return;
      }

      if (e.target.classList.contains('edit-btn')) {
        startEditing(e.target.dataset.id);
        return;
      }
    });

    // Double-click to edit
    list.addEventListener('dblclick', e => {
      if (!e.target.classList.contains('todo-text')) return;
      const item = e.target.closest('.todo-item');
      if (!item || item.classList.contains('completed')) return;
      startEditing(item.dataset.id);
    });

    // Edit input: Enter / Escape
    list.addEventListener('keydown', e => {
      if (!e.target.classList.contains('todo-edit-input')) return;
      if (e.key === 'Enter') {
        commitEdit(e.target.dataset.id, e.target.value);
      } else if (e.key === 'Escape') {
        cancelEdit();
      }
    });

    // Edit input: blur → commit
    // Guard with editingId check: if Enter already committed, editingId is null
    // and blur on the detached element should be a no-op.
    list.addEventListener('focusout', e => {
      if (!e.target.classList.contains('todo-edit-input')) return;
      const id = e.target.dataset.id;
      if (state.editingId === id) {
        commitEdit(id, e.target.value);
      }
    });
  }

  // ── Init ───────────────────────────────────────────────────────────────────

  setupEvents();
  render();
  document.getElementById('new-todo').focus();

})();
