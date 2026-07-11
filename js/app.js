// ========================================================
// 📅 クラススケジュール共有デモアプリ - メインスクリプト (GitHub Pages版)
// ========================================================

let events = [];
let personalEvents = [];
let currentDate = new Date();
let currentUser = null;
let currentView = 'calendar';
let localState = JSON.parse(localStorage.getItem('personal_checks') || '{}');
let draggedElementId = null;

// AIプラン生成用のデータ保持
let generatedPersonalPlan = [];

// 時間割ダミーデータ
const timetable = { 
    1: ["歴史", "英コミュ", "物理", "数学", "化学", "地理", "LHR"], 
    2: ["数学", "英コミュ", "体育", "現国", "芸術", "芸術"], 
    3: ["言文", "保健", "歴史", "論表", "数学", "物理", "英コミュ"], 
    4: ["体育", "数学", "数学", "情報", "現国", "化学", "生物"], 
    5: ["現国", "数学", "論表", "生物", "英コミュ", "地理", "体育"] 
};

// Excelインポートのプレビューデータ保持
let parsedExcelEvents = [];

// 日付フォーマットヘルパー (YYYY-MM-DD)
function formatDateLocal(d) { 
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; 
}

// 初期ダミー予定データの動的生成
function getInitialEvents() {
    const today = new Date();
    
    // 日数を加算した日付の文字列を返すヘルパー
    const addDays = (days) => {
        const d = new Date(today);
        d.setDate(today.getDate() + days);
        return formatDateLocal(d);
    };

    return [
        { id: "mock-1", title: "数学IA 課題提出", subject: "数学", category: "提出物", date: addDays(2), description: "教科書p.45の章末問題。ノートと一緒に提出すること。" },
        { id: "mock-2", title: "英単語小テスト", subject: "英コミュ", category: "テスト", date: addDays(4), description: "範囲: Lesson 3 1-50。8割合格。" },
        { id: "mock-3", title: "体育着・シューズ持参", subject: "体育", category: "持ち物", date: addDays(5), description: "次期グラウンド練習のため、忘れずに持参すること。" },
        { id: "mock-4", title: "学年集会 (4限)", subject: "行事", category: "行事", date: addDays(7), description: "体育館にて進路ガイダンス。" },
        { id: "mock-5", title: "現代国語 作文提出", subject: "現国", category: "提出物", date: addDays(10), description: "テーマ: 「私の将来の夢」原稿用紙2枚程度。" },
        { id: "mock-6", title: "化学中間テスト", subject: "化学", category: "テスト", date: addDays(12), description: "範囲: 元素周期表から化学結合まで。" }
    ];
}

// ========================================================
// 🔄 起動処理
// ========================================================
window.addEventListener('DOMContentLoaded', () => {
    // ログイン状態の確認
    const savedUsername = localStorage.getItem('demo_username');
    
    if (savedUsername) {
        // すでにログインしている場合はアプリ起動
        setupApp(savedUsername);
    } else {
        // ログインしていない場合はログインモーダルを表示
        showLoginModal();
    }

    // ログインフォームの送信ハンドラー
    document.getElementById('login-form').onsubmit = (e) => {
        e.preventDefault();
        const username = document.getElementById('login-username').value.trim();
        if (username) {
            localStorage.setItem('demo_username', username);
            document.getElementById('login-modal').style.display = 'none';
            setupApp(username);
        }
    };
});

// アプリのセットアップと起動
function setupApp(username) {
    currentUser = { displayName: username };
    document.getElementById('user-email').innerHTML = `<strong>${currentUser.displayName}様</strong>`;
    
    // スケジュールデータの読み込み
    loadEvents();
    
    // 各種初期化
    initDashboard();
    initNotifications();
    
    // イベントバインディング
    setupEventListeners();
    
    // カレンダービューを初期表示
    switchView('calendar');
}

// ログインモーダルの表示
function showLoginModal() {
    const modal = document.getElementById('login-modal');
    modal.style.display = 'flex';
    
    // キャンセルなどを防ぐため、背景クリックで閉じないようにする
    modal.onclick = (e) => {
        if (e.target === modal) {
            e.stopPropagation();
        }
    };
}

// ========================================================
// 💾 データ操作 (LocalStorage)
// ========================================================

function loadEvents() {
    // クラス全体の予定読み込み
    const savedClassEvents = localStorage.getItem('local_class_events');
    if (savedClassEvents) {
        events = JSON.parse(savedClassEvents);
    } else {
        events = getInitialEvents();
        localStorage.setItem('local_class_events', JSON.stringify(events));
    }

    // 個人の予定読み込み
    const savedPersonalEvents = localStorage.getItem('local_personal_events');
    if (savedPersonalEvents) {
        personalEvents = JSON.parse(savedPersonalEvents);
    } else {
        personalEvents = [];
        localStorage.setItem('local_personal_events', JSON.stringify(personalEvents));
    }

    updateTomorrowStuff();
    renderCalendar();
}

function saveEvents(p) {
    if (Array.isArray(p)) {
        events = [...events, ...p];
    } else {
        const idx = events.findIndex(e => e.id === p.id);
        if (idx !== -1) {
            events[idx] = p;
        } else {
            p.id = "ev-" + Math.random().toString(36).substr(2, 9);
            events.push(p);
        }
    }
    localStorage.setItem('local_class_events', JSON.stringify(events));
    closeAllModals();
    updateTomorrowStuff();
    renderCalendar();
    showToast("💾 予定を保存しました");
}

