const RATE = 950, DIVISOR = 26, KEY = 'attendance.pwa.v1';
// الصفوف دي منقولة من شيت "الحضور والانصراف - بيانات" (3 ديسمبر 2026)
const SEED = {
  shifts: [
    { id: 'd1a2b3c4', start: '2026-12-01T17:14', end: '2026-12-02T03:23' },
    { id: 'ff16820c', start: '2026-12-02T16:46', end: '2026-12-03T03:08' }
  ],
  loans: [
    { id: 'e5f7a9b1', date: '2026-12-01', amount: 1000, note: 'صرف' },
    { id: 'e2fce7e2', date: '2026-12-02', amount: 1200, note: '' }
  ]
};
const pad = n => String(n).padStart(2, '0');
const toLocal = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const monthOf = s => s.slice(0, 7);
const hoursOf = s => s.end ? Math.max(0, (new Date(s.end) - new Date(s.start)) / 36e5) : 0;
const fmtH = h => { const m = Math.round(h * 60); return `${Math.floor(m / 60)} س ${pad(m % 60)} د`; };
const money = n => `${Math.abs(Math.round(n * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ج`;
const timeOf = s => s.slice(11, 16);
const MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const monthName = k => `${MONTHS[+k.slice(5, 7) - 1]} ${k.slice(0, 4)}`;
const shiftMonth = (k, d) => { const dt = new Date(+k.slice(0, 4), +k.slice(5, 7) - 1 + d, 1); return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}`; };
const DAYS = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const dayName = d => DAYS[new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)).getDay()];
const uid = () => Math.random().toString(36).slice(2, 10);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let data;
try { data = JSON.parse(localStorage.getItem(KEY)); } catch (e) { data = null; }
if (!data) { data = { shifts: SEED.shifts.map(x => ({ ...x })), loans: SEED.loans.map(x => ({ ...x })) }; save(); }
function save() { localStorage.setItem(KEY, JSON.stringify(data)); }

let month = monthOf(toLocal(new Date())), confirmDel = null, err = '', mStart = '', mEnd = '';
let lDate = toLocal(new Date()).slice(0, 10), lAmt = '', lNote = '';
let deferred = null;

function render() {
  const shifts = data.shifts.filter(s => monthOf(s.start) === month).sort((a, b) => b.start.localeCompare(a.start));
  const loans = data.loans.filter(l => monthOf(l.date) === month).sort((a, b) => b.date.localeCompare(a.date));
  const open = data.shifts.find(s => !s.end);
  const totalH = shifts.reduce((t, s) => t + hoursOf(s), 0);
  const gross = totalH * RATE / DIVISOR;
  const loanSum = loans.reduce((t, l) => t + l.amount, 0);
  const net = gross - loanSum;
  document.getElementById('app').innerHTML = `
  <div class="top"><img src="icon.svg" alt=""><div><h1>الحضور والانصراف</h1><div class="state">${open ? 'شغال من ' + timeOf(open.start) : 'مش مسجل دخول'}</div></div></div>
  <button id="install" type="button">ثبّت التطبيق على الموبايل</button>
  <section class="card"><h2>الشفت دلوقتي</h2><div class="actions">
    <button type="button" class="in" id="in" ${open ? 'disabled' : ''}>تسجيل دخول</button>
    <button type="button" class="out" id="out" ${open ? '' : 'disabled'}>تسجيل خروج</button></div></section>
  <section class="card"><h2>الشهر</h2>
    <div class="month"><button type="button" class="soft" id="prev">→ اللي قبله</button><strong>${monthName(month)}</strong><button type="button" class="soft" id="next">اللي بعده ←</button></div>
    <div class="line"><span>عدد الشفتات</span><b>${shifts.filter(s => s.end).length}</b></div>
    <div class="line"><span>إجمالي الساعات</span><b>${fmtH(totalH)}</b></div>
    <div class="line"><span>المرتب قبل السلف</span><b>${money(gross)}</b></div>
    <div class="line"><span>إجمالي السلف</span><b>${loanSum ? '- ' : ''}${money(loanSum)}</b></div>
    <div class="line net"><span>صافي المرتب</span><b>${net < 0 ? '-' : ''}${money(net)}</b></div>
    <p class="formula">المعادلة: ${Math.round(totalH * 100) / 100} ساعة × ${RATE} ÷ ${DIVISOR}</p></section>
  <section class="card"><h2>الشفتات</h2>
    ${shifts.length ? shifts.map(s => `<div class="row"><div><div class="date">${s.start.slice(0, 10)} <span class="day">${dayName(s.start)}</span></div><div class="sub">${s.end ? timeOf(s.end) : 'شغال'} ← ${timeOf(s.start)}</div></div><b>${s.end ? fmtH(hoursOf(s)) : ''}</b><button type="button" class="del" data-del="shifts:${s.id}">${confirmDel === s.id ? 'تأكيد الحذف' : 'حذف'}</button></div>`).join('') : '<p class="formula">مفيش شفتات في الشهر ده.</p>'}</section>
  <section class="card"><h2>نسيت تسجل؟ ضيف شفت</h2>
    <label>دخول <span class="day" id="dMs">${mStart ? dayName(mStart) : ''}</span><input type="datetime-local" id="mStart" value="${esc(mStart)}"></label>
    <label>خروج <span class="day" id="dMe">${mEnd ? dayName(mEnd) : ''}</span><input type="datetime-local" id="mEnd" value="${esc(mEnd)}"></label>
    <button type="button" class="soft add" id="addShift">إضافة الشفت</button></section>
  <section class="card"><h2>السلف</h2>
    <label>التاريخ <span class="day" id="dL">${lDate ? dayName(lDate) : ''}</span><input type="date" id="lDate" value="${esc(lDate)}"></label>
    <label>المبلغ<input type="number" inputmode="decimal" min="0" id="lAmt" value="${esc(lAmt)}"></label>
    <label>ملاحظة (اختياري)<input type="text" id="lNote" value="${esc(lNote)}"></label>
    <button type="button" class="soft add" id="addLoan">إضافة سلفة</button>
    ${err ? `<p class="err">${esc(err)}</p>` : ''}
    ${loans.map(l => `<div class="row"><div><div class="date">${l.date} <span class="day">${dayName(l.date)}</span></div>${l.note ? `<div class="sub">${esc(l.note)}</div>` : ''}</div><b>${money(l.amount)}</b><button type="button" class="del" data-del="loans:${l.id}">${confirmDel === l.id ? 'تأكيد الحذف' : 'حذف'}</button></div>`).join('')}</section>
  <p class="foot">السلف بتتخصم من مرتب الشهر اللي تاريخها فيه. البيانات بتتحفظ على الموبايل ده. الأوقات بتوقيت الموبايل.</p>`;
  const $ = id => document.getElementById(id);
  $('in').onclick = () => { data.shifts.push({ id: uid(), start: toLocal(new Date()), end: null }); save(); render(); };
  $('out').onclick = () => { data.shifts.forEach(s => { if (!s.end) s.end = toLocal(new Date()); }); save(); render(); };
  $('prev').onclick = () => { month = shiftMonth(month, -1); render(); };
  $('next').onclick = () => { month = shiftMonth(month, 1); render(); };
  $('mStart').oninput = e => { mStart = e.target.value; $('dMs').textContent = mStart ? dayName(mStart) : ''; }; $('mEnd').oninput = e => { mEnd = e.target.value; $('dMe').textContent = mEnd ? dayName(mEnd) : ''; };
  $('lDate').oninput = e => { lDate = e.target.value; $('dL').textContent = lDate ? dayName(lDate) : ''; }; $('lAmt').oninput = e => lAmt = e.target.value; $('lNote').oninput = e => lNote = e.target.value;
  $('addShift').onclick = () => {
    if (!mStart || !mEnd || mEnd <= mStart) { err = 'اكتب وقت الدخول والخروج، والخروج لازم يكون بعد الدخول.'; render(); return; }
    err = ''; data.shifts.push({ id: uid(), start: mStart, end: mEnd }); mStart = mEnd = ''; save(); render();
  };
  $('addLoan').onclick = () => {
    const a = Number(lAmt);
    if (!lDate || !(a > 0)) { err = 'اكتب تاريخ السلفة ومبلغ أكبر من صفر.'; render(); return; }
    err = ''; data.loans.push({ id: uid(), date: lDate, amount: a, note: lNote.trim() }); lAmt = lNote = ''; save(); render();
  };
  document.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    const [kind, id] = b.dataset.del.split(':');
    if (confirmDel !== id) { confirmDel = id; render(); return; }
    confirmDel = null; data[kind] = data[kind].filter(x => x.id !== id); save(); render();
  });
  const inst = $('install');
  if (deferred) { inst.style.display = 'block'; inst.onclick = async () => { deferred.prompt(); await deferred.userChoice; deferred = null; render(); }; }
}
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; render(); });
window.addEventListener('appinstalled', () => { deferred = null; render(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
render();
