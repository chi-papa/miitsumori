// ===== STATE =====
let items   = [];
let nextId  = 1;
let taxMode = 'excl';
let docType = 'estimate'; // 'estimate' | 'invoice' | 'delivery' | 'receipt'
let currentDocId   = null;
let currentDocName = '';
let toastTimer = null;

const SK_FROM    = 'doc_from_info';
const SK_INVOICE = 'doc_invoice_no';
const SK_TAX     = 'doc_tax_mode';
const SK_BANK    = 'doc_bank_info';
const SK_DOCTYPE = 'doc_type';
const SK_LIST    = 'doc_saved_list';
const SK_CNT_EST = 'doc_counter_est';
const SK_CNT_INV = 'doc_counter_inv';
const SK_CNT_DEL = 'doc_counter_del';
const SK_CNT_RCP = 'doc_counter_rcp';

const DOC_CONFIG = {
  estimate: {
    logo:'<i class="fa-solid fa-file-invoice-dollar"></i>', title:'見積書作成', docName:'見積書', badge:'ESTIMATE', badgeClass:'est',
    prefix:'EST', cntKey:SK_CNT_EST,
    sectionTitle:'見積情報', noLabel:'見積番号', date1Label:'発行日', date2Label:'有効期限', toLabel:'送り先',
    grandLabel:'合計（税込）',
    bg:'#f7f6f2', border:'#e2e0d8', borderLight:'#ece9e0', accent:'#2a5c45', accentLight:'#eef4f1',
    defaultNotes:'【注意事項】\n\n・納期は目安であり、諸事情により前後する場合がございます。あらかじめご了承ください。\n・本見積書の有効期限内であっても、メーカーの価格改定・為替変動・原材料費の高騰等、当社の仕入れコストに影響する外的要因が生じた場合は、金額を変更させていただく場合がございます。その際は速やかにご連絡いたします。\n・現在、中東情勢等の影響により在庫の確保が不安定な状況が続いております。本見積書記載の数量はお見積り段階での目安であり、ご注文数量の確約はご注文受付後の在庫確認をもって確定とさせていただきます。在庫状況によってはご希望数量に添えない場合がございますので、あらかじめご了承ください。'
  },
  invoice: {
    logo:'<i class="fa-solid fa-file-invoice"></i>', title:'請求書作成', docName:'請求書', badge:'INVOICE', badgeClass:'inv',
    prefix:'INV', cntKey:SK_CNT_INV,
    sectionTitle:'請求情報', noLabel:'請求書番号', date1Label:'発行日', date2Label:'お支払い期限', toLabel:'請求先',
    grandLabel:'ご請求金額（税込）',
    bg:'#f5f7fa', border:'#dde2ea', borderLight:'#e8ecf2', accent:'#2251a8', accentLight:'#edf2ff',
    defaultNotes:'・お振込手数料はご負担いただきますようお願いいたします。\n・ご不明な点がございましたらお気軽にお問い合わせください。'
  },
  delivery: {
    logo:'<i class="fa-solid fa-truck-fast"></i>', title:'納品書作成', docName:'納品書', badge:'DELIVERY SLIP', badgeClass:'del',
    prefix:'DEL', cntKey:SK_CNT_DEL,
    sectionTitle:'納品情報', noLabel:'納品書番号', date1Label:'発行日', date2Label:'納品日', toLabel:'納品先',
    grandLabel:'合計（税込）',
    bg:'#f3f7f8', border:'#d8e4e7', borderLight:'#e5eef0', accent:'#1f6878', accentLight:'#eaf4f6',
    defaultNotes:'・上記の通り納品いたしました。内容をご確認の上、万が一不備がございましたらご連絡ください。'
  },
  receipt: {
    logo:'<i class="fa-solid fa-receipt"></i>', title:'領収書作成', docName:'領収書', badge:'RECEIPT', badgeClass:'rcp',
    prefix:'RCP', cntKey:SK_CNT_RCP,
    sectionTitle:'領収情報', noLabel:'領収書番号', date1Label:'領収日', date2Label:'', toLabel:'宛名',
    grandLabel:'領収金額（税込）',
    bg:'#faf6f6', border:'#e8dada', borderLight:'#f2e8e8', accent:'#8c3434', accentLight:'#faefef',
    defaultNotes:'・電子発行のため印紙は不要です（紙印刷で5万円以上の場合は収入印紙を貼付してください）。'
  }
};