// ========================================================
// 🔔 プッシュ通知 (デモモック)
// ========================================================
function initNotifications() {
    const btn = document.getElementById('notify-setup');
    
    // 初期状態の復元
    const notifyActive = localStorage.getItem('demo_notifications_active') === 'true';
    if (notifyActive) {
        btn.classList.add('active');
        btn.querySelector('span').textContent = '通知設定済み(Demo)';
    }

    btn.onclick = () => {
        btn.classList.toggle('active');
        const active = btn.classList.contains('active');
        localStorage.setItem('demo_notifications_active', active);
        btn.querySelector('span').textContent = active ? '通知設定済み(Demo)' : '通知をONにする';
        
        if (active) {
            showToast("🔔 デモ通知を有効にしました（ローカル動作）");
            if ('Notification' in window && Notification.permission !== 'granted') {
                Notification.requestPermission();
            }
        } else {
            showToast("🔕 デモ通知をオフにしました");
        }
    };
}

// ========================================================
// 📅 カレンダー・ダッシュボード表示ロジック
// ========================================================

function initDashboard() {
    const now = new Date();
    document.getElementById('dash-date').textContent = `${now.getMonth() + 1}月 ${now.getDate()}日`;
    const ds = ['日', '月', '火', '水', '木', '金', '土'];
    document.getElementById('dash-day').textContent = `${ds[now.getDay()]}曜日`;
    
    const ttDisplay = document.getElementById('timetable-display');
    if (ttDisplay) {
        let targetDate = new Date();
        // 16時以降は明日の時間割を表示する
        if (now.getHours() >= 16) {
            targetDate.setDate(targetDate.getDate() + 1);
        }
        const day = targetDate.getDay();
        if (timetable[day]) {
            ttDisplay.innerHTML = timetable[day].map((sub, i) => `<div class="tt-bubble"><span>${i + 1}限</span>${sub}</div>`).join('');
        } else {
            ttDisplay.innerHTML = `<p class="empty-msg" style="padding: 10px;">時間割はありません</p>`;
        }
    }
}

function updateTomorrowStuff() {
    const now = new Date();
    let target = new Date(now); 
    target.setDate(now.getDate() + 1);
    
    let labelText = "明日";
    // 土日の場合は月曜日の持ち物を表示
    if (target.getDay() === 6) { 
        target.setDate(target.getDate() + 2); 
        labelText = "月曜日"; 
    } else if (target.getDay() === 0) { 
        target.setDate(target.getDate() + 1); 
        labelText = "月曜日"; 
    }
    
    document.getElementById('tomorrow-stuff-label').textContent = `🎒 ${labelText}の持ち物・提出物`;
    
    const tsTarget = formatDateLocal(target);
    const filtered = events.filter(e => e.date === tsTarget && (e.category === '提出物' || e.category === 'テスト' || e.category === '持ち物'));
    
    const list = document.getElementById('tomorrow-stuff-list');
    if (list) {
        if (filtered.length > 0) {
            list.innerHTML = filtered.map(e => `
                <div class="stuff-item">
                    <input type="checkbox" class="stuff-checkbox" onchange="toggleCheck('${e.id}', this.checked)" ${localState[e.id] ? 'checked' : ''}>
                    <span id="label-${e.id}" class="stuff-text ${localState[e.id] ? 'completed' : ''}">【${e.subject}】${e.title}</span>
                </div>
            `).join('');
        } else { 
            list.innerHTML = '<p class="empty-msg">なし</p>'; 
        }
    }
}

window.toggleCheck = function (id, isChecked) {
    localState[id] = isChecked;
    localStorage.setItem('personal_checks', JSON.stringify(localState));
    const lbl = document.getElementById(`label-${id}`);
    if (lbl) lbl.className = isChecked ? 'stuff-text completed' : 'stuff-text';
    renderCalendar();
};

window.togglePersonalTaskDone = function(id, e) {
    e.stopPropagation(); 
    localState[id] = !localState[id];
    localStorage.setItem('personal_checks', JSON.stringify(localState));
    showToast(localState[id] ? "🧩 パズル完了！よくがんばりました！" : "パズルを未完了に戻しました");
    renderCalendar();
};

