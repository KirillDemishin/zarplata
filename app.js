const DEFAULT_SALARY = 30976.69;
const TAX_RATE = 0.13;

let entries = JSON.parse(localStorage.getItem('zarplata_entries') || localStorage.getItem('entries') || '[]');
let parts = JSON.parse(localStorage.getItem('zarplata_parts') || localStorage.getItem('parts') || '[]');
let settings = JSON.parse(localStorage.getItem('zarplata_settings') || '{"bonus":40,"taxEnabled":true,"advances":{}}');
if (typeof settings.salary !== 'number' || isNaN(settings.salary)) {
  settings.salary = DEFAULT_SALARY;
}

let currentShiftType = 'day';
let periodMode = '2weeks';
let refDate = new Date();

const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const MONTHS_FULL = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];

function saveAll() {
  localStorage.setItem('zarplata_entries', JSON.stringify(entries));
  localStorage.setItem('zarplata_parts', JSON.stringify(parts));
  localStorage.setItem('zarplata_settings', JSON.stringify(settings));
}

function refreshAllViews() {
  saveAll();
  renderDayEntries();
  renderStats();
  renderParts();
  updateDatalist();
}

function formatMoney(num) {
  return num.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ₽';
}

function getPeriodRange() {
  const y = refDate.getFullYear();
  const m = refDate.getMonth();
  const lastDay = new Date(y, m + 1, 0).getDate();
  const currentSalary = Number(settings.salary) || 0;
  const monthlyTax = Number((currentSalary * TAX_RATE).toFixed(2));
  const biweeklyTax = Number((monthlyTax / 2).toFixed(2));

  if (periodMode === 'month') {
    const start = y + '-' + String(m + 1).padStart(2, '0') + '-01';
    const end = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(lastDay).padStart(2, '0');
    return {
      key: y + '-' + m + '-full',
      label: MONTHS_FULL[m] + ' ' + y,
      start: start,
      end: end,
      taxAmount: monthlyTax
    };
  } else {
    const isFirstHalf = refDate.getDate() <= 15;
    const startDay = isFirstHalf ? 1 : 16;
    const endDay = isFirstHalf ? 15 : lastDay;
    const start = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(startDay).padStart(2, '0');
    const end = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(endDay).padStart(2, '0');
    return {
      key: y + '-' + m + '-' + (isFirstHalf ? '1' : '2'),
      label: startDay + ' – ' + endDay + ' ' + MONTHS_SHORT[m] + ' ' + y,
      start: start,
      end: end,
      taxAmount: biweeklyTax
    };
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const dateInput = document.getElementById('shift-date');
  dateInput.value = new Date().toISOString().split('T')[0];

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn, .tab-content').forEach(el => el.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
      if (btn.dataset.tab === 'shift') renderDayEntries();
      if (btn.dataset.tab === 'stats') renderStats();
      if (btn.dataset.tab === 'parts') renderParts();
    });
  });

  document.querySelectorAll('.type-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.type-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentShiftType = btn.dataset.type;
    });
  });

  const partSearch = document.getElementById('part-search');
  partSearch.addEventListener('input', () => {
    const found = parts.find(p => p.name.toLowerCase() === partSearch.value.trim().toLowerCase());
    if (found) document.getElementById('part-price').value = found.price;
  });

  document.getElementById('add-entry-btn').addEventListener('click', () => {
    const date = dateInput.value;
    const name = partSearch.value.trim();
    const qty = parseFloat(document.getElementById('part-qty').value) || 0;
    const defect = parseFloat(document.getElementById('part-defect').value) || 0;
    const price = parseFloat(document.getElementById('part-price').value) || 0;

    if (!date || !name || (qty <= 0 && defect <= 0) || (qty > 0 && price <= 0)) {
      alert('Укажите деталь, количество годных (или брак) и цену');
      return;
    }

    const existingItem = entries.find(e =>
      e.date === date &&
      (e.shiftType || 'day') === currentShiftType &&
      e.name.toLowerCase() === name.toLowerCase() &&
      Number(e.price) === price
    );

    if (existingItem) {
      existingItem.qty += qty;
      existingItem.defect = (existingItem.defect || 0) + defect;
      existingItem.sum = Number((existingItem.qty * existingItem.price).toFixed(2));
    } else {
      entries.push({
        id: Date.now() + Math.floor(Math.random() * 1000),
        date: date,
        shiftType: currentShiftType,
        name: name,
        qty: qty,
        defect: defect,
        price: price,
        sum: Number((qty * price).toFixed(2))
      });
    }

    const existingPart = parts.find(p => p.name.toLowerCase() === name.toLowerCase());
    if (!existingPart && price > 0) {
      parts.push({ id: Date.now() + 1, name: name, price: price, active: true });
    } else if (existingPart && existingPart.active === false) {
      existingPart.active = true;
    }

    partSearch.value = '';
    document.getElementById('part-qty').value = '';
    document.getElementById('part-defect').value = '';
    refreshAllViews();
  });

  dateInput.addEventListener('change', renderDayEntries);

  document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      periodMode = btn.dataset.mode;
      renderStats();
    });
  });

  document.getElementById('prev-period').addEventListener('click', () => {
    if (periodMode === 'month') {
      refDate.setMonth(refDate.getMonth() - 1);
    } else {
      if (refDate.getDate() > 15) {
        refDate.setDate(1);
      } else {
        refDate.setMonth(refDate.getMonth() - 1);
        refDate.setDate(16);
      }
    }
    renderStats();
  });

  document.getElementById('next-period').addEventListener('click', () => {
    if (periodMode === 'month') {
      refDate.setMonth(refDate.getMonth() + 1);
    } else {
      if (refDate.getDate() <= 15) {
        refDate.setDate(16);
      } else {
        refDate.setMonth(refDate.getMonth() + 1);
        refDate.setDate(1);
      }
    }
    renderStats();
  });

  document.getElementById('salary-input').value = settings.salary;
  document.getElementById('bonus-rate').value = settings.bonus;
  document.getElementById('toggle-tax').checked = settings.taxEnabled;

  document.getElementById('salary-input').addEventListener('input', e => {
    const val = parseFloat(e.target.value);
    settings.salary = isNaN(val) ? 0 : val;
    saveAll();
    renderStats();
  });

  document.getElementById('bonus-rate').addEventListener('input', e => {
    settings.bonus = parseFloat(e.target.value) || 0;
    saveAll();
    renderStats();
  });

  document.getElementById('toggle-tax').addEventListener('change', e => {
    settings.taxEnabled = e.target.checked;
    saveAll();
    renderStats();
  });

  document.getElementById('advance-input').addEventListener('input', e => {
    const range = getPeriodRange();
    if (!settings.advances) settings.advances = {};
    settings.advances[range.key] = parseFloat(e.target.value) || 0;
    saveAll();
    renderStats();
  });

  document.getElementById('save-part-btn').addEventListener('click', () => {
    const name = document.getElementById('new-part-name').value.trim();
    const price = parseFloat(document.getElementById('new-part-price').value);
    if (!name || isNaN(price) || price <= 0) return;

    const existing = parts.find(p => p.name.toLowerCase() === name.toLowerCase());
    if (existing) {
      existing.price = price;
      existing.active = true;
    } else {
      parts.push({ id: Date.now(), name: name, price: price, active: true });
    }
    document.getElementById('new-part-name').value = '';
    document.getElementById('new-part-price').value = '';
    refreshAllViews();
  });

  document.getElementById('export-excel-btn').addEventListener('click', exportPrettyExcel);

  document.getElementById('backup-btn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ entries: entries, parts: parts, settings: settings }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'zarplata_backup_' + new Date().toISOString().split('T')[0] + '.json';
    a.click();
  });

  document.getElementById('restore-input').addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const data = JSON.parse(ev.target.result);
        if (data.entries) entries = data.entries;
        if (data.parts) parts = data.parts;
        if (data.settings) {
          settings = data.settings;
          if (typeof settings.salary !== 'number') settings.salary = DEFAULT_SALARY;
          document.getElementById('salary-input').value = settings.salary;
        }
        refreshAllViews();
        alert('База успешно восстановлена!');
      } catch (err) {
        alert('Ошибка чтения файла копии');
      }
    };
    reader.readAsText(file);
  });

  refreshAllViews();
});
function updateDatalist() {
  const dl = document.getElementById('parts-datalist');
  dl.innerHTML = '';
  parts.filter(p => p.active !== false).forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.name;
    dl.appendChild(opt);
  });
}

