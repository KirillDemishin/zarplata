// === ЧАСТЬ 1: НАЧАЛО ФАЙЛА ===
let parts = JSON.parse(localStorage.getItem('plastic_parts')) || [];
let shifts = JSON.parse(localStorage.getItem('plastic_shifts')) || [];
let advances = JSON.parse(localStorage.getItem('plastic_advances')) || {};
let periodMode = 'month';

let editingPartIndex = null;
let confirmDeletePartIndex = null;
let editingShiftIndex = null;
let confirmDeleteShiftIndex = null;

const modeMonthBtn = document.getElementById('modeMonth');
const modeWeekBtn = document.getElementById('modeWeek');
const monthPickerRow = document.getElementById('monthPickerRow');
const weekPickerRow = document.getElementById('weekPickerRow');
const monthFilter = document.getElementById('monthFilter');
const weekFilter = document.getElementById('weekFilter');
const shiftsListTitle = document.getElementById('shiftsListTitle');

const bonusPercent = document.getElementById('bonusPercent');
const advanceInput = document.getElementById('advanceInput');
const taxToggle = document.getElementById('taxToggle');
const shiftDate = document.getElementById('shiftDate');
const partSelect = document.getElementById('partSelect');
const partQty = document.getElementById('partQty');
const shiftPrice = document.getElementById('shiftPrice');
const partSearch = document.getElementById('partSearch');

const shiftsContainer = document.getElementById('shiftsContainer');
const partsSummaryList = document.getElementById('partsSummaryList');
const partsList = document.getElementById('partsList');