function renderCalendar() {
    if (currentView === 'list') {
        renderTimeline();
        return;
    }
    const grid = document.getElementById('calendar-grid'); 
    grid.innerHTML = '';
    
    const yr = currentDate.getFullYear(), mo = currentDate.getMonth();
    document.getElementById('current-month').textContent = `${yr}年 ${mo + 1}月`;
    
    // 曜日ヘッダー
    ['日', '月', '火', '水', '木', '金', '土'].forEach(d => { 
        const e = document.createElement('div'); 
        e.className = 'calendar-day-header'; 
        e.textContent = d; 
        grid.appendChild(e); 
    });
    
    const f = new Date(yr, mo, 1).getDay();
    const cnt = new Date(yr, mo + 1, 0).getDate();
    
    // 月初めより前の空白セル
    for (let i = 0; i < f; i++) {
        grid.appendChild(document.createElement('div'));
    }
    
    // 日付セル
    for (let day = 1; day <= cnt; day++) {
        const cur = new Date(yr, mo, day);
        const ds = formatDateLocal(cur);
        const el = document.createElement('div');
        el.className = 'calendar-day';
        el.dataset.date = ds; 

        const dayNum = document.createElement('span');
        dayNum.className = 'day-number';
        dayNum.textContent = day;

        // 土日の色分け
        if (cur.getDay() === 0) {
            dayNum.classList.add('sun-day');
        } else if (cur.getDay() === 6) {
            dayNum.classList.add('sat-day');
        }

        // 今日マーク
        const today = new Date();
        if (cur.getFullYear() === today.getFullYear() &&
            cur.getMonth() === today.getMonth() &&
            cur.getDate() === today.getDate()) {
            el.classList.add('today');
            dayNum.classList.add('today-marker');
        }

        el.appendChild(dayNum);

        // 個人学習プラン表示中のドラッグ＆ドロップイベントバインド
        if (currentView === 'personal') {
            el.addEventListener('dragover', (e) => {
                e.preventDefault();
                el.classList.add('drag-over-cell');
            });
            el.addEventListener('dragleave', () => {
                el.classList.remove('drag-over-cell');
            });
            el.addEventListener('drop', async (e) => {
                e.preventDefault();
                el.classList.remove('drag-over-cell');
                if (!draggedElementId) return;

                const targetTask = personalEvents.find(p => p.id === draggedElementId);
                if (targetTask && targetTask.date !== ds) {
                    targetTask.date = ds;
                    showToast(`予定を移動しました: ${targetTask.title}`);
                    localStorage.setItem('local_personal_events', JSON.stringify(personalEvents));
                    renderCalendar();
                }
                draggedElementId = null;
            });
        }

        // 予定の表示
        let displayEvents = [];
        if (currentView === 'personal') {
            // 個人ビューではクラス予定を半透明にして重ねて表示
            const classEvents = events.map(e => ({ ...e, isClassEventOverlay: true }));
            displayEvents = [...classEvents, ...personalEvents];
        } else {
            displayEvents = events;
        }

        displayEvents.filter(ev => ev.date === ds).forEach(ev => {
            const i = document.createElement('div');
            const cat = ev.category === '行事' ? 'event' : (ev.category === 'テスト' ? 'test' : (ev.category === '提出物' ? 'submit' : (ev.category === '個人' ? 'personal' : 'stuff')));
            i.className = `event-item category-${cat}`;
            
            if (ev.isClassEventOverlay) {
                i.style.opacity = '0.45';
                i.style.border = '1px dashed #94a3b8';
                i.textContent = `[クラス] ${ev.title}`;
                i.onclick = () => showDetail(ev, ds);
            } else if (ev.category === '個人') {
                if (localState[ev.id]) i.classList.add('personal-task-done');
                i.textContent = `🧩 ${ev.title}`;
                
                i.draggable = true;
                i.addEventListener('dragstart', () => { draggedElementId = ev.id; i.style.opacity = '0.5'; });
                i.addEventListener('dragend', () => { i.style.opacity = ''; draggedElementId = null; });
                
                i.onclick = (e) => togglePersonalTaskDone(ev.id, e);
            } else {
                i.textContent = ev.title;
                i.onclick = () => showDetail(ev, ds);
            }
            el.appendChild(i);
        });
        grid.appendChild(el);
    }
}

// タイムラインのレンダリング
function renderTimeline() {
    const list = document.getElementById('timeline-list');
    if (!list) return;
    list.innerHTML = '';
    const yr = currentDate.getFullYear(), mo = currentDate.getMonth();
    
    // 現在の月から未来の直近の予定を表示
    const sortedEvents = events.filter(e => new Date(e.date) >= new Date(yr, mo, 1))
                               .sort((a,b) => new Date(a.date) - new Date(b.date));
    
    if (sortedEvents.length === 0) {
        list.innerHTML = '<div style="padding: 20px; text-align: center; color: var(--text-muted);">予定がありません</div>';
        return;
    }

    let currentMonthGroup = '';
    const days = ['日', '月', '火', '水', '木', '金', '土'];
    
    sortedEvents.forEach(ev => {
        const edate = new Date(ev.date);
        const monthStr = `${edate.getFullYear()}年 ${edate.getMonth()+1}月`;
        if(monthStr !== currentMonthGroup) {
            currentMonthGroup = monthStr;
            const h = document.createElement('div'); 
            h.className = 'timeline-month-header'; 
            h.textContent = monthStr; 
            list.appendChild(h);
        }
        const cat = ev.category === '行事' ? 'event' : (ev.category === 'テスト' ? 'test' : (ev.category === '提出物' ? 'submit' : 'stuff'));
        const el = document.createElement('div'); 
        el.className = `timeline-item category-${cat}`;
        
        const isChecked = localState[ev.id] ? "checked" : "";
        const isCheckLabel = localState[ev.id] ? "completed" : "";
        
        el.innerHTML = `
            <div class="tl-date">
                <div class="tl-day-num ${edate.getDay() === 0 ? 'sun-day' : (edate.getDay()===6?'sat-day':'')}">${edate.getDate()}</div>
                <div class="tl-day-name">${days[edate.getDay()]}</div>
            </div>
            <div class="tl-content">
                <div class="tl-title">
                    <input type="checkbox" class="stuff-checkbox" onchange="toggleCheck('${ev.id}', this.checked); renderTimeline();" ${isChecked}> 
                    <span style="cursor:pointer;" class="${isCheckLabel}" id="tl-title-span-${ev.id}">${ev.title}</span>
                </div>
                <div class="tl-desc">
                    ${ev.description ? ev.description.substring(0,60).replace(/\n/g, ' ') + (ev.description.length > 60 ? '...' : '') : ''} 
                    <span id="detail-btn-${ev.id}" style="color:var(--primary-color); cursor:pointer; font-weight:800; font-size:0.75rem;"> [詳細]</span>
                </div>
            </div>
        `;
        list.appendChild(el);
        
        const titleSpan = document.getElementById(`tl-title-span-${ev.id}`);
        if (titleSpan) {
            titleSpan.onclick = () => showDetail(ev, ev.date);
        }
        const detailBtn = document.getElementById(`detail-btn-${ev.id}`);
        if (detailBtn) {
            detailBtn.onclick = () => showDetail(ev, ev.date);
        }
    });
}