function editEntryItem(itemId) {
  const item = entries.find(e => e.id === itemId);
  if (!item) return;

  const newQtyStr = prompt('Деталь: ' + item.name + '\nВведите новое количество ГОДНЫХ (шт):', item.qty);
  if (newQtyStr === null) return;
  const newQty = parseFloat(newQtyStr.replace(',', '.'));
  if (isNaN(newQty) || newQty < 0) {
    alert('Некорректное число');
    return;
  }

  const newDefStr = prompt('Введите новое количество БРАКА (шт):', item.defect || 0);
  if (newDefStr === null) return;
  const newDef = parseFloat(newDefStr.replace(',', '.'));
  if (isNaN(newDef) || newDef < 0) {
    alert('Некорректное число');
    return;
  }

  if (newQty === 0 && newDef === 0) {
    entries = entries.filter(e => e.id !== itemId);
  } else {
    item.qty = newQty;
    item.defect = newDef;
    item.sum = Number((newQty * item.price).toFixed(2));
  }

  refreshAllViews();
}

function deleteSingleEntry(itemId) {
  entries = entries.filter(e => e.id !== itemId);
  refreshAllViews();
}

function deleteWholeShift(date, shiftType) {
  const label = shiftType === 'night' ? 'Ночную' : 'Дневную';
  if (!confirm('Удалить ' + label.toLowerCase() + ' смену за ' + date + ' целиком?')) return;
  entries = entries.filter(e => !(e.date === date && (e.shiftType || 'day') === shiftType));
  refreshAllViews();
}