// ===== UTILS =====
function g(id){ const el=document.getElementById(id); return el ? el.value.trim() : ''; }
function s(id,v){ const el=document.getElementById(id); if(el) el.value=v; }
function fmt(n){ return '¥'+Math.round(n).toLocaleString('ja-JP'); }
function esc(str){ return String(str).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;'); }
function safeFileName(name){ return name.replace(/[\\/:*?"<>|]/g, '_'); }

function showToast(msg){
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

// ===== CURRENT EDITING STATE =====
function setCurrentDoc(id, name){
  currentDocId   = id;
  currentDocName = name || '';
  const badge    = document.getElementById('editing-badge');
  const textEl   = document.getElementById('editing-badge-text');
  const saveLbl  = document.getElementById('btn-save-label');
  if(id !== null){
    badge.style.display = 'inline-flex';
    textEl.textContent  = currentDocName;
    saveLbl.textContent = '上書き・保存';
  } else {
    badge.style.display = 'none';
    textEl.textContent  = '';
    saveLbl.textContent = '書類を保存';
  }
}

function clearCurrentDoc(){
  setCurrentDoc(null, '');
  showToast('✨ 新規保存モードに切り替えました');
}

function newDocument(){
  if(!confirm('入力内容をクリアして新しい書類を作成しますか？（発行者・口座情報は保持されます）')) return;
  setCurrentDoc(null, '');
  const today = new Date();
  const fd = d => d.toISOString().split('T')[0];
  const future = new Date(today); future.setDate(future.getDate()+30);
  s('doc-date', fd(today));
  s('doc-date2', fd(future));
  assignNextDocNo(docType);
  s('delivery-text', 'ご注文より10日前後');
  ['to-name','to-addr','to-contact','to-email','shop-other-text'].forEach(id=>s(id,''));
  document.getElementById('shop-rakuten').checked = false;
  document.getElementById('shop-yahoo').checked   = false;
  document.getElementById('shop-other').checked   = false;
  s('notes', DOC_CONFIG[docType].defaultNotes);
  items = [];
  nextId = 1;
  addItem('', 1, 0);
  renderListPanel();
  switchTab('edit');
  showToast('✨ 新しい書類を作成しました');
}

// ===== SINGLE DOCUMENT FILE SAVE / LOAD =====
function downloadSnapshotFile(snap){
  const blob = new Blob([JSON.stringify(snap, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeFileName(snap.name || '書類')}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function openDocFromFile(e){
  const file = e.target.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try{
      const data = JSON.parse(reader.result);
      if(!data || !data.fields){
        showToast('⚠️ 有効な書類ファイルではありません');
        return;
      }
      if(!confirm(`「${data.name || file.name}」を呼び出します。\n現在の内容は上書きされます。よろしいですか？`)) return;
      applySnapshot(data);

      const list = getSavedList();
      const existing = data.id ? list.find(item => item.id === data.id) : null;
      if(existing){
        setCurrentDoc(existing.id, data.name || existing.name);
      } else {
        const newId = data.id || Date.now();
        const docName = data.name || file.name.replace(/\.json$/i, '');
        const importedSnap = { ...data, id: newId, name: docName };
        list.push(importedSnap);
        setSavedList(list);
        setCurrentDoc(newId, docName);
      }

      renderListPanel();
      closeListPanel();
      switchTab('edit');
      showToast(`📂 「${currentDocName}」を読み込みました`);
    }catch(err){
      showToast('⚠️ ファイルの読み込みに失敗しました');
    }
  };
  reader.readAsText(file);
  e.target.value = '';
}

// ===== DOC TYPE SWITCH =====
function switchDocType(type){
  if(!DOC_CONFIG[type]) type = 'estimate';
  docType = type;
  localStorage.setItem(SK_DOCTYPE, type);

  const cfg = DOC_CONFIG[type];
  const root = document.documentElement;
  root.style.setProperty('--bg',           cfg.bg);
  root.style.setProperty('--border',       cfg.border);
  root.style.setProperty('--border-light', cfg.borderLight);
  root.style.setProperty('--accent',       cfg.accent);
  root.style.setProperty('--accent-light', cfg.accentLight);

  document.getElementById('app-logo').innerHTML            = cfg.logo;
  document.getElementById('app-title').textContent         = cfg.title;
  document.getElementById('section-doc-title').textContent = cfg.sectionTitle;
  document.getElementById('label-doc-no').textContent      = cfg.noLabel;
  document.getElementById('label-date1').textContent       = cfg.date1Label;
  document.getElementById('label-date2').textContent       = cfg.date2Label;
  document.getElementById('label-to-section').textContent  = cfg.toLabel;

  const noEl = document.getElementById('doc-no');
  if(!noEl.value || isAutoGeneratedNo(noEl.value)){
    noEl.value = peekNextDocNo(type);
  }

  document.getElementById('field-date2').style.display    = type === 'receipt'  ? 'none' : '';
  document.getElementById('field-proviso').style.display  = type === 'receipt'  ? ''     : 'none';
  document.getElementById('field-delivery').style.display = type === 'estimate' ? ''     : 'none';
  document.getElementById('field-payment').style.display  = type === 'delivery' ? 'none' : '';
  document.getElementById('section-shops').style.display  = type === 'estimate' ? ''     : 'none';
  document.getElementById('section-bank').style.display   = type === 'invoice'  ? ''     : 'none';

  const notesEl = document.getElementById('notes');
  const allDefaults = Object.values(DOC_CONFIG).map(c => c.defaultNotes);
  if(!notesEl.value || allDefaults.includes(notesEl.value)){
    notesEl.value = cfg.defaultNotes;
  }
}

// ===== TAX MODE =====
function setTaxMode(mode){
  taxMode = mode;
  localStorage.setItem(SK_TAX, mode);
  document.getElementById('toggle-excl').classList.toggle('active', mode==='excl');
  document.getElementById('toggle-incl').classList.toggle('active', mode==='incl');
  const badge = document.getElementById('tax-mode-badge');
  if(mode==='excl'){
    badge.textContent='税抜入力'; badge.className='tax-mode-badge excl';
    document.getElementById('th-price').textContent    ='単価（税抜）';
    document.getElementById('th-subtotal').textContent ='小計（税抜）';
    document.getElementById('label-subtotal').textContent='小計（税抜）';
    document.getElementById('label-tax').textContent   ='消費税（10%）';
    document.getElementById('label-total').textContent ='合計（税込）';
    document.getElementById('row-tax').style.display   ='flex';
  } else {
    badge.textContent='税込入力'; badge.className='tax-mode-badge incl';
    document.getElementById('th-price').textContent    ='単価（税込）';
    document.getElementById('th-subtotal').textContent ='小計（税込）';
    document.getElementById('label-subtotal').textContent='合計（税込）';
    document.getElementById('label-tax').textContent   ='うち消費税（10%）';
    document.getElementById('label-total').textContent ='合計（税込）';
    document.getElementById('row-tax').style.display   ='flex';
  }
  updateTotals(true);
}

// ===== ITEMS =====
function addItem(name='', qty=1, price=0, animate=false){
  const id = nextId++;
  items.push({id, name, qty, price});
  renderItems(animate ? id : null);
  updateTotals();
}
function removeItem(id){
  items = items.filter(i=>i.id!==id);
  renderItems(); updateTotals(true);
}
function renderItems(newId=null){
  document.getElementById('items-body').innerHTML = items.map(item=>{
    const sub = item.qty * item.price;
    const cls = item.id === newId ? ' class="row-new"' : '';
    return `<tr${cls}>
      <td><input value="${esc(item.name)}" placeholder="商品名・サービス名" oninput="setItem(${item.id},'name',this.value)"></td>
      <td><input type="number" min="0" value="${item.qty}" style="text-align:right" oninput="setItem(${item.id},'qty',+this.value)"></td>
      <td><input type="number" min="0" value="${item.price}" style="text-align:right" oninput="setItem(${item.id},'price',+this.value)"></td>
      <td class="subtotal-cell">${fmt(sub)}</td>
      <td><button type="button" class="del-btn" onclick="removeItem(${item.id})"><i class="fa-solid fa-trash-can"></i></button></td>
    </tr>`;
  }).join('');
}
function setItem(id, key, val){
  const it = items.find(i=>i.id===id);
  if(it){
    it[key]=val;
    const idx = items.indexOf(it);
    const rows = document.getElementById('items-body').rows;
    if(rows[idx]) rows[idx].cells[3].textContent = fmt(it.qty * it.price);
    updateTotals(key !== 'name');
  }
}
function calcTotals(){
  const sumInput = items.reduce((s,i)=>s + i.qty*i.price, 0);
  if(taxMode==='excl'){
    const tax = sumInput * 0.1;
    return { subtotal:sumInput, tax, total:sumInput+tax };
  } else {
    const tax = sumInput * 10/110;
    return { subtotal:sumInput, tax, total:sumInput };
  }
}
function updateTotals(pulse=false){
  const c = calcTotals();
  document.getElementById('sum-subtotal').textContent = fmt(c.subtotal);
  document.getElementById('sum-tax').textContent      = fmt(c.tax);
  const totalEl = document.getElementById('sum-total');
  totalEl.textContent = fmt(c.total);
  if(pulse){
    totalEl.classList.remove('num-pulse');
    void totalEl.offsetWidth;
    totalEl.classList.add('num-pulse');
  }
  document.getElementById('row-subtotal').style.display = taxMode==='incl' ? 'none' : 'flex';
  document.getElementById('row-tax').className = taxMode==='incl' ? 'tax-row inner-tax' : 'tax-row';
}

// ===== HELPERS =====
function getDelivery(){ return g('delivery-text') || 'ご注文より10日前後'; }
function getShops(){
  const s=[];
  if(document.getElementById('shop-rakuten').checked) s.push('楽天ショップ');
  if(document.getElementById('shop-yahoo').checked)   s.push('Yahoo!ショッピング');
  if(document.getElementById('shop-other').checked)   s.push(g('shop-other-text')||'その他');
  return s.join('・');
}

// ===== PERSIST =====
function saveFromInfo(){
  localStorage.setItem(SK_FROM, JSON.stringify({
    name:g('from-name'), addr:g('from-addr'), tel:g('from-tel'), email:g('from-email')
  }));
}
function loadFromInfo(){
  try{
    const d=JSON.parse(localStorage.getItem(SK_FROM)||'{}');
    s('from-name',d.name||''); s('from-addr',d.addr||'');
    s('from-tel',d.tel||'');   s('from-email',d.email||'');
  }catch(e){}
}
['from-name','from-addr','from-tel','from-email'].forEach(id=>{
  document.getElementById(id).addEventListener('input', saveFromInfo);
});
function saveBankInfo(){
  localStorage.setItem(SK_BANK, JSON.stringify({
    name:g('bank-name'), branch:g('bank-branch'),
    type:g('bank-type'), number:g('bank-number'), holder:g('bank-holder')
  }));
}
function loadBankInfo(){
  try{
    const d=JSON.parse(localStorage.getItem(SK_BANK)||'{}');
    s('bank-name',d.name||''); s('bank-branch',d.branch||'');
    if(d.type) s('bank-type',d.type);
    s('bank-number',d.number||''); s('bank-holder',d.holder||'');
  }catch(e){}
}
['bank-name','bank-branch','bank-type','bank-number','bank-holder'].forEach(id=>{
  document.getElementById(id).addEventListener('input', saveBankInfo);
});
function saveInvoiceNo(){ localStorage.setItem(SK_INVOICE, g('invoice-no')); }
function loadInvoiceNo(){ const v=localStorage.getItem(SK_INVOICE); if(v) s('invoice-no',v); }
document.getElementById('invoice-no').addEventListener('input', saveInvoiceNo);

// ===== ISSUER PROFILE BACKUP / RESTORE =====
function exportIssuerProfile(){
  const profile = {
    type: 'issuer_profile',
    invoiceNo: g('invoice-no'),
    from: {
      name: g('from-name'),
      addr: g('from-addr'),
      tel: g('from-tel'),
      email: g('from-email')
    },
    bank: {
      name: g('bank-name'),
      branch: g('bank-branch'),
      type: g('bank-type'),
      number: g('bank-number'),
      holder: g('bank-holder')
    }
  };
  const blob = new Blob([JSON.stringify(profile, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `発行者情報_${safeFileName(g('from-name') || 'backup')}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('💾 発行者情報をPCに保存しました');
}

function importIssuerProfile(e){
  const file = e.target.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try{
      const d = JSON.parse(reader.result);
      if(d.type !== 'issuer_profile'){
        showToast('⚠️ 発行者情報ファイルではありません');
        return;
      }
      if(d.invoiceNo !== undefined){ s('invoice-no', d.invoiceNo); saveInvoiceNo(); }
      if(d.from){
        s('from-name', d.from.name || '');
        s('from-addr', d.from.addr || '');
        s('from-tel', d.from.tel || '');
        s('from-email', d.from.email || '');
        saveFromInfo();
      }
      if(d.bank){
        s('bank-name', d.bank.name || '');
        s('bank-branch', d.bank.branch || '');
        if(d.bank.type) s('bank-type', d.bank.type);
        s('bank-number', d.bank.number || '');
        s('bank-holder', d.bank.holder || '');
        saveBankInfo();
      }
      showToast('📂 発行者情報を読み込みました');
    }catch(err){
      showToast('⚠️ 読み込みに失敗しました');
    }
  };
  reader.readAsText(file);
  e.target.value = '';
}

// ===== AUTO NUMBER =====
function getYear(){ return new Date().getFullYear(); }

function peekNextDocNo(type){
  const cfg = DOC_CONFIG[type] || DOC_CONFIG.estimate;
  const year = getYear();
  let stored = {};
  try{ stored = JSON.parse(localStorage.getItem(cfg.cntKey)||'{}'); }catch(e){}
  if(stored.year !== year){ stored = {year, seq:0}; }
  const nextSeq = (stored.seq||0) + 1;
  return `${cfg.prefix}-${year}-${String(nextSeq).padStart(3,'0')}`;
}

function consumeDocNo(type){
  const cfg = DOC_CONFIG[type] || DOC_CONFIG.estimate;
  const year = getYear();
  let stored = {};
  try{ stored = JSON.parse(localStorage.getItem(cfg.cntKey)||'{}'); }catch(e){}
  if(stored.year !== year){ stored = {year, seq:0}; }
  stored.seq = (stored.seq||0) + 1;
  localStorage.setItem(cfg.cntKey, JSON.stringify(stored));
}

function isAutoGeneratedNo(val){
  return /^(EST|INV|DEL|RCP)-\d{4}-\d{3,}$/.test(val);
}

function buildDefaultSaveName(){
  const cfg    = DOC_CONFIG[docType] || DOC_CONFIG.estimate;
  const no     = g('doc-no');
  const toName = g('to-name').replace(/\s*(御中|様|殿|先生)\s*$/, '').trim();
  const parts  = [no, toName, cfg.docName].filter(Boolean);
  return parts.join(' ');
}

// ===== SAVED LIST =====
function getSavedList(){
  try{ return JSON.parse(localStorage.getItem(SK_LIST)||'[]'); }catch(e){ return []; }
}
function setSavedList(list){ localStorage.setItem(SK_LIST, JSON.stringify(list)); }

function collectSnapshot(name, existingId = null){
  return {
    id: existingId || Date.now(),
    name: name,
    savedAt: new Date().toISOString(),
    docType,
    taxMode,
    items: JSON.parse(JSON.stringify(items)),
    fields:{
      'doc-no': g('doc-no'),
      'doc-date': g('doc-date'),
      'doc-date2': g('doc-date2'),
      'receipt-proviso': g('receipt-proviso'),
      'invoice-no': g('invoice-no'),
      'delivery-text': g('delivery-text'),
      'payment': g('payment'),
      'from-name': g('from-name'),
      'from-addr': g('from-addr'),
      'from-tel': g('from-tel'),
      'from-email': g('from-email'),
      'to-name': g('to-name'),
      'to-addr': g('to-addr'),
      'to-contact': g('to-contact'),
      'to-email': g('to-email'),
      'bank-name': g('bank-name'),
      'bank-branch': g('bank-branch'),
      'bank-type': g('bank-type'),
      'bank-number': g('bank-number'),
      'bank-holder': g('bank-holder'),
      'notes': g('notes'),
      'shop-rakuten': document.getElementById('shop-rakuten').checked,
      'shop-yahoo': document.getElementById('shop-yahoo').checked,
      'shop-other': document.getElementById('shop-other').checked,
      'shop-other-text': g('shop-other-text'),
    }
  };
}

function applySnapshot(snap){
  const t = DOC_CONFIG[snap.docType] ? snap.docType : 'estimate';
  switchDocType(t);
  document.getElementById('doc-type').value = t;

  const f = snap.fields||{};
  ['doc-no','doc-date','doc-date2','receipt-proviso','invoice-no','delivery-text','payment',
   'from-name','from-addr','from-tel','from-email',
   'to-name','to-addr','to-contact','to-email',
   'bank-name','bank-branch','bank-type','bank-number','bank-holder',
   'notes','shop-other-text'
  ].forEach(id=>{ if(f[id]!==undefined) s(id, f[id]); });

  if(f['shop-rakuten']!==undefined) document.getElementById('shop-rakuten').checked = f['shop-rakuten'];
  if(f['shop-yahoo']!==undefined)   document.getElementById('shop-yahoo').checked   = f['shop-yahoo'];
  if(f['shop-other']!==undefined)   document.getElementById('shop-other').checked   = f['shop-other'];

  items  = snap.items ? snap.items.map(i=>({...i})) : [];
  nextId = items.length ? Math.max(...items.map(i=>i.id))+1 : 1;
  setTaxMode(snap.taxMode||'excl');
  renderItems(); updateTotals();
}

function renderListPanel(){
  const list = getSavedList();
  const body = document.getElementById('list-panel-body');
  const badge = document.getElementById('list-count-badge');
  const query = (document.getElementById('list-search-input')?.value || '').trim().toLowerCase();

  if(list.length > 0){
    badge.style.display = '';
    badge.textContent = list.length;
  } else {
    badge.style.display = 'none';
  }

  const sorted = [...list].sort((a,b) => new Date(b.savedAt) - new Date(a.savedAt));
  const filtered = sorted.filter(snap=>{
    if(!query) return true;
    const target = [snap.name, snap.fields?.['to-name'], snap.fields?.['doc-no']].filter(Boolean).join(' ').toLowerCase();
    return target.includes(query);
  });

  if(filtered.length === 0){
    body.innerHTML = `<div class="list-panel-empty"><span>📄</span>${query ? '一致する書類が見つかりません' : '保存済みの書類はありません'}</div>`;
    return;
  }

  body.innerHTML = filtered.map(snap=>{
    const dt = new Date(snap.savedAt);
    const dateStr = `${dt.getFullYear()}/${String(dt.getMonth()+1).padStart(2,'0')}/${String(dt.getDate()).padStart(2,'0')} ${String(dt.getHours()).padStart(2,'0')}:${String(dt.getMinutes()).padStart(2,'0')}`;
    const cfg = DOC_CONFIG[snap.docType] || DOC_CONFIG.estimate;
    const total = snap.items ? snap.items.reduce((s,i)=>s+i.qty*i.price,0) : 0;
    const totalStr = '¥'+Math.round(snap.taxMode==='excl' ? total*1.1 : total).toLocaleString('ja-JP');
    const isActive = snap.id === currentDocId;
    return `<div class="saved-card ${isActive ? 'active-doc' : ''}" onclick="loadSnapshot(${snap.id})">
      <div class="saved-card-top">
        <div class="saved-card-name" title="${esc(snap.name)}">${isActive ? '📝 ' : ''}${esc(snap.name)}</div>
        <button type="button" class="saved-card-btn" onclick="event.stopPropagation();downloadSavedById(${snap.id})" title="PCにファイル保存"><i class="fa-solid fa-download"></i></button>
        <button type="button" class="saved-card-btn del" onclick="event.stopPropagation();deleteSnapshot(${snap.id})" title="削除"><i class="fa-solid fa-xmark"></i></button>
      </div>
      <div class="saved-card-meta">
        <span class="saved-card-badge ${cfg.badgeClass}">${cfg.docName}</span>
        <span>更新: ${dateStr}</span>
        <span style="margin-left:auto;font-weight:600;color:var(--text)">${totalStr}</span>
      </div>
    </div>`;
  }).join('');
}

function downloadSavedById(id){
  const snap = getSavedList().find(s=>s.id===id);
  if(snap){
    downloadSnapshotFile(snap);
    showToast(`⬇ 「${snap.name}.json」を保存しました`);
  }
}

function loadSnapshot(id){
  const list = getSavedList();
  const snap = list.find(s=>s.id===id);
  if(!snap) return;
  if(!confirm(`「${snap.name}」を読み込みます。\n現在の内容は上書きされます。よろしいですか？`)) return;
  applySnapshot(snap);
  setCurrentDoc(snap.id, snap.name);
  renderListPanel();
  closeListPanel();
  switchTab('edit');
  showToast(`📋 「${snap.name}」を呼び出しました`);
}

function deleteSnapshot(id){
  const list = getSavedList();
  const snap = list.find(s=>s.id===id);
  if(!snap) return;
  if(!confirm(`「${snap.name}」をリストから削除しますか？`)) return;
  setSavedList(list.filter(s=>s.id!==id));
  if(currentDocId === id){
    setCurrentDoc(null, '');
  }
  renderListPanel();
  showToast('🗑 リストから削除しました');
}

function assignNextDocNo(type){
  s('doc-no', peekNextDocNo(type));
}

// ===== LIST PANEL OPEN/CLOSE =====
function openListPanel(){
  renderListPanel();
  document.getElementById('list-panel').classList.add('open');
  document.getElementById('overlay').classList.add('show');
  setTimeout(()=>document.getElementById('list-search-input').focus(), 200);
}
function closeListPanel(){
  document.getElementById('list-panel').classList.remove('open');
  document.getElementById('overlay').classList.remove('show');
}

// ===== SAVE MODAL =====
function openSaveModal(){
  const modeGroup = document.getElementById('save-mode-group');
  const nameInput = document.getElementById('save-name-input');

  if(currentDocId !== null){
    modeGroup.style.display = 'flex';
    document.querySelector('input[name="save-mode"][value="overwrite"]').checked = true;
    document.getElementById('overwrite-target-label').textContent = `対象：「${currentDocName}」を最新に更新`;
    nameInput.value = currentDocName || buildDefaultSaveName();
  } else {
    modeGroup.style.display = 'none';
    nameInput.value = buildDefaultSaveName();
  }

  document.getElementById('save-modal').classList.add('show');
  setTimeout(()=>nameInput.select(), 100);
}

function onSaveModeChange(){
  const mode = document.querySelector('input[name="save-mode"]:checked')?.value;
  const nameInput = document.getElementById('save-name-input');
  if(mode === 'overwrite'){
    nameInput.value = currentDocName || buildDefaultSaveName();
  } else {
    const nextNo = peekNextDocNo(docType);
    const cfg    = DOC_CONFIG[docType] || DOC_CONFIG.estimate;
    const toName = g('to-name').replace(/\s*(御中|様|殿|先生)\s*$/, '').trim();
    nameInput.value = [nextNo, toName, cfg.docName].filter(Boolean).join(' ');
  }
}

function closeSaveModal(){
  document.getElementById('save-modal').classList.remove('show');
}

function confirmSave(){
  const name = document.getElementById('save-name-input').value.trim();
  if(!name){ showToast('⚠️ 書類名を入力してください'); return; }

  const isOverwrite = currentDocId !== null &&
    document.querySelector('input[name="save-mode"][value="overwrite"]')?.value === 'overwrite';

  const list = getSavedList();
  let snap;

  if(isOverwrite){
    snap = collectSnapshot(name, currentDocId);
    const idx = list.findIndex(item => item.id === currentDocId);
    if(idx !== -1){
      list[idx] = snap;
    } else {
      list.push(snap);
    }
    setSavedList(list);
    setCurrentDoc(snap.id, name);
  } else {
    const currentNo = g('doc-no');
    const expectedNo = peekNextDocNo(docType);
    if(currentNo === expectedNo){
      consumeDocNo(docType);
    } else if(currentDocId !== null){
      const newNo = peekNextDocNo(docType);
      s('doc-no', newNo);
      consumeDocNo(docType);
    }

    snap = collectSnapshot(name);
    list.push(snap);
    setSavedList(list);
    setCurrentDoc(snap.id, name);
  }

  const toPC = document.getElementById('save-to-pc-check').checked;
  if(toPC){
    downloadSnapshotFile(snap);
  }

  closeSaveModal();
  renderListPanel();

  const actionLabel = isOverwrite ? '上書き保存' : '新規保存';
  showToast(toPC ? `💾 「${name}」を${actionLabel}＋PCダウンロードしました` : `💾 「${name}」を${actionLabel}しました`);
}

document.addEventListener('DOMContentLoaded',()=>{
  document.getElementById('save-name-input').addEventListener('keydown', e=>{
    if(e.key==='Enter') confirmSave();
    if(e.key==='Escape') closeSaveModal();
  });
  document.getElementById('save-modal').addEventListener('click', e=>{
    if(e.target===document.getElementById('save-modal')) closeSaveModal();
  });
});

// ===== PREVIEW =====
function buildPreview(){
  const c = calcTotals();
  const cfg = DOC_CONFIG[docType] || DOC_CONFIG.estimate;
  const priceHeader    = taxMode==='excl' ? '単価（税抜）' : '単価（税込）';
  const subtotalHeader = taxMode==='excl' ? '小計（税抜）' : '小計（税込）';

  const validItems = items.filter(i => i.name || i.price > 0);
  const itemRows = validItems.length
    ? validItems.map(i=>`<tr>
        <td>${esc(i.name)||'—'}</td>
        <td style="text-align:right">${i.qty.toLocaleString('ja-JP')}</td>
        <td style="text-align:right">${fmt(i.price)}</td>
        <td style="text-align:right">${fmt(i.qty*i.price)}</td>
      </tr>`).join('')
    : `<tr><td colspan="4" style="text-align:center;color:#a09e9a;padding:1.5rem">品目がありません</td></tr>`;

  const totalsHTML = taxMode==='excl'
    ? `<div class="p-total-row"><span>小計（税抜）</span><span>${fmt(c.subtotal)}</span></div>
       <div class="p-total-row"><span>消費税（10%）</span><span>${fmt(c.tax)}</span></div>
       <div class="p-total-grand"><span>${cfg.grandLabel}</span><span class="p-grand-num">${fmt(c.total)}</span></div>`
    : `<div class="p-total-row" style="font-style:italic"><span>うち消費税（10%）</span><span>${fmt(c.tax)}</span></div>
       <div class="p-total-grand"><span>${cfg.grandLabel}</span><span class="p-grand-num">${fmt(c.total)}</span></div>`;

  function pinfo(label, val){ return val ? `<div class="p-info-item"><label>${label}</label><div>${val}</div></div>` : ''; }

  let infoHTML = '';
  if(docType === 'estimate'){
    infoHTML = `<div class="p-info-row">
      ${pinfo('お支払い方法', esc(g('payment')))}
      ${pinfo('ご購入方法',   esc(getShops()))}
      ${pinfo('納期',         esc(getDelivery()))}
    </div>`;
  } else if(docType === 'invoice'){
    const itemsHtml = [
      pinfo('お支払い方法',  esc(g('payment'))),
      pinfo('お支払い期限',  esc(g('doc-date2'))),
      pinfo('インボイス番号', esc(g('invoice-no'))),
    ].filter(Boolean).join('');
    infoHTML = itemsHtml ? `<div class="p-info-row">${itemsHtml}</div>` : '';
  } else if(docType === 'delivery'){
    const itemsHtml = [
      pinfo('納品日',        esc(g('doc-date2'))),
      pinfo('インボイス番号', esc(g('invoice-no'))),
    ].filter(Boolean).join('');
    infoHTML = itemsHtml ? `<div class="p-info-row">${itemsHtml}</div>` : '';
  } else if(docType === 'receipt'){
    const proviso = g('receipt-proviso') || 'お品代として';
    infoHTML = `<div class="p-receipt-box">
      <div>
        <div class="p-receipt-proviso">但し、${esc(proviso)}</div>
        <div class="p-receipt-sub">上記正に領収いたしました。（お支払い方法：${esc(g('payment'))}）</div>
      </div>
      <div class="p-stamp-box">収入<br>印紙</div>
    </div>`;
  }

  const bName=g('bank-name'), bBranch=g('bank-branch'), bType=g('bank-type'), bNum=g('bank-number'), bHolder=g('bank-holder');
  const bankHTML = docType === 'invoice' && (bName||bBranch||bNum||bHolder) ? `
    <div class="p-bank-box">
      <div class="p-bank-title">振込先口座</div>
      <div class="p-bank-grid">
        ${bName   ?`<div class="p-bank-item"><label>銀行名</label><div>${esc(bName)}</div></div>`:''}
        ${bBranch ?`<div class="p-bank-item"><label>支店名</label><div>${esc(bBranch)}</div></div>`:''}
        ${bType   ?`<div class="p-bank-item"><label>口座種別</label><div>${esc(bType)}</div></div>`:''}
        ${bNum    ?`<div class="p-bank-item"><label>口座番号</label><div>${esc(bNum)}</div></div>`:''}
        ${bHolder ?`<div class="p-bank-item"><label>口座名義</label><div>${esc(bHolder)}</div></div>`:''}
      </div>
    </div>` : '';

  let metaHTML = '';
  if(docType === 'estimate'){
    metaHTML = `${g('doc-date')?`発行日：${esc(g('doc-date'))}<br>`:''}${g('doc-date2')?`有効期限：${esc(g('doc-date2'))}<br>`:''}${g('invoice-no')?`インボイス番号：${esc(g('invoice-no'))}`:''}`;
  } else if(docType === 'invoice'){
    metaHTML = `${g('doc-date')?`発行日：${esc(g('doc-date'))}<br>`:''}`;
  } else if(docType === 'delivery'){
    metaHTML = `${g('doc-date')?`発行日：${esc(g('doc-date'))}<br>`:''}`;
  } else if(docType === 'receipt'){
    metaHTML = `${g('doc-date')?`領収日：${esc(g('doc-date'))}<br>`:''}${g('invoice-no')?`インボイス番号：${esc(g('invoice-no'))}`:''}`;
  }

  document.getElementById('pane-preview-content').innerHTML=`
    <div class="p-wrap">
      <div class="p-header">
        <div>
          <div class="p-badge" style="background:${cfg.accentLight};color:${cfg.accent}">${cfg.badge}</div>
          <div class="p-title">${cfg.docName}</div>
          <div class="p-no">No. ${esc(g('doc-no'))}</div>
        </div>
        <div class="p-meta">${metaHTML}</div>
      </div>
      <hr class="p-divider">
      <div class="p-parties">
        <div>
          <div class="p-party-label">${cfg.toLabel}</div>
          <div class="p-name">${esc(g('to-name'))||'—'}</div>
          ${g('to-addr')    ?`<div class="p-sub">${esc(g('to-addr'))}</div>`:''}
          ${g('to-contact') ?`<div class="p-sub">${esc(g('to-contact'))}</div>`:''}
          ${g('to-email')   ?`<div class="p-sub">${esc(g('to-email'))}</div>`:''}
        </div>
        <div>
          <div class="p-party-label">発行者</div>
          <div class="p-name">${esc(g('from-name'))||'—'}</div>
          ${g('from-addr')  ?`<div class="p-sub">${esc(g('from-addr'))}</div>`:''}
          ${g('from-tel')   ?`<div class="p-sub">TEL: ${esc(g('from-tel'))}</div>`:''}
          ${g('from-email') ?`<div class="p-sub">${esc(g('from-email'))}</div>`:''}
        </div>
      </div>
      ${infoHTML}
      <table class="p-table">
        <thead><tr>
          <th>商品名・サービス名</th>
          <th style="text-align:right">数量</th>
          <th style="text-align:right">${priceHeader}</th>
          <th style="text-align:right">${subtotalHeader}</th>
        </tr></thead>
        <tbody>${itemRows}</tbody>
      </table>
      <div class="p-totals">${totalsHTML}</div>
      ${bankHTML}
      ${g('notes')?`<div class="p-notes-box"><strong>備考</strong>${esc(g('notes'))}</div>`:''}
    </div>`;
}

// ===== TABS =====
function switchTab(tab){
  document.getElementById('tab-edit').classList.toggle('active', tab==='edit');
  document.getElementById('tab-preview').classList.toggle('active', tab==='preview');
  document.getElementById('pane-edit').style.display    = tab==='edit'    ? 'block':'none';
  document.getElementById('pane-preview').style.display = tab==='preview' ? 'block':'none';
  if(tab==='preview') buildPreview();
}

// ===== PRINT / PDF (A4縦1枚固定) =====
function printPDF(){
  buildPreview();
  const content = document.getElementById('pane-preview-content').innerHTML;
  const cfg     = DOC_CONFIG[docType] || DOC_CONFIG.estimate;

  const win = window.open('', '_blank', 'width=820,height=1050');
  if(!win){ showToast('⚠️ ポップアップを許可してください'); return; }
  win.document.write(`<!DOCTYPE html>
<html lang="ja"><head><meta charset="UTF-8"><title>${cfg.docName}</title>
<style>
  @page {
    size: A4 portrait;
    margin: 10mm;
  }
  *{box-sizing:border-box;margin:0;padding:0}
  :root{--bg:${cfg.bg};--border:${cfg.border};--border-light:${cfg.borderLight};--text:#1a1916;--text-sub:#6b6860;--text-hint:#a09e9a;--accent:${cfg.accent};--accent-light:${cfg.accentLight};--radius:6px;}
  html, body{
    width:100%;
    font-family:'Hiragino Kaku Gothic ProN','Hiragino Sans','Meiryo',sans-serif;
    background:#fff;
    color:var(--text);
    font-size:12px;
    padding:0;
    margin:0;
    -webkit-print-color-adjust:exact;
    print-color-adjust:exact;
  }
  #sheet{
    width:100%;
    page-break-inside:avoid;
    break-inside:avoid;
  }
  .p-wrap{padding:6px 10px;font-size:12px;line-height:1.55}
  .p-header{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:0.9rem}
  .p-badge{display:inline-block;font-size:10px;padding:2px 8px;border-radius:20px;background:var(--accent-light);color:var(--accent);font-weight:600;letter-spacing:0.08em;margin-bottom:4px}
  .p-title{font-size:23px;font-weight:700;letter-spacing:-0.02em;line-height:1.1}
  .p-no{font-size:11px;color:var(--text-sub);margin-top:4px}
  .p-meta{font-size:11px;color:var(--text-sub);text-align:right;line-height:1.7}
  .p-divider{border:none;border-top:1px solid var(--border-light);margin:0.8rem 0}
  .p-parties{display:grid;grid-template-columns:1fr 1fr;gap:1.5rem;margin-bottom:0.9rem}
  .p-party-label{font-size:9px;font-weight:600;color:var(--text-hint);letter-spacing:0.1em;text-transform:uppercase;margin-bottom:2px}
  .p-name{font-size:14px;font-weight:600}
  .p-sub{font-size:11px;color:var(--text-sub);margin-top:1px;line-height:1.45}
  .p-info-row{display:grid;grid-template-columns:repeat(3,1fr);gap:0.75rem;padding:0.65rem 0.85rem;background:var(--bg);border-radius:6px;margin-bottom:0.9rem}
  .p-info-item label{font-size:9px;font-weight:600;color:var(--text-hint);letter-spacing:0.08em;text-transform:uppercase}
  .p-info-item div{font-size:12px;margin-top:1px}
  .p-bank-box{padding:0.65rem 0.9rem;background:#edf2ff;border:1px solid #b0c4f5;border-radius:6px;margin-top:0.85rem}
  .p-bank-title{font-size:9px;font-weight:700;color:#2251a8;letter-spacing:0.1em;text-transform:uppercase;margin-bottom:4px}
  .p-bank-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:0.35rem 0.85rem}
  .p-bank-item label{font-size:9px;color:#6280c0;font-weight:600;letter-spacing:0.05em}
  .p-bank-item div{font-size:11.5px;color:#1a1916;margin-top:1px;font-weight:500}
  .p-receipt-box{display:flex;justify-content:space-between;align-items:center;gap:1rem;padding:0.8rem 1rem;background:#faefef;border:1px solid #e6c5c5;border-radius:6px;margin-bottom:0.9rem}
  .p-receipt-proviso{font-size:13px;font-weight:600;color:#1a1916}
  .p-receipt-sub{font-size:11px;color:#6b6860;margin-top:2px}
  .p-stamp-box{width:60px;height:72px;border:1px dashed #b58d8d;border-radius:4px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:9px;color:#9e7373;line-height:1.35;flex-shrink:0;background:#fff}
  .p-table{width:100%;border-collapse:collapse;margin-bottom:0}
  .p-table th{font-size:10px;color:var(--text-sub);padding:5px 8px;border-bottom:1px solid var(--border);font-weight:600;letter-spacing:0.05em;background:var(--bg)}
  .p-table th:not(:first-child){text-align:right}
  .p-table td{font-size:11.5px;padding:6px 8px;border-bottom:1px solid var(--border-light)}
  .p-table td:not(:first-child){text-align:right;font-variant-numeric:tabular-nums}
  .p-totals{padding:0.65rem 0.85rem;background:var(--bg);border-radius:0 0 var(--radius) var(--radius)}
  .p-total-row{display:flex;justify-content:space-between;padding:2px 0;font-size:11.5px;color:var(--text-sub)}
  .p-total-grand{display:flex;justify-content:space-between;align-items:baseline;font-size:14px;font-weight:700;color:var(--text);padding-top:5px;margin-top:4px;border-top:1px solid var(--border)}
  .p-grand-num{font-size:17px}
  .p-notes-box{margin-top:0.85rem;padding:0.65rem 0.85rem;background:var(--bg);border-radius:6px;font-size:10.5px;color:var(--text-sub);white-space:pre-wrap;line-height:1.5}
  .p-notes-box strong{display:block;font-size:9px;letter-spacing:0.1em;text-transform:uppercase;color:var(--text-hint);margin-bottom:2px}
</style></head>
<body><div id="sheet">${content}</div>
<script>
window.onload = function(){
  var sheet = document.getElementById('sheet');
  var maxA4HeightPx = 1020;
  var actualHeight = sheet.scrollHeight;
  if(actualHeight > maxA4HeightPx){
    var scale = maxA4HeightPx / actualHeight;
    sheet.style.zoom = scale;
  }
  setTimeout(function(){
    window.print();
    window.close();
  }, 350);
};
<\/script>
</body></html>`);
  win.document.close();
}

// ===== INIT =====
const today = new Date();
const fd = d => d.toISOString().split('T')[0];
const future = new Date(today); future.setDate(future.getDate()+30);
document.getElementById('doc-date').value  = fd(today);
document.getElementById('doc-date2').value = fd(future);

loadFromInfo();
loadBankInfo();
loadInvoiceNo();

const savedDocType = localStorage.getItem(SK_DOCTYPE) || 'estimate';
document.getElementById('doc-type').value = DOC_CONFIG[savedDocType] ? savedDocType : 'estimate';
switchDocType(document.getElementById('doc-type').value);

const savedTax = localStorage.getItem(SK_TAX);
if(savedTax) setTaxMode(savedTax);

addItem('', 1, 0);
renderListPanel();