// ビュー切り替え
function switchView(view) {
    currentView = view;
    document.getElementById('view-cal-btn').className = view === 'calendar' ? 'active' : '';
    document.getElementById('view-personal-btn').className = view === 'personal' ? 'active' : '';
    document.getElementById('view-list-btn').className = view === 'list' ? 'active' : '';

    document.getElementById('calendar-grid').style.display = (view === 'calendar' || view === 'personal') ? 'grid' : 'none';
    document.getElementById('timeline-list').style.display = view === 'list' ? 'flex' : 'none';

    document.getElementById('class-action-btns').style.display = (view === 'personal') ? 'none' : 'flex';
    document.getElementById('personal-action-btns').style.display = (view === 'personal') ? 'flex' : 'none';
    document.querySelector('.personal-legend-item').style.display = (view === 'personal') ? 'inline-block' : 'none';
    document.getElementById('personal-guide').style.display = (view === 'personal') ? 'flex' : 'none';

    if (view === 'list') {
        renderTimeline();
    } else {
        renderCalendar();
    }
}

// 予定詳細・編集モーダル表示
function showDetail(ev, ds) {
    // クラス重ね合わせ予定の場合、個人モードなら編集を無効化（もしくは警告）
    const isOverlay = ev.isClassEventOverlay;

    document.getElementById('edit-id').value = ev.id;
    document.getElementById('edit-date').value = ds;
    document.getElementById('edit-creator').value = ev.createdBy || (currentUser ? currentUser.displayName : "不明");
    document.getElementById('edit-title').value = ev.title;
    document.getElementById('edit-subject').value = ev.subject;
    document.getElementById('edit-category').value = ev.category || "その他";
    document.getElementById('edit-description').value = ev.description || "";
    
    document.getElementById('view-info').innerHTML = `📅 ${ds} | 👤 ${ev.createdBy || '不明'}`;
    
    // UIコントロールの無効・有効化 (クラス予定を個人カレンダー側から編集できないようにする)
    const titleInput = document.getElementById('edit-title');
    const subjectInput = document.getElementById('edit-subject');
    const categorySelect = document.getElementById('edit-category');
    const descTextarea = document.getElementById('edit-description');
    const deleteBtn = document.getElementById('delete-event-btn');
    const updateBtn = document.getElementById('update-event-btn');

    if (isOverlay) {
        titleInput.disabled = true;
        subjectInput.disabled = true;
        categorySelect.disabled = true;
        descTextarea.disabled = true;
        deleteBtn.style.display = 'none';
        updateBtn.style.display = 'none';
        document.getElementById('view-info').innerHTML += ` <span style="color:#ff4d4f; font-weight:700;">(※クラス予定は個人カレンダーからは変更できません)</span>`;
    } else {
        titleInput.disabled = false;
        subjectInput.disabled = false;
        categorySelect.disabled = false;
        descTextarea.disabled = false;
        deleteBtn.style.display = 'block';
        updateBtn.style.display = 'block';
    }

    // 削除イベント紐付け
    deleteBtn.onclick = () => {
        if (confirm('この予定を削除しますか？')) {
            if (ev.category === '個人') {
                personalEvents = personalEvents.filter(e => e.id !== ev.id);
                localStorage.setItem('local_personal_events', JSON.stringify(personalEvents));
            } else {
                events = events.filter(e => e.id !== ev.id);
                localStorage.setItem('local_class_events', JSON.stringify(events));
            }
            closeAllModals();
            loadEvents();
            showToast("🗑 予定を削除しました");
        }
    };

    // 保存イベント紐付け
    updateBtn.onclick = () => {
        const updated = {
            id: ev.id,
            title: titleInput.value.trim(),
            subject: subjectInput.value.trim(),
            category: categorySelect.value,
            date: document.getElementById('edit-date').value,
            description: descTextarea.value.trim(),
            createdBy: document.getElementById('edit-creator').value
        };

        if (!updated.title) {
            alert('タイトルを入力してください');
            return;
        }

        if (updated.category === '個人') {
            const idx = personalEvents.findIndex(e => e.id === ev.id);
            if (idx !== -1) {
                personalEvents[idx] = updated;
            } else {
                personalEvents.push(updated);
            }
            localStorage.setItem('local_personal_events', JSON.stringify(personalEvents));
        } else {
            const idx = events.findIndex(e => e.id === ev.id);
            if (idx !== -1) {
                events[idx] = updated;
            } else {
                events.push(updated);
            }
            localStorage.setItem('local_class_events', JSON.stringify(events));
        }

        closeAllModals();
        loadEvents();
        showToast("💾 変更を保存しました");
    };

    document.getElementById('view-modal').style.display = 'flex';
}

// トースト通知
function showToast(text) {
    const toast = document.getElementById('toast-notification');
    toast.textContent = text;
    toast.className = "toast-show";
    setTimeout(() => { toast.className = "toast-hidden"; }, 2500);
}

const closeAllModals = () => document.querySelectorAll('.modal').forEach(m => {
    // ログインモーダルはログインしていない間は閉じない
    if (m.id === 'login-modal' && !localStorage.getItem('demo_username')) return;
    m.style.display = 'none';
});

// ========================================================
// 🤖 AI学習プラン自動生成 (ローカル実装)
// ========================================================

