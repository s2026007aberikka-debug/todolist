
// ToDoの追加・編集・完了・削除、繰り返し予定に対応
// 保存先は、このブラウザ内のlocalStorageです。

const STORAGE_KEY = 'class-todo-items-v1';

const PRIORITIES = ['high', 'medium', 'low'];
const REPEAT_TYPES = ['none', 'daily', 'weekly', 'monthly'];

const PRIORITY_LABELS = {
  high: '高',
  medium: '中',
  low: '低'
};

const REPEAT_LABELS = {
  none: '',
  daily: '毎日',
  weekly: '毎週',
  monthly: '毎月'
};

const form = document.getElementById('todo-form');
const input = document.getElementById('todo-input');
const dateInput = document.getElementById('todo-date');
const prioritySelect = document.getElementById('todo-priority');
const repeatSelect = document.getElementById('todo-repeat');
const sortSelect = document.getElementById('todo-sort');
const submitButton = document.getElementById('submit-button');
const cancelEditButton = document.getElementById('cancel-edit-button');
const list = document.getElementById('todo-list');
const emptyMessage = document.getElementById('empty-message');

const calendarToggle = document.getElementById('calendar-toggle');
const calendarPanel = document.getElementById('calendar-panel');
const calendarMonth = document.getElementById('calendar-month');
const calendarGrid = document.getElementById('calendar-grid');
const previousMonthButton = document.getElementById('previous-month');
const nextMonthButton = document.getElementById('next-month');
const selectedDateHeading = document.getElementById('selected-date-heading');
const calendarTodoList = document.getElementById('calendar-todo-list');
const calendarEmptyMessage = document.getElementById('calendar-empty-message');

const today = getLocalDateString(new Date());
dateInput.value = today;

let todos = loadTodos();
let editingTodoId = null;
let calendarYear = new Date().getFullYear();
let calendarMonthIndex = new Date().getMonth();
let selectedCalendarDate = today;

render();

// 予定の追加・編集
form.addEventListener('submit', (event) => {
  event.preventDefault();

  const text = input.value.trim();
  if (!text || !dateInput.value) return;

  if (editingTodoId) {
    const todo = todos.find(item => item.id === editingTodoId);
    if (!todo) {
      resetForm();
      return;
    }

    todo.text = text;
    todo.date = dateInput.value;
    todo.priority = prioritySelect.value;
    todo.repeat = repeatSelect.value;
  } else {
    todos.push({
      id: createId(),
      text,
      date: dateInput.value,
      priority: prioritySelect.value,
      repeat: repeatSelect.value,
      completed: false
    });
  }

  resetForm();
  saveAndRender();
});

// 編集のキャンセル
cancelEditButton.addEventListener('click', resetForm);

// 並び順の変更
sortSelect.addEventListener('change', render);

// カレンダーの表示・非表示
calendarToggle.addEventListener('click', () => {
  const isOpening = calendarPanel.hidden;
  calendarPanel.hidden = !isOpening;
  calendarToggle.textContent = isOpening
    ? 'カレンダーを閉じる'
    : 'カレンダーを表示';
  calendarToggle.setAttribute('aria-expanded', String(isOpening));

  if (isOpening) renderCalendar();
});

previousMonthButton.addEventListener('click', () => {
  changeCalendarMonth(-1);
});

nextMonthButton.addEventListener('click', () => {
  changeCalendarMonth(1);
});

// 保存データの読み込み
function loadTodos() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(stored)) return [];

    // 古いデータの教科情報は読み込まず、日付や重要度を補完する
    return stored.map(todo => ({
      ...todo,
      id: todo.id || createId(),
      date: isValidDateString(todo.date) ? todo.date : today,
      priority: PRIORITIES.includes(todo.priority) ? todo.priority : 'medium',
      repeat: REPEAT_TYPES.includes(todo.repeat) ? todo.repeat : 'none',
      completed: Boolean(todo.completed)
    }));
  } catch {
    return [];
  }
}

// 保存して画面を更新
function saveAndRender() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
  render();
  if (!calendarPanel.hidden) renderCalendar();
}

// 入力欄を追加モードに戻す
function resetForm() {
  editingTodoId = null;
  form.reset();
  dateInput.value = today;
  prioritySelect.value = 'medium';
  repeatSelect.value = 'none';
  submitButton.textContent = '追加';
  cancelEditButton.hidden = true;
}

// 編集モードに切り替える
function startEditing(todoId) {
  const todo = todos.find(item => item.id === todoId);
  if (!todo) return;

  editingTodoId = todo.id;
  input.value = todo.text;
  dateInput.value = todo.date;
  prioritySelect.value = todo.priority;
  repeatSelect.value = todo.repeat;
  submitButton.textContent = '更新';
  cancelEditButton.hidden = false;

  form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  input.focus();
}