function groupEntriesByShift(itemsList) {
  const map = new Map();
  itemsList.forEach(item => {
    const type = item.shiftType === 'night' ? 'night' : 'day';
    const key = item.date + '_' + type;
    if (!map.has(key)) {
      map.set(key, {
        date: item.date,
        shiftType: type,
        items: [],
        totalSum: 0
      });
    }
    const group = map.get(key);
    group.items.push(item);
    group.totalSum = Number((group.totalSum + item.sum).toFixed(2));
  });
  return Array.from(map.values());
}

function buildShiftCard(group, showDateInTitle) {
  const card = document.createElement('div');
  card.className = 'shift-group';

  const header = document.createElement('div');
  header.className = 'shift-group-header';

  const titleWrap = document.createElement('div');
  titleWrap.className = 'shift-group-title';

  if (showDateInTitle) {
    const d = group.date.split('-');
    const dateSpan = document.createElement('span');
    dateSpan.textContent = d[2] + '.' + d[1] + '.' + d[0];
    titleWrap.appendChild(dateSpan);
  }

  const badge = document.createElement('span');
  const isNight = group.shiftType === 'night';
  badge.className = 'shift-badge ' + (isNight ? 'night' : 'day');
  badge.textContent = isNight ? '🌙 Ночная смена' : '☀️ Дневная смена';
  titleWrap.appendChild(badge);

  const actionsWrap = document.createElement('div');
  actionsWrap.className = 'shift-group-actions';

  const sumSpan = document.createElement('span');
  sumSpan.className = 'shift-sum';
  sumSpan.textContent = formatMoney(group.totalSum);

  const delShiftBtn = document.createElement('button');
  delShiftBtn.type = 'button';
  delShiftBtn.className = 'del-shift-btn';
  delShiftBtn.textContent = '🗑️ Вся смена';
  delShiftBtn.onclick = () => deleteWholeShift(group.date, group.shiftType);

  actionsWrap.appendChild(sumSpan);
  actionsWrap.appendChild(delShiftBtn);

  header.appendChild(titleWrap);
  header.appendChild(actionsWrap);
  card.appendChild(header);

  const listWrap = document.createElement('div');
  listWrap.className = 'shift-subitems';

  group.items.forEach(item => {
    const row = document.createElement('div');
    row.className = 'subitem-row';

    const info = document.createElement('div');
    info.className = 'item-info';

    const nameEl = document.createElement('div');
    nameEl.className = 'item-title';
    nameEl.textContent = item.name;

    const subEl = document.createElement('div');
    subEl.className = 'item-sub';
    subEl.textContent = item.qty + ' шт × ' + item.price + ' ₽ = ' + formatMoney(item.sum);

    if (item.defect && item.defect > 0) {
      const defSpan = document.createElement('span');
      defSpan.className = 'defect-tag';
      defSpan.textContent = ' • Брак: ' + item.defect + ' шт';
      subEl.appendChild(defSpan);
    }

    info.appendChild(nameEl);
    info.appendChild(subEl);

    const itemBtns = document.createElement('div');
    itemBtns.className = 'item-actions';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'edit-btn';
    editBtn.textContent = '✏️';
    editBtn.title = 'Изменить количество';
    editBtn.onclick = () => editEntryItem(item.id);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'del-btn';
    delBtn.textContent = '✕';
    delBtn.title = 'Удалить деталь';
    delBtn.onclick = () => deleteSingleEntry(item.id);

    itemBtns.appendChild(editBtn);
    itemBtns.appendChild(delBtn);

    row.appendChild(info);
    row.appendChild(itemBtns);
    listWrap.appendChild(row);
  });

  card.appendChild(listWrap);
  return card;
}