// ローカルAIプラン生成 (一括フォームモード)
function runLocalPlanGenerator(task, dueDate, style) {
    const targetDate = new Date(dueDate);
    const today = new Date();
    today.setHours(0,0,0,0);

    let startPage = 1, endPage = 10;
    
    // タスク名から「p.10-50」などのページ数を抽出
    const pageMatch = task.match(/p\.?.*?(\d+)\s*[-〜~]\s*(\d+)/i);
    if (pageMatch) {
        startPage = parseInt(pageMatch[1]);
        endPage = parseInt(pageMatch[2]);
    } else {
        const singleNum = task.match(/(\d+)/);
        if (singleNum) endPage = parseInt(singleNum[1]);
    }

    const totalPages = Math.max(1, endPage - startPage + 1);
    
    // 開始から期限日までの学習可能日のリストを作成
    let availableDays = [];
    let loopDate = new Date(today);
    // 明日から配置開始
    loopDate.setDate(loopDate.getDate() + 1);
    
    while (loopDate <= targetDate) {
        availableDays.push(new Date(loopDate));
        loopDate.setDate(loopDate.getDate() + 1);
    }

    if (availableDays.length === 0) {
        alert('締切日には明日以降の日付を指定してください。');
        return;
    }

    generatedPersonalPlan = [];
    const basePagesPerDay = Math.ceil(totalPages / availableDays.length);
    let currentPage = startPage;

    // クラスの「テスト」や「提出物」がある負荷の高い日付を取得
    let classLoadDates = events.filter(e => ['テスト', '提出物'].includes(e.category)).map(e => e.date);
    let advice = `【AIおもいやり設計 (Demo)】：\n「${task}」の総学習量 ${totalPages}p を、締切日までの ${availableDays.length}日間 に最適分散して配置します。\n\n`;

    availableDays.forEach((date) => {
        if (currentPage > endPage) return;
        const dateStr = formatDateLocal(date);
        let dailyPages = basePagesPerDay;

        // クラス負荷の高い日は、学習量を半分にする「おもいやり」
        if (classLoadDates.includes(dateStr)) {
            dailyPages = Math.max(1, Math.floor(basePagesPerDay / 2));
            advice += `💡 ${date.getMonth()+1}/${date.getDate()} はクラスの重要な予定（提出物やテスト）があるため、この日の学習予定量を半分に減らしました。\n`;
        }

        let nextRangePage = Math.min(endPage, currentPage + dailyPages - 1);

        generatedPersonalPlan.push({
            id: "ps-" + Math.random().toString(36).substr(2, 9),
            title: `${task.replace(/p\.?.*?(\d+).*$/i, '').trim()} p.${currentPage}-${nextRangePage}`,
            date: dateStr,
            category: "個人",
            subject: "AI学習",
            description: `AI自動生成プラン (Demo) / 進め方: ${style || '標準'}`
        });

        currentPage = nextRangePage + 1;
    });

    document.getElementById('personal-plan-advice').textContent = advice + "\nあなたに最適な日々の学習計画（パズルピース）がカレンダー用に作成されました！";
    renderPlanPreview();
    document.getElementById('personal-plan-result-section').style.display = 'block';
    document.getElementById('personal-plan-save-btn').style.display = 'block';
}

function renderPlanPreview() {
    const preview = document.getElementById('personal-plan-preview');
    preview.innerHTML = generatedPersonalPlan.map(t => `
        <div style="padding:6px 10px; margin:4px 0; background:#fff; border-radius:8px; border-left:3px solid #8b5cf6; font-size:0.85rem; font-weight:700; box-shadow: 0 1px 2px rgba(0,0,0,0.05);">
            <strong>${t.date.substring(5)}</strong> ➔ ${t.title}
        </div>
    `).join('');
}

// AIチャットによるローカル擬似応答
async function sendChatMessageToAI(message) {
    // 1. ユーザー発言をチャットに追加
    appendChatMessage('user', message);
    
    // 2. AIローディングを追加
    const loadingMsgId = "loading-" + Date.now();
    const loadingMsg = document.createElement('div');
    loadingMsg.className = 'chat-msg ai-msg';
    loadingMsg.id = loadingMsgId;
    loadingMsg.innerHTML = `
        <div class="msg-avatar">AI</div>
        <div class="msg-bubble">⏳ AIアドバイザーが計画を構築しています...</div>
    `;
    const chatMessages = document.getElementById('personal-chat-messages');
    chatMessages.appendChild(loadingMsg);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    // 疑似的な思考ディレイ
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // ローディングの削除
    const loadingEl = document.getElementById(loadingMsgId);
    if (loadingEl) loadingEl.remove();

    // メッセージから日付をパース
    const dueDate = extractDueDate(message);
    
    // 簡易的にタスク名とページ数を想定
    let taskName = "自己学習課題";
    if (message.includes("ワーク")) taskName = "ワーク学習";
    else if (message.includes("チャート")) taskName = "青チャート";
    else if (message.includes("教科書")) taskName = "教科書";
    else if (message.includes("英語")) taskName = "英語学習";
    
    // ページ抽出
    const pageMatch = message.match(/p\.?.*?(\d+)\s*[-〜~]\s*(\d+)/i);
    let pageRangeStr = "p.1-10";
    if (pageMatch) {
        pageRangeStr = `p.${pageMatch[1]}-${pageMatch[2]}`;
        taskName += ` ${pageRangeStr}`;
    }

    // バックグラウンドでプラン生成を実行 (generatedPersonalPlanを更新)
    runLocalPlanGenerator(taskName, dueDate, "チャット対話によるAI最適化");

    // チャット内でのAI返答テキストの作成
    const adviceText = `
ご提示いただいた「${taskName}」ですね！
提出期限の ${dueDate} に間に合うように、今日からの期間で均等に学習を配置します。

カレンダーをスキャンしたところ、期間中に提出物や小テストが数件予定されています。これらがある忙しい日は、学習量を自動的に半分に落とし、他の比較的余裕がある日に配分を調整しました！

「カレンダーに反映」ボタンを押すと、作成されたパズルピースがカレンダーへ自動的に差し込まれます。
    `.trim();

    const btnId = "btn-chat-apply-" + Math.random().toString(36).substr(2, 9);
    const aiBubbleContent = `
        <div>${adviceText.replace(/\n/g, '<br>')}</div>
        <div style="margin-top: 12px; border-top: 1px dashed #e2e8f0; padding-top: 10px;">
            <p style="font-size:0.8rem; color:#6b21a8; font-weight:700; margin-bottom:6px;">📅 生成された計画（タスク数: ${generatedPersonalPlan.length}件）</p>
            <button type="button" id="${btnId}" class="chat-preset-btn" style="background:#8b5cf6; color:#fff; border:none; text-align:center; padding: 6px 12px;">カレンダーに反映（プレビュー）</button>
        </div>
    `;

    appendChatMessage('ai', aiBubbleContent);

    // チャット内反映ボタンのバインド
    const applyBtn = document.getElementById(btnId);
    if (applyBtn) {
        applyBtn.onclick = () => {
            renderPlanPreview();
            document.getElementById('personal-plan-result-section').style.display = 'block';
            document.getElementById('personal-plan-save-btn').style.display = 'block';
            showToast("✨ カレンダー反映用のプレビューをロードしました！");
        };
    }
}