// ToDo一覧の表示
function render() {
  list.replaceChildren();

  const sortedTodos = [...todos].sort((a, b) => {
    const dateA = getNextOccurrence(a);
    const dateB = getNextOccurrence(b);

    if (sortSelect.value === 'date') {
      return dateA.localeCompare(dateB) ||
        priorityRank(a.priority) - priorityRank(b.priority);
    }

    return priorityRank(a.priority) - priorityRank(b.priority) ||
      dateA.localeCompare(dateB);
  });

  for (const todo of sortedTodos) {
    const displayDate = getNextOccurrence(todo);
    const isOverdue = !todo.completed && displayDate < today;

    const item = document.createElement('li');
    item.className = 'todo-item';

    if (todo.completed) {
      item.classList.add('completed');
    } else if (isOverdue) {
      item.classList.add('overdue');
    } else {
      item.classList.add(`priority-${todo.priority}`);
    }

    const check = document.createElement('input');
    check.type = 'checkbox';
    check.checked = todo.completed;
    check.setAttribute('aria-label', todo.text + 'を完了にする');
    check.addEventListener('change', () => {
      todo.completed = check.checked;
      saveAndRender();
    });

    const priorityLabel = document.createElement('span');
    priorityLabel.className = `priority-label ${todo.priority}`;
    priorityLabel.textContent = `重要度：${PRIORITY_LABELS[todo.priority]}`;

    const text = document.createElement('span');
    text.className = 'todo-text';
    text.textContent = todo.text;

    const dueLabel = document.createElement('span');
    dueLabel.className = 'due-label';
    dueLabel.textContent = getRemainingDaysText(displayDate, todo.completed);

    item.append(check, priorityLabel, text, dueLabel);

    if (todo.repeat !== 'none') {
      const repeatLabel = document.createElement('span');
      repeatLabel.className = 'repeat-label';
      repeatLabel.textContent = REPEAT_LABELS[todo.repeat];
      item.append(repeatLabel);
    }

    const actions = document.createElement('div');
    actions.className = 'item-actions';

    const editButton = document.createElement('button');
    editButton.type = 'button';
    editButton.className = 'edit-button';
    editButton.textContent = '編集';
    editButton.setAttribute('aria-label', todo.text + 'を編集');
    editButton.addEventListener('click', () => startEditing(todo.id));

    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'delete-button';
    deleteButton.textContent = '削除';
    deleteButton.setAttribute('aria-label', todo.text + 'を削除');
    deleteButton.addEventListener('click', () => {
      todos = todos.filter(item => item.id !== todo.id);
      if (editingTodoId === todo.id) resetForm();
      saveAndRender();
    });

    actions.append(editButton, deleteButton);
    item.append(actions);
    list.append(item);
  }

  emptyMessage.hidden = todos.length > 0;
}

// 次に表示する繰り返し日を取得
function getNextOccurrence(todo) {
  if (todo.repeat === 'none' || todo.completed) return todo.date;
  if (todo.date >= today) return todo.date;

  const start = new Date(`${todo.date}T00:00:00`);
  const current = new Date(`${today}T00:00:00`);

  if (todo.repeat === 'daily') return today;

  if (todo.repeat === 'weekly') {
    const daysSinceStart = differenceInDays(today, todo.date);
    const weeksPassed = Math.ceil(daysSinceStart / 7);
    const next = new Date(start);
    next.setDate(start.getDate() + weeksPassed * 7);
    return getLocalDateString(next);
  }

  if (todo.repeat === 'monthly') {
    let months = (current.getFullYear() - start.getFullYear()) * 12
      + current.getMonth() - start.getMonth();

    let next = makeMonthlyDate(start, months);
    if (next < today) {
      months++;
      next = makeMonthlyDate(start, months);
    }
    return next;
  }

  return todo.date;
}

// 毎月の予定日を作成（開始日の日付を基準にする）
function makeMonthlyDate(startDate, monthsAfterStart) {
  const year = startDate.getFullYear();
  const month = startDate.getMonth() + monthsAfterStart;
  const day = startDate.getDate();
  const lastDay = new Date(year, month + 1, 0).getDate();
  return getLocalDateString(new Date(year, month, Math.min(day, lastDay)));
}

// 指定日に繰り返し予定があるか判定
function occursOnDate(todo, dateString) {
  if (todo.completed || dateString < todo.date) return false;

  if (todo.repeat === 'none') return dateString === todo.date;
  if (todo.repeat === 'daily') return true;

  const start = new Date(`${todo.date}T00:00:00`);
  const target = new Date(`${dateString}T00:00:00`);
  const days = differenceInDays(dateString, todo.date);

  if (todo.repeat === 'weekly') {
    return days % 7 === 0;
  }

  if (todo.repeat === 'monthly') {
    const monthDifference = (target.getFullYear() - start.getFullYear()) * 12
      + target.getMonth() - start.getMonth();
    return monthDifference >= 0 &&
      dateString === makeMonthlyDate(start, monthDifference);
  }

  return false;
}