function renderDayEntries() {
  const date = document.getElementById('shift-date').value;
  const list = document.getElementById('day-entries-list');
  const dayItems = entries.filter(e => e.date === date);

  const total = dayItems.reduce((acc, item) => acc + item.sum, 0);
  document.getElementById('day-total-badge').textContent = formatMoney(total);
  list.innerHTML = '';

  if (!dayItems.length) {
    const empty = document.createElement('div');
    empty.className = 'item-sub';
    empty.textContent = 'За эту дату записей пока нет';
    list.appendChild(empty);
    return;
  }

  const groups = groupEntriesByShift(dayItems);
  groups.forEach(group => {
    list.appendChild(buildShiftCard(group, false));
  });
}

function renderParts() {
  const list = document.getElementById('parts-catalog-list');
  list.innerHTML = '';
  if (!parts.length) {
    const empty = document.createElement('div');
    empty.className = 'item-sub';
    empty.textContent = 'Справочник пуст';
    list.appendChild(empty);
    return;
  }

  parts.forEach(p => {
    const isActive = p.active !== false;
    const row = document.createElement('div');
    row.className = 'list-item' + (isActive ? '' : ' disabled-part');

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.className = 'part-toggle-cb';
    cb.checked = isActive;
    cb.addEventListener('change', () => {
      p.active = cb.checked;
      refreshAllViews();
    });

    const info = document.createElement('div');
    info.className = 'item-info';

    const title = document.createElement('div');
    title.className = 'item-title';
    title.textContent = p.name + (isActive ? '' : ' (скрыта)');

    const sub = document.createElement('div');
    sub.className = 'item-sub';
    sub.textContent = 'Цена: ' + formatMoney(p.price);

    info.appendChild(title);
    info.appendChild(sub);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'del-btn';
    btn.textContent = '✕';
    btn.onclick = () => {
      parts = parts.filter(item => item.id !== p.id);
      refreshAllViews();
    };

    row.appendChild(cb);
    row.appendChild(info);
    row.appendChild(btn);
    list.appendChild(row);
  });
}
function renderStats() {
  const range = getPeriodRange();
  document.getElementById('period-label').textContent = range.label;
  document.getElementById('bonus-percent-label').textContent = settings.bonus;
  document.getElementById('tax-hint').textContent = formatMoney(range.taxAmount);

  const filtered = entries
    .filter(e => e.date >= range.start && e.date <= range.end)
    .sort((a, b) => b.date.localeCompare(a.date));

  const shiftGroups = groupEntriesByShift(filtered);
  let dayShifts = 0;
  let nightShifts = 0;
  shiftGroups.forEach(g => {
    if (g.shiftType === 'night') nightShifts++;
    else dayShifts++;
  });

  const totalDefect = filtered.reduce((acc, e) => acc + (e.defect || 0), 0);

  document.getElementById('stat-shifts-total').textContent = shiftGroups.length;
  document.getElementById('stat-shifts-day').textContent = dayShifts;
  document.getElementById('stat-shifts-night').textContent = nightShifts;
  document.getElementById('stat-defect-total').textContent = totalDefect + ' шт';

  const baseSum = filtered.reduce((acc, e) => acc + e.sum, 0);
  const bonusSum = baseSum * (settings.bonus / 100);
  const taxDeduction = (settings.taxEnabled && baseSum > 0) ? range.taxAmount : 0;
  const finalSum = Math.max(0, baseSum + bonusSum - taxDeduction);

  const advance = (settings.advances && settings.advances[range.key]) || 0;
  document.getElementById('advance-input').value = advance || '';
  const remainder = finalSum - advance;

  document.getElementById('stat-base').textContent = formatMoney(baseSum);
  document.getElementById('stat-bonus').textContent = formatMoney(bonusSum);
  document.getElementById('stat-tax').textContent = '-' + formatMoney(taxDeduction);
  document.getElementById('stat-final').textContent = formatMoney(finalSum);
  document.getElementById('stat-remainder').textContent = formatMoney(remainder);

  const summaryMap = {};
  filtered.forEach(e => {
    const key = e.name.trim();
    if (!summaryMap[key]) {
      summaryMap[key] = { name: key, qty: 0, defect: 0, sum: 0 };
    }
    summaryMap[key].qty += e.qty;
    summaryMap[key].defect += (e.defect || 0);
    summaryMap[key].sum += e.sum;
  });

  const summaryList = document.getElementById('parts-summary-list');
  summaryList.innerHTML = '';
  const summaryArr = Object.values(summaryMap).sort((a, b) => b.sum - a.sum);

  if (!summaryArr.length) {
    const emptySum = document.createElement('div');
    emptySum.className = 'item-sub';
    emptySum.textContent = 'Нет данных за выбранный период';
    summaryList.appendChild(emptySum);
  } else {
    summaryArr.forEach(s => {
      const row = document.createElement('div');
      row.className = 'list-item';

      const info = document.createElement('div');
      info.className = 'item-info';

      const title = document.createElement('div');
      title.className = 'item-title';
      title.textContent = s.name;

      const sub = document.createElement('div');
      sub.className = 'item-sub';
      sub.textContent = 'Годных: ' + s.qty + ' шт • Сумма: ' + formatMoney(s.sum);

      if (s.defect > 0) {
        const defSpan = document.createElement('span');
        defSpan.className = 'defect-tag';
        defSpan.textContent = ' • Брак: ' + s.defect + ' шт';
        sub.appendChild(defSpan);
      }

      info.appendChild(title);
      info.appendChild(sub);
      row.appendChild(info);
      summaryList.appendChild(row);
    });
  }

  const histList = document.getElementById('period-history-list');
  histList.innerHTML = '';

  if (!shiftGroups.length) {
    const empty = document.createElement('div');
    empty.className = 'item-sub';
    empty.textContent = 'Нет смен за выбранный период';
    histList.appendChild(empty);
    return;
  }

  shiftGroups.forEach(group => {
    histList.appendChild(buildShiftCard(group, true));
  });
}