// ユーザー発言から締切日を推測
function extractDueDate(text) {
    const today = new Date();
    const year = today.getFullYear();
    
    // YYYY-MM-DD
    const isoMatch = text.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (isoMatch) {
        return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
    }
    
    // MM-DD or MM/DD
    const shortMatch = text.match(/(\d{1,2})[-/](\d{1,2})/);
    if (shortMatch) {
        return `${year}-${shortMatch[1].padStart(2, '0')}-${shortMatch[2].padStart(2, '0')}`;
    }

    // M月D日
    const jpMatch = text.match(/(\d{1,2})\s*月\s*(\d{1,2})\s*日/);
    if (jpMatch) {
        return `${year}-${jpMatch[1].padStart(2, '0')}-${jpMatch[2].padStart(2, '0')}`;
    }

    // デフォルトは今日から7日後
    const defaultDue = new Date();
    defaultDue.setDate(defaultDue.getDate() + 7);
    return formatDateLocal(defaultDue);
}

function appendChatMessage(sender, text) {
    const chatMessages = document.getElementById('personal-chat-messages');
    if (!chatMessages) return;
    const msg = document.createElement('div');
    msg.className = `chat-msg ${sender}-msg`;
    msg.innerHTML = `
        <div class="msg-avatar">${sender === 'ai' ? 'AI' : '私'}</div>
        <div class="msg-bubble">${text}</div>
    `;
    chatMessages.appendChild(msg);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function resetChatLog() {
    const chatMessages = document.getElementById('personal-chat-messages');
    if (!chatMessages) return;
    chatMessages.innerHTML = `
        <div class="chat-msg ai-msg">
            <div class="msg-avatar">AI</div>
            <div class="msg-bubble">
                こんにちは！勉強したい「参考書」や「テスト範囲（例: p.100-142）」、そして「締切日」を教えてください！
                <div style="margin-top: 10px;">
                    <button type="button" id="chat-demo-preset-btn" class="chat-preset-btn">🚀 デモデータを自動入力して対話を開始</button>
                </div>
            </div>
        </div>
    `;
    const demoBtn = document.getElementById('chat-demo-preset-btn');
    if (demoBtn) {
        demoBtn.onclick = handleDemoPresetClick;
    }
}

function handleDemoPresetClick() {
    const demoBtn = document.getElementById('chat-demo-preset-btn');
    if (demoBtn) {
        demoBtn.disabled = true;
        demoBtn.style.opacity = '0.6';
    }
    
    // 今日の10日後を想定日付とする
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + 10);
    const dateStr = `${targetDate.getMonth() + 1}月${targetDate.getDate()}日`;
    
    sendChatMessageToAI(`${dateStr}までに数I青チャートのp100-142を終わらせたいです。1日1時間くらい確保できます。`);
}

// ========================================================
// 📁 Excel / CSV 簡易ローカルパーサー
// ========================================================

function handleExcelUpload(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(evt) {
        const data = evt.target.result;
        let workbook;
        try {
            const arr = new Uint8Array(data);
            workbook = XLSX.read(arr, {type: 'array'});
        } catch(err) {
            alert("ファイルの読み込みに失敗しました。対応形式: .xlsx, .xls, .csv");
            return;
        }

        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        
        // 2次元配列として取得
        const rawJson = XLSX.utils.sheet_to_json(worksheet, {header: 1});
        
        // ローカルでの簡易パース実行
        parsedExcelEvents = parseExcelDataLocally(rawJson);
        
        // プレビュー表示の更新
        renderExcelParsePreview();
    };
    reader.readAsArrayBuffer(file);
}