// 残り日数の表示
function getRemainingDaysText(dateString, completed) {
  if (completed) return '完了';

  const remaining = differenceInDays(dateString, today);
  if (remaining < 0) return `期限超過：${Math.abs(remaining)}日`;
  if (remaining === 0) return '今日が期限';
  return `あと${remaining}日`;
}

// カレンダーの月を変更
function changeCalendarMonth(amount) {
  const date = new Date(calendarYear, calendarMonthIndex + amount, 1);
  calendarYear = date.getFullYear();
  calendarMonthIndex = date.getMonth();
  renderCalendar();
}

// カレンダーを描画
function renderCalendar() {
  calendarGrid.replaceChildren();
  calendarMonth.textContent = `${calendarYear}年${calendarMonthIndex + 1}月`;

  const weekdays = ['日', '月', '火', '水', '木', '金', '土'];
  for (const weekday of weekdays) {
    const heading = document.createElement('div');
    heading.className = 'calendar-weekday';
    heading.textContent = weekday;
    calendarGrid.append(heading);
  }

  const firstDay = new Date(calendarYear, calendarMonthIndex, 1);
  const startDay = firstDay.getDay();
  const daysInMonth = new Date(calendarYear, calendarMonthIndex + 1, 0).getDate();
  const previousMonthDays = new Date(calendarYear, calendarMonthIndex, 0).getDate();

  for (let i = 0; i < 42; i++) {
    let day;
    let cellMonth = calendarMonthIndex;
    let cellYear = calendarYear;
    let isOtherMonth = false;

    if (i < startDay) {
      day = previousMonthDays - startDay + i + 1;
      cellMonth--;
      isOtherMonth = true;
    } else if (i >= startDay + daysInMonth) {
      day = i - (startDay + daysInMonth) + 1;
      cellMonth++;
      isOtherMonth = true;
    } else {
      day = i - startDay + 1;
    }

    if (cellMonth < 0) {
      cellMonth = 11;
      cellYear--;
    } else if (cellMonth > 11) {
      cellMonth = 0;
      cellYear++;
    }

    const dateString = `${cellYear}-${String(cellMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dayTodos = todos.filter(todo => occursOnDate(todo, dateString));

    const dayButton = document.createElement('button');
    dayButton.type = 'button';
    dayButton.className = 'calendar-day';
    dayButton.textContent = String(day);

    if (isOtherMonth) dayButton.classList.add('other-month');
    if (dayTodos.length > 0) dayButton.classList.add('has-todos');
    if (dateString === selectedCalendarDate) dayButton.classList.add('selected');
    if (dateString === today) dayButton.classList.add('today');

    if (dayTodos.length > 0) {
      const count = document.createElement('span');
      count.className = 'day-count';
      count.textContent = `${dayTodos.length}件`;
      dayButton.append(count);
    }

    dayButton.setAttribute('aria-label', `${dateString}、予定${dayTodos.length}件`);
    dayButton.addEventListener('click', () => {
      selectedCalendarDate = dateString;
      renderCalendar();
    });

    calendarGrid.append(dayButton);
  }

  renderCalendarDayTodos();
}

// 選択した日付の予定を表示
function renderCalendarDayTodos() {
  selectedDateHeading.textContent = `${selectedCalendarDate.replaceAll('-', '/')} の予定`;
  calendarTodoList.replaceChildren();

  const dayTodos = todos
    .filter(todo => occursOnDate(todo, selectedCalendarDate))
    .sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority));

  for (const todo of dayTodos) {
    const item = document.createElement('li');
    const repeatText = todo.repeat === 'none' ? '' : `・${REPEAT_LABELS[todo.repeat]}`;
    item.textContent = `${todo.text}［重要度：${PRIORITY_LABELS[todo.priority]}${repeatText}］`;
    calendarTodoList.append(item);
  }

  calendarEmptyMessage.hidden = dayTodos.length > 0;
}

// 日付をYYYY-MM-DD形式にする（UTCによる日付ずれを防ぐ）
function getLocalDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// 日付文字列が有効か確認
function isValidDateString(value) {
  if (typeof value !== 'string' || !/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00`);
  return !Number.isNaN(date.getTime()) && getLocalDateString(date) === value;
}

// 2つの日付の差を日数で返す
function differenceInDays(targetDate, baseDate) {
  const target = new Date(`${targetDate}T00:00:00`);
  const base = new Date(`${baseDate}T00:00:00`);
  return Math.round((target - base) / 86400000);
}

function priorityRank(priority) {
  return PRIORITIES.indexOf(priority);
}

function createId() {
  if (window.crypto && typeof window.crypto.randomUUID === 'function') {
    return window.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