function exportPrettyExcel() {
  const range = getPeriodRange();
  const currentSalary = Number(settings.salary) || 0;
  const filtered = entries
    .filter(e => e.date >= range.start && e.date <= range.end)
    .sort((a, b) => a.date.localeCompare(b.date));

  const baseSum = filtered.reduce((acc, e) => acc + e.sum, 0);
  const bonusSum = baseSum * (settings.bonus / 100);
  const taxDeduction = (settings.taxEnabled && baseSum > 0) ? range.taxAmount : 0;
  const finalSum = Math.max(0, baseSum + bonusSum - taxDeduction);

  const doc = document.implementation.createHTMLDocument('Отчет');
  const meta = doc.createElement('meta');
  meta.setAttribute('charset', 'utf-8');
  doc.head.appendChild(meta);

  const style = doc.createElement('style');
  style.textContent = 'table{border-collapse:collapse;font-family:Arial,sans-serif;font-size:11pt}td,th{border:1px solid #888;padding:6px 10px}th{background:#2563eb;color:#fff;font-weight:bold}.num{text-align:right}.tot{font-weight:bold;background:#f3f4f6}.fin{font-weight:bold;background:#d1fae5;font-size:12pt}';
  doc.head.appendChild(style);

  const table = doc.createElement('table');
  const addRow = (cells, isHeader, rowClass) => {
    const tr = doc.createElement('tr');
    if (rowClass) tr.className = rowClass;
    cells.forEach((val, idx) => {
      const cell = doc.createElement(isHeader ? 'th' : 'td');
      cell.textContent = val;
      if (!isHeader && idx >= 3) cell.className = 'num';
      tr.appendChild(cell);
    });
    table.appendChild(tr);
  };

  addRow(['Отчет по выработке: ' + range.label, '', '', '', '', '', ''], true);
  addRow(['Дата', 'Смена', 'Наименование детали', 'Годные (шт)', 'Брак (шт)', 'Цена (₽)', 'Сумма (₽)'], true);

  filtered.forEach(item => {
    const d = item.date.split('-');
    const shiftText = item.shiftType === 'night' ? 'Ночная' : 'Дневная';
    addRow([
      d[2] + '.' + d[1] + '.' + d[0],
      shiftText,
      item.name,
      String(item.qty),
      String(item.defect || 0),
      item.price.toFixed(2).replace('.', ','),
      item.sum.toFixed(2).replace('.', ',')
    ], false);
  });

  addRow(['', '', '', '', '', '', ''], false);
  addRow(['', '', 'Итого сдельная база:', '', '', '', baseSum.toFixed(2).replace('.', ',')], false, 'tot');
  addRow(['', '', 'Премия (' + settings.bonus + '%):', '', '', '', bonusSum.toFixed(2).replace('.', ',')], false, 'tot');
  addRow(['', '', 'Налог 13% от оклада (' + currentSalary.toFixed(2) + ' ₽):', '', '', '', '-' + taxDeduction.toFixed(2).replace('.', ',')], false, 'tot');
  addRow(['', '', 'К ВЫПЛАТЕ НА РУКИ:', '', '', '', finalSum.toFixed(2).replace('.', ',')], false, 'fin');

  doc.body.appendChild(table);

  const serializer = new XMLSerializer();
  const htmlStr = serializer.serializeToString(doc);
  const blob = new Blob([htmlStr], { type: 'application/vnd.ms-excel;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'Зарплата_' + range.label.replace(/\s+/g, '_') + '.xls';
  a.click();
}