function parseExcelDataLocally(sheetData) {
    const parsed = [];
    const today = new Date();
    const currentYear = today.getFullYear();

    // セルから日付を推測するヘルパー
    function tryParseDate(val) {
        if (val === undefined || val === null || val === '') return null;
        
        // Excel日付シリアル値
        if (typeof val === 'number' && val > 40000 && val < 60000) {
            const utcDays  = Math.floor(val - 25569);
            const utcValue = utcDays * 86400;
            const dateObj = new Date(utcValue * 1000);
            return formatDateLocal(dateObj);
        }

        const str = String(val).trim();

        // YYYY-MM-DD
        const m1 = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
        if (m1) return `${m1[1]}-${m1[2].padStart(2, '0')}-${m1[3].padStart(2, '0')}`;

        // MM-DD or MM/DD
        const m2 = str.match(/^(\d{1,2})[-/](\d{1,2})/);
        if (m2) return `${currentYear}-${m2[1].padStart(2, '0')}-${m2[2].padStart(2, '0')}`;

        // YYYY年M月D日
        const m3 = str.match(/(\d{4})年(\d{1,2})月(\d{1,2})日/);
        if (m3) return `${m3[1]}-${m3[2].padStart(2, '0')}-${m3[3].padStart(2, '0')}`;
        
        // M月D日
        const m4 = str.match(/(\d{1,2})月(\d{1,2})日/);
        if (m4) return `${currentYear}-${m4[1].padStart(2, '0')}-${m4[2].padStart(2, '0')}`;

        return null;
    }

    // 行走査
    for (let r = 0; r < sheetData.length; r++) {
        const row = sheetData[r];
        if (!row || row.length === 0) continue;

        let foundDate = null;
        let eventText = '';

        for (let c = 0; c < row.length; c++) {
            const cellVal = row[c];
            if (cellVal === undefined || cellVal === null || cellVal === '') continue;

            const dateStr = tryParseDate(cellVal);
            if (dateStr) {
                foundDate = dateStr;
            } else if (foundDate && !eventText) {
                // 日付セルの右側にある文字列をイベントテキストとみなす
                eventText = String(cellVal).trim();
            }
        }

        // 有効な日付と予定テキストが揃った場合
        if (foundDate && eventText && eventText.length > 1) {
            // カテゴリの自動推測
            let category = '提出物';
            if (eventText.includes('テスト') || eventText.includes('試験') || eventText.includes('小テスト') || eventText.includes('考査') || eventText.includes('模試')) {
                category = 'テスト';
            } else if (eventText.includes('持') || eventText.includes('用意') || eventText.includes('準備') || eventText.includes('持参') || eventText.includes('体育着')) {
                category = '持ち物';
            } else if (eventText.includes('行事') || eventText.includes('大会') || eventText.includes('HR') || eventText.includes('集会') || eventText.includes('式') || eventText.includes('遠足')) {
                category = '行事';
            }

            // 教科の自動推測
            let subject = 'その他';
            const subjects = ['数学', '英語', '英コミュ', '論表', '国語', '現国', '言文', '物理', '化学', '生物', '理科', '歴史', '地理', '社会', '情報', '体育', '音楽', '美術', '芸術'];
            for (const sub of subjects) {
                if (eventText.includes(sub)) {
                    subject = sub;
                    break;
                }
            }

            parsed = parsed.filter(item => !(item.date === foundDate && item.title === eventText)); // 重複回避
            parsed.push({
                id: "xl-" + Math.random().toString(36).substr(2, 9),
                title: eventText,
                subject: subject,
                category: category,
                date: foundDate,
                description: "Excel一括登録 (ローカル解析)",
                createdBy: currentUser ? currentUser.displayName : "インポート"
            });
        }
    }

    return parsed;
}

function renderExcelParsePreview() {
    const container = document.getElementById('excel-parse-preview-container');
    const preview = document.getElementById('excel-parse-preview');
    const submitBtn = document.getElementById('ai-submit');
    const logArea = document.getElementById('ai-input');

    if (parsedExcelEvents.length === 0) {
        preview.innerHTML = '<p style="color:#ff4d4f; padding:10px;">有効な予定が検出されませんでした。日付と予定テキストが隣接した構造になっているか確認してください。</p>';
        submitBtn.style.display = 'none';
        logArea.style.display = 'none';
    } else {
        preview.innerHTML = parsedExcelEvents.map(e => `
            <div style="padding:6px 10px; margin:4px 0; background:#fff; border-radius:8px; border-left:3px solid var(--primary-color); font-size:0.82rem; font-weight:700; box-shadow: 0 1px 2px rgba(0,0,0,0.05); display:flex; justify-content:space-between; align-items:center;">
                <div><strong>${e.date}</strong> ➔ 【${e.subject}/${e.category}】 ${e.title}</div>
            </div>
        `).join('');
        submitBtn.style.display = 'block';
        
        // ログ出力（詳細）
        logArea.value = `解析成功：${parsedExcelEvents.length}件の予定を検出しました。`;
        logArea.style.display = 'block';
    }
    container.style.display = 'block';
}