function getISOWeekString(dateObj) {
    const d = new Date(Date.UTC(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function getCurrentPeriodKey() {
    return periodMode === 'month' ? `M_${monthFilter.value}` : `W_${weekFilter.value}`;
}

function getLocalDateString(dateObj) {
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

const today = new Date();
shiftDate.value = getLocalDateString(today);
monthFilter.value = getLocalDateString(today).slice(0, 7);
weekFilter.value = getISOWeekString(today);

if (localStorage.getItem('plastic_bonus') !== null) {
    bonusPercent.value = localStorage.getItem('plastic_bonus');
}
if (localStorage.getItem('plastic_tax') !== null) {
    taxToggle.checked = localStorage.getItem('plastic_tax') === 'true';
}

function saveData() {
    localStorage.setItem('plastic_parts', JSON.stringify(parts));
    localStorage.setItem('plastic_shifts', JSON.stringify(shifts));
    localStorage.setItem('plastic_advances', JSON.stringify(advances));
    localStorage.setItem('plastic_bonus', bonusPercent.value);
    localStorage.setItem('plastic_tax', taxToggle.checked);
}

modeMonthBtn.addEventListener('click', () => {
    periodMode = 'month';
    modeMonthBtn.classList.add('active');
    modeWeekBtn.classList.remove('active');
    monthPickerRow.style.display = 'flex';
    weekPickerRow.style.display = 'none';
    shiftsListTitle.textContent = 'Смены за выбранный месяц';
    renderShiftsAndStats();
});

modeWeekBtn.addEventListener('click', () => {
    periodMode = 'week';
    modeWeekBtn.classList.add('active');
    modeMonthBtn.classList.remove('active');
    monthPickerRow.style.display = 'none';
    weekPickerRow.style.display = 'flex';
    shiftsListTitle.textContent = 'Смены за выбранную неделю';
    renderShiftsAndStats();
});

function renderParts() {
    const query = partSearch.value.trim().toLowerCase();
    partsList.innerHTML = '';
    partSelect.innerHTML = '<option value="">-- Выберите деталь --</option>';

    parts.forEach((part, index) => {
        const option = document.createElement('option');
        option.value = index;
        option.textContent = `${part.name} (${part.price} ₽)`;
        partSelect.appendChild(option);

        if (part.name.toLowerCase().includes(query)) {
            const li = document.createElement('li');
            if (editingPartIndex === index) {
                li.innerHTML = `
                    <div style="display:flex; align-items:center; gap:6px; width:100%; background:#22262f; color:#f3f4f6; padding:8px; border-radius:6px;">
                        <span style="flex:1;"><strong>${part.name}</strong></span>
                        <input type="number" id="inlinePartPrice_${index}" value="${part.price}" step="0.01" min="0.01" style="width:90px; padding:6px; margin:0; font-size:14px; color:#f3f4f6; background:#22262f;">
                        <button type="button" class="btn-secondary" style="width:auto; padding:6px 10px; font-size:13px;" onclick="savePartPrice(${index})">ОК</button>
                        <button type="button" class="btn-outline" style="width:auto; padding:6px 8px; font-size:13px;" onclick="cancelEditPart()">Отмена</button>
                    </div>
                `;
            } else {
                const deleteBtnText = (confirmDeletePartIndex === index) ? 'Точно?' : '✕';
                li.innerHTML = `
                    <span><strong>${part.name}</strong> — ${Number(part.price).toFixed(2)} ₽/шт.</span>
                    <div class="action-btns">
                        <button type="button" class="btn-edit" onclick="startEditPart(${index})">✎</button>
                        <button type="button" class="btn-delete" onclick="handleDeletePart(${index})">${deleteBtnText}</button>
                    </div>
                `;
            }
            partsList.appendChild(li);
        }
    });
}

window.startEditPart = function(index) {
    editingPartIndex = index;
    confirmDeletePartIndex = null;
    renderParts();
};

window.cancelEditPart = function() {
    editingPartIndex = null;
    renderParts();
};

window.savePartPrice = function(index) {
    const inputEl = document.getElementById(`inlinePartPrice_${index}`);
    if (!inputEl) return;
    const newPrice = parseFloat(inputEl.value.replace(',', '.'));
    if (!isNaN(newPrice) && newPrice > 0) {
        parts[index].price = newPrice;
        editingPartIndex = null;
        saveData();
        renderParts();
        if (partSelect.value === String(index)) {
            shiftPrice.value = newPrice;
        }
    }
};

window.handleDeletePart = function(index) {
    if (confirmDeletePartIndex === index) {
        parts.splice(index, 1);
        confirmDeletePartIndex = null;
        editingPartIndex = null;
        saveData();
        renderParts();
    } else {
        confirmDeletePartIndex = index;
        editingPartIndex = null;
        renderParts();
    }
};

partSelect.addEventListener('change', () => {
    const idx = partSelect.value;
    if (idx !== '' && parts[idx]) {
        shiftPrice.value = parts[idx].price;
    } else {
        shiftPrice.value = '';
    }
});

function isDateInPeriod(dateStr) {
    if (!dateStr) return false;
    if (periodMode === 'month') {
        return dateStr.startsWith(monthFilter.value);
    } else {
        const [y, m, d] = dateStr.split('-').map(Number);
        const dateObj = new Date(y, m - 1, d);
        return getISOWeekString(dateObj) === weekFilter.value;
    }
}
// === КОНЕЦ ЧАСТИ 1 ===
// === ЧАСТЬ 2: ПРОДОЛЖЕНИЕ ФАЙЛА ===
function renderShiftsAndStats() {
    shiftsContainer.innerHTML = '';
    partsSummaryList.innerHTML = '';

    const periodKey = getCurrentPeriodKey();
    advanceInput.value = advances[periodKey] || 0;

    let totalQty = 0;
    let baseSum = 0;

    const filtered = shifts
        .map((item, originalIndex) => ({ ...item, originalIndex }))
        .filter(item => isDateInPeriod(item.date))
        .sort((a, b) => b.date.localeCompare(a.date));

    if (filtered.length === 0) {
        shiftsContainer.innerHTML = '<p style="color: #777; font-size: 14px;">За выбранный период записей пока нет</p>';
        partsSummaryList.innerHTML = '<li style="color: #777;">Нет данных за период</li>';
    }

    const groupedByDate = {};
    const groupedByPart = {};

    filtered.forEach(item => {
        const itemSum = item.qty * item.price;
        totalQty += item.qty;
        baseSum += itemSum;

        if (!groupedByDate[item.date]) {
            groupedByDate[item.date] = { items: [], dayTotalSum: 0, dayTotalQty: 0 };
        }
        groupedByDate[item.date].items.push({ ...item, itemSum });
        groupedByDate[item.date].dayTotalSum += itemSum;
        groupedByDate[item.date].dayTotalQty += item.qty;

        if (!groupedByPart[item.partName]) {
            groupedByPart[item.partName] = { qty: 0, sum: 0 };
        }
        groupedByPart[item.partName].qty += item.qty;
        groupedByPart[item.partName].sum += itemSum;
    });

    Object.keys(groupedByPart).forEach(name => {
        const stat = groupedByPart[name];
        const li = document.createElement('li');
        li.innerHTML = `
            <span><strong>${name}</strong>: ${stat.qty} шт.</span>
            <span><strong>${stat.sum.toFixed(2)} ₽</strong></span>
        `;
        partsSummaryList.appendChild(li);
    });

    const uniqueDates = Object.keys(groupedByDate);
    uniqueDates.forEach(dateStr => {
        const group = groupedByDate[dateStr];
        const [y, m, d] = dateStr.split('-');
        const formattedDate = `${d}.${m}.${y}`;

        const dayDiv = document.createElement('div');
        dayDiv.className = 'day-group';

        let itemsHtml = '';
        group.items.forEach(pos => {
            if (editingShiftIndex === pos.originalIndex) {
                itemsHtml += `
                    <div class="day-item" style="flex-wrap:wrap; background:#22262f; color:#f3f4f6; padding:8px; border-radius:6px;">
                        <div style="width:100%; margin-bottom:6px;"><strong>${pos.partName}</strong></div>
                        <div style="display:flex; align-items:center; gap:6px; width:100%;">
                            <input type="number" id="inlineShiftQty_${pos.originalIndex}" value="${pos.qty}" min="1" style="width:75px; padding:6px; margin:0; font-size:14px; color:#f3f4f6; background:#22262f;">
                            <span>шт. ×</span>
                            <input type="number" id="inlineShiftPrice_${pos.originalIndex}" value="${pos.price}" step="0.01" min="0.01" style="width:80px; padding:6px; margin:0; font-size:14px; color:#f3f4f6; background:#22262f;">
                            <span>₽</span>
                            <button type="button" class="btn-secondary" style="width:auto; padding:6px 10px; font-size:13px;" onclick="saveShiftEdit(${pos.originalIndex})">ОК</button>
                            <button type="button" class="btn-outline" style="width:auto; padding:6px 8px; font-size:13px;" onclick="cancelShiftEdit()">✕</button>
                        </div>
                    </div>
                `;
            } else {
                const delText = (confirmDeleteShiftIndex === pos.originalIndex) ? 'Точно?' : '✕';
                itemsHtml += `
                    <div class="day-item">
                        <span>${pos.partName}: <strong>${pos.qty} шт.</strong> × ${pos.price} ₽ = <strong>${pos.itemSum.toFixed(2)} ₽</strong></span>
                        <div class="action-btns">
                            <button type="button" class="btn-edit" onclick="startEditShift(${pos.originalIndex})">✎</button>
                            <button type="button" class="btn-delete" onclick="handleDeleteShift(${pos.originalIndex})">${delText}</button>
                        </div>
                    </div>
                `;
            }
        });

        dayDiv.innerHTML = `
            <div class="day-header">
                <span>📅 ${formattedDate} (${group.dayTotalQty} шт.)</span>
                <span>${group.dayTotalSum.toFixed(2)} ₽</span>
            </div>
            <div>${itemsHtml}</div>
        `;
        shiftsContainer.appendChild(dayDiv);
    });

    const bonusRate = parseFloat(bonusPercent.value) || 0;
    const bonusSum = baseSum * (bonusRate / 100);
    const grossTotal = baseSum + bonusSum;

    let taxSum = 0;
    const taxRow = document.getElementById('taxRow');
    if (taxToggle.checked) {
        taxSum = grossTotal * 0.13;
        taxRow.style.display = 'flex';
    } else {
        taxRow.style.display = 'none';
    }

    const netTotal = grossTotal - taxSum;
    const advanceVal = parseFloat(advanceInput.value) || 0;
    const remainder = netTotal - advanceVal;
    const avgPerShift = uniqueDates.length > 0 ? (grossTotal / uniqueDates.length) : 0;

    document.getElementById('totalDays').textContent = uniqueDates.length;
    document.getElementById('avgShift').textContent = avgPerShift.toFixed(0);
    document.getElementById('totalItems').textContent = totalQty;
    document.getElementById('baseSalary').textContent = baseSum.toFixed(2);
    document.getElementById('bonusAmount').textContent = bonusSum.toFixed(2);
    document.getElementById('taxAmount').textContent = taxSum.toFixed(2);
    document.getElementById('netSalary').textContent = netTotal.toFixed(2);
    document.getElementById('finalSalary').textContent = remainder.toFixed(2);
}

window.startEditShift = function(index) {
    editingShiftIndex = index;
    confirmDeleteShiftIndex = null;
    renderShiftsAndStats();
};

window.cancelShiftEdit = function() {
    editingShiftIndex = null;
    renderShiftsAndStats();
};

window.saveShiftEdit = function(index) {
    const qtyEl = document.getElementById(`inlineShiftQty_${index}`);
    const priceEl = document.getElementById(`inlineShiftPrice_${index}`);
    if (!qtyEl || !priceEl) return;

    const newQty = parseInt(qtyEl.value);
    const newPrice = parseFloat(priceEl.value.replace(',', '.'));

    if (!isNaN(newQty) && newQty > 0 && !isNaN(newPrice) && newPrice > 0) {
        shifts[index].qty = newQty;
        shifts[index].price = newPrice;
        editingShiftIndex = null;
        saveData();
        renderShiftsAndStats();
    }
};

window.handleDeleteShift = function(index) {
    if (confirmDeleteShiftIndex === index) {
        shifts.splice(index, 1);
        confirmDeleteShiftIndex = null;
        editingShiftIndex = null;
        saveData();
        renderShiftsAndStats();
    } else {
        confirmDeleteShiftIndex = index;
        editingShiftIndex = null;
        renderShiftsAndStats();
    }
};

document.getElementById('partForm').addEventListener('submit', function(e) {
    e.preventDefault();
    const name = document.getElementById('partName').value.trim();
    const priceInput = document.getElementById('partPrice').value.replace(',', '.');
    const price = parseFloat(priceInput);

    if (name && !isNaN(price) && price > 0) {
        parts.push({ name, price });
        saveData();
        renderParts();
        this.reset();
    }
});

document.getElementById('shiftForm').addEventListener('submit', function(e) {
    e.preventDefault();
    const partIndex = partSelect.value;
    const qty = parseInt(partQty.value);
    const price = parseFloat(shiftPrice.value.replace(',', '.'));
    const date = shiftDate.value;

    if (partIndex === '' || isNaN(qty) || qty <= 0 || isNaN(price) || price <= 0) {
        return;
    }

    const selectedPart = parts[partIndex];
    shifts.push({
        date: date,
        partName: selectedPart.name,
        price: price,
        qty: qty
    });

    saveData();
    renderShiftsAndStats();
    partQty.value = '';
    partSelect.value = '';
    shiftPrice.value = '';
});

document.getElementById('exportCsvBtn').addEventListener('click', () => {
    const filtered = shifts
        .filter(item => isDateInPeriod(item.date))
        .sort((a, b) => a.date.localeCompare(b.date));

    if (filtered.length === 0) return;

    let csv = '\uFEFFДата;Деталь;Количество (шт.);Цена за шт. (руб);Сумма (руб)\n';
    filtered.forEach(item => {
        const sum = (item.qty * item.price).toFixed(2).replace('.', ',');
        const price = item.price.toFixed(2).replace('.', ',');
        csv += `${item.date};"${item.partName}";${item.qty};${price};${sum}\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    const label = periodMode === 'month' ? monthFilter.value : weekFilter.value;
    link.download = `Отчет_ЗП_${label}.csv`;
    link.click();
});

document.getElementById('exportJsonBtn').addEventListener('click', () => {
    const backupData = {
        parts,
        shifts,
        advances,
        bonus: bonusPercent.value,
        tax: taxToggle.checked
    };
    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `Резервная_копия_ЗП_${getLocalDateString(new Date())}.json`;
    link.click();
});

const importFileInput = document.getElementById('importFileInput');
document.getElementById('importJsonBtn').addEventListener('click', () => {
    importFileInput.click();
});

importFileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
        try {
            const data = JSON.parse(event.target.result);
            if (Array.isArray(data.parts) && Array.isArray(data.shifts)) {
                parts = data.parts;
                shifts = data.shifts;
                advances = data.advances || {};
                if (data.bonus !== undefined) bonusPercent.value = data.bonus;
                if (data.tax !== undefined) taxToggle.checked = data.tax;
                saveData();
                renderParts();
                renderShiftsAndStats();
            }
        } catch (err) {
            console.error('Ошибка чтения JSON:', err);
        }
    };
    reader.readAsText(file);
    importFileInput.value = '';
});

monthFilter.addEventListener('change', renderShiftsAndStats);
weekFilter.addEventListener('change', renderShiftsAndStats);
partSearch.addEventListener('input', renderParts);

bonusPercent.addEventListener('input', () => {
    saveData();
    renderShiftsAndStats();
});

advanceInput.addEventListener('input', () => {
    advances[getCurrentPeriodKey()] = parseFloat(advanceInput.value) || 0;
    saveData();
    renderShiftsAndStats();
});

taxToggle.addEventListener('change', () => {
    saveData();
    renderShiftsAndStats();
});

renderParts();
renderShiftsAndStats();