// ========================================================
// ⚙️ イベントリスナー設定
// ========================================================
function setupEventListeners() {
    // 既存モーダルを閉じる
    document.querySelectorAll('.ai-close-btn, .close-view-btn, #close-modal, #close-modal-top').forEach(el => el.onclick = closeAllModals);
    document.querySelectorAll('.personal-modal-close').forEach(el => el.onclick = () => document.getElementById('personal-plan-modal').style.display = 'none');
    document.querySelectorAll('.personal-event-modal-close').forEach(el => el.onclick = () => document.getElementById('personal-event-modal').style.display = 'none');

    // 月めくり
    document.getElementById('prev-month').onclick = () => { currentDate.setMonth(currentDate.getMonth() - 1); renderCalendar(); };
    document.getElementById('next-month').onclick = () => { currentDate.setMonth(currentDate.getMonth() + 1); renderCalendar(); };
    document.getElementById('today-btn').onclick = () => { currentDate = new Date(); renderCalendar(); };

    // ビュー切り替え
    document.getElementById('view-cal-btn').onclick = () => switchView('calendar');
    document.getElementById('view-list-btn').onclick = () => switchView('list');
    document.getElementById('view-personal-btn').onclick = () => switchView('personal');

    // 予定追加ボタン
    document.getElementById('add-event-btn').onclick = () => {
        document.getElementById('event-form').reset();
        document.getElementById('event-date').value = formatDateLocal(new Date());
        document.getElementById('event-modal').style.display = 'flex';
    };

    // クラス予定追加フォーム送信
    document.getElementById('event-form').onsubmit = (e) => {
        e.preventDefault();
        const newEvent = {
            title: document.getElementById('event-title').value.trim(),
            subject: document.getElementById('event-subject').value.trim(),
            category: document.getElementById('event-category-select').value,
            date: document.getElementById('event-date').value,
            createdBy: currentUser.displayName
        };
        saveEvents(newEvent);
    };

    // 個人AIモーダルオープン
    document.getElementById('personal-ai-btn').onclick = () => {
        document.getElementById('personal-plan-result-section').style.display = 'none';
        document.getElementById('personal-plan-save-btn').style.display = 'none';
        
        // 締切日の初期値を今日から7日後に設定
        const defaultDue = new Date();
        defaultDue.setDate(defaultDue.getDate() + 7);
        document.getElementById('personal-plan-due').value = formatDateLocal(defaultDue);
        
        switchModalMode('form');
        document.getElementById('personal-plan-modal').style.display = 'flex';
        resetChatLog();
    };

    // 手動個人予定追加モーダルオープン
    document.getElementById('personal-add-btn').onclick = () => {
        document.getElementById('personal-event-form').reset();
        document.getElementById('personal-event-date').value = formatDateLocal(new Date());
        document.getElementById('personal-event-modal').style.display = 'flex';
    };

    // 個人手動予定追加フォーム送信
    document.getElementById('personal-event-form').onsubmit = (e) => {
        e.preventDefault();
        const newEvent = {
            id: "ps-" + Math.random().toString(36).substr(2, 9),
            title: document.getElementById('personal-event-title').value.trim(),
            subject: document.getElementById('personal-event-subject').value.trim(),
            category: document.getElementById('personal-event-category').value,
            date: document.getElementById('personal-event-date').value,
            description: document.getElementById('personal-event-desc').value.trim(),
            createdBy: currentUser.displayName
        };
        
        personalEvents.push(newEvent);
        localStorage.setItem('local_personal_events', JSON.stringify(personalEvents));
        document.getElementById('personal-event-modal').style.display = 'none';
        renderCalendar();
        showToast("🧩 個人予定を手動追加しました");
    };

    // ログアウト（ユーザー名変更）
    document.getElementById('logout-btn').onclick = () => {
        if (confirm("ログイン名を変更しますか？")) {
            localStorage.removeItem('demo_username');
            // リロードしてログイン画面を表示
            window.location.reload();
        }
    };

    // AIプラン生成（フォーム）の実行ボタン
    document.getElementById('personal-plan-generate-btn').onclick = () => {
        const task = document.getElementById('personal-plan-task').value.trim();
        const dueDate = document.getElementById('personal-plan-due').value;
        const style = document.getElementById('personal-plan-style').value.trim();
        
        if (!task || !dueDate) {
            alert('課題名と締切日を入力してください。');
            return;
        }
        
        runLocalPlanGenerator(task, dueDate, style);
    };

    // AIプランのカレンダー追加確定
    document.getElementById('personal-plan-save-btn').onclick = () => {
        if (!generatedPersonalPlan.length) return;
        
        personalEvents = [...personalEvents, ...generatedPersonalPlan];
        localStorage.setItem('local_personal_events', JSON.stringify(personalEvents));
        
        document.getElementById('personal-plan-modal').style.display = 'none';
        generatedPersonalPlan = [];
        renderCalendar();
        switchView('personal');
        showToast("📅 個人プランパズルを配置しました！");
    };

    // AIチャット送信
    const chatInput = document.getElementById('personal-chat-input');
    const chatSendBtn = document.getElementById('personal-chat-send-btn');
    if (chatSendBtn && chatInput) {
        chatSendBtn.onclick = () => {
            const text = chatInput.value.trim();
            if (!text) return;
            chatInput.value = '';
            sendChatMessageToAI(text);
        };
        
        chatInput.onkeydown = (e) => {
            if (e.key === 'Enter') {
                chatSendBtn.click();
            }
        };
    }

    // Excelインポートのイベントバインディング
    document.getElementById('ai-import-btn').onclick = () => {
        document.getElementById('excel-file-input').value = '';
        document.getElementById('excel-parse-preview-container').style.display = 'none';
        document.getElementById('ai-submit').style.display = 'none';
        document.getElementById('ai-input').style.display = 'none';
        document.getElementById('ai-modal').style.display = 'flex';
    };

    document.getElementById('excel-file-input').onchange = handleExcelUpload;

    document.getElementById('ai-submit').onclick = () => {
        if (parsedExcelEvents.length === 0) return;
        
        // 予定をマージ
        events = [...events, ...parsedExcelEvents];
        localStorage.setItem('local_class_events', JSON.stringify(events));
        
        closeAllModals();
        loadEvents();
        showToast(`📊 Excelから ${parsedExcelEvents.length}件の予定を一括登録しました！`);
        parsedExcelEvents = [];
    };
}

// AIモーダルタブ切り替え
let activeMode = 'form';
const tabFormBtn = document.getElementById('tab-form-btn');
const tabChatBtn = document.getElementById('tab-chat-btn');
const viewForm = document.getElementById('personal-plan-form-view');
const viewChat = document.getElementById('personal-plan-chat-view');

function switchModalMode(mode) {
    activeMode = mode;
    if (mode === 'form') {
        tabFormBtn.classList.add('active');
        tabChatBtn.classList.remove('active');
        viewForm.style.display = 'block';
        viewChat.style.display = 'none';
        document.getElementById('personal-plan-generate-btn').style.display = 'block';
    } else {
        tabFormBtn.classList.remove('active');
        tabChatBtn.classList.add('active');
        viewForm.style.display = 'none';
        viewChat.style.display = 'block';
        document.getElementById('personal-plan-generate-btn').style.display = 'none';
    }
}

if (tabFormBtn && tabChatBtn) {
    tabFormBtn.onclick = () => switchModalMode('form');
    tabChatBtn.onclick = () => switchModalMode('chat');
}
