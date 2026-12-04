// Drag-and-drop editor for "who pays whom" in the admin payments tab.
// Drag a name from "Gönderecekler" onto someone in "Alacaklılar" to create a payment;
// drag a payment chip onto another receiver to move it, or back to "Gönderecekler" to remove it.
// Works with mouse, touch and pen (pointer events). Tap a name, then tap a receiver, does the same.

let extraSenders = new Set(), extraReceivers = new Set(), picked = null;

function balancesOf(w, p) {
  const need = {}, out = {}, inn = {};
  p.balances.forEach(b => need[b.id] = b.share - b.paid);
  w.manualTransfers.forEach(t => { if (!validTransfer(t)) return; out[t.from] = (out[t.from] || 0) + t.cents; inn[t.to] = (inn[t.to] || 0) + t.cents });
  // Positive: still has to send. Negative: still has to receive.
  const left = id => (need[id] || 0) - ((out[id] || 0) - (inn[id] || 0));
  return { need, left };
}

function manualTransfersUI(w, p) {
  const { need, left } = balancesOf(w, p);
  const senders = [...new Set([...Object.keys(need).filter(id => need[id] > 0), ...w.manualTransfers.map(t => t.from).filter(Boolean), ...extraSenders])].filter(player);
  const receivers = [...new Set([...Object.keys(need).filter(id => need[id] < 0), ...w.manualTransfers.map(t => t.to).filter(Boolean), ...extraReceivers])].filter(player);
  const byName = (a, b) => player(a).name.localeCompare(player(b).name, 'tr');
  senders.sort(byName); receivers.sort(byName);
  const others = side => state.players.filter(pl => !pl.archived && !side.includes(pl.id)).sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  const remainLabel = (n, sending) => {
    const v = sending ? n : -n;
    if (v === 0) return '<small class="dz-ok">Tamam</small>';
    return v > 0 ? `<small>${sending ? 'Gönderecek' : 'Alacak'} ${money(v)}</small>` : `<small class="warn">${money(-v)} fazla</small>`;
  };
  const chip = (t, i) => `<div class="pay-chip${t.done ? ' is-done' : ''}" data-transfer="${i}">
      <button type="button" class="drag-handle" data-drag="transfer" data-index="${i}" aria-label="${esc(player(t.from)?.name || 'Oyuncu')} ödemesini taşı" aria-pressed="${picked?.kind === 'transfer' && picked.index === i}">${esc(player(t.from)?.name || 'Oyuncu seç')}</button>
      <label class="chip-amount"><span class="visually-hidden">Tutar (€)</span><input type="number" min="0" max="100000" step=".01" inputmode="decimal" value="${t.cents ? t.cents / 100 : ''}" placeholder="0" onchange="setTransfer(${i},'cents',this.value)"><span aria-hidden="true">€</span></label>
      <label class="chip-done" title="Ödendi"><input type="checkbox" ${t.done ? 'checked' : ''} onchange="settlePayment(${i},this.checked)"><span>Ödendi</span></label>
      <button type="button" class="chip-remove" aria-label="Ödemeyi sil" onclick="removeTransfer(${i})">×</button>
    </div>`;
  const gaps = p.gaps.length
    ? `<div class="callout warn-box" role="status"><b>Bu plan hesapları tam kapatmıyor.</b><ul>${p.gaps.map(g => `<li>${esc(player(g.id)?.name || 'Bilinmeyen oyuncu')}: ${gapText(g, need)}</li>`).join('')}</ul><small>Bilerek böyle yaptıysan sorun değil; plan olduğu gibi kaydedilir.</small></div>`
    : `<div class="callout ok-box" role="status">Plan hesapları kapatıyor: herkes payını ödemiş oluyor.</div>`;
  return `<div class="row between section-head"><h2>Kim kime gönderecek?</h2><span class="rating">Elle düzenlendi</span></div>
  <p>“Gönderecekler”den bir ismi sürükleyip “Alacaklılar”daki kişinin üstüne bırak. Ödemeyi başka birine taşımak için sürükle, silmek için “Gönderecekler”e geri bırak. Sürükleyemiyorsan önce isme, sonra alacak kişiye dokun.</p>
  <div class="dnd-board${picked ? ' is-picking' : ''}">
    <section class="dz-col" data-drop="senders" aria-label="Gönderecekler">
      <h3>Gönderecekler</h3>
      ${senders.map(id => `<button type="button" class="person-chip" data-drag="sender" data-id="${esc(id)}" aria-pressed="${picked?.kind === 'sender' && picked.id === id}"><span class="chip-name">${esc(player(id).name)}</span>${remainLabel(left(id), true)}</button>`).join('') || '<p class="dz-empty">Gönderecek kimse yok.</p>'}
      <label class="dz-add"><span class="visually-hidden">Gönderecek oyuncu ekle</span><select onchange="if(this.value){extraSenders.add(this.value);render()}"><option value="">Oyuncu ekle</option>${others(senders).map(pl => `<option value="${esc(pl.id)}">${esc(pl.name)}</option>`).join('')}</select></label>
    </section>
    <div class="dz-arrow" aria-hidden="true">→</div>
    <section class="dz-col" aria-label="Alacaklılar">
      <h3>Alacaklılar</h3>
      ${receivers.map(id => `<div class="receiver" data-drop="receiver" data-id="${esc(id)}" ${picked ? `role="button" tabindex="0" aria-label="${esc(player(id).name)} alsın"` : ''}>
        <div class="receiver-head"><b>${esc(player(id).name)}</b>${remainLabel(left(id), false)}</div>
        <div class="receiver-list">${w.manualTransfers.map((t, i) => t.to === id ? chip(t, i) : '').join('') || '<span class="drop-hint">Buraya bırak</span>'}</div>
      </div>`).join('') || '<p class="dz-empty">Alacak kimse yok.</p>'}
      <label class="dz-add"><span class="visually-hidden">Alacak oyuncu ekle</span><select onchange="if(this.value){extraReceivers.add(this.value);render()}"><option value="">Oyuncu ekle</option>${others(receivers).map(pl => `<option value="${esc(pl.id)}">${esc(pl.name)}</option>`).join('')}</select></label>
    </section>
  </div>
  ${w.manualTransfers.some(t => !t.to || !t.from) ? `<p class="warn">Alanı ya da göndereni olmayan ${w.manualTransfers.filter(t => !t.to || !t.from).length} satır var; kaydedilmez.</p>` : ''}
  ${gaps}
  <details class="wa-preview" open><summary>WhatsApp mesajındaki ödeme kısmı</summary><pre>${esc(paymentMessage(w).join('\n').trim())}</pre><small>Ödemeleri sürükledikçe bu kısım güncellenir. “WhatsApp mesajını hazırla” her zaman son hâli kullanır.</small></details>
  <div class="row transfer-tools"><button onclick="autoTransfers()">Otomatik plana dön</button></div>`;
}

// Plain words for an open balance: a payer who still owes, or a receiver who got too much, and so on.
function gapText(g, need) {
  const owes = (need[g.id] || 0) > 0, amount = money(Math.abs(g.n));
  if (g.n > 0) return owes ? `${amount} daha göndermesi gerekiyor` : `${amount} fazla alıyor`;
  return owes ? `${amount} fazla gönderiyor` : `${amount} daha alması gerekiyor`;
}

// --- plan changes ---
function assignTransfer(from, to) {
  if (!from || !to || from === to) { toast('Kişi kendine ödeme yapamaz.'); return }
  const w = week(), p = paymentPlan(w), { left } = balancesOf(w, p);
  const owes = Math.max(0, left(from)), due = Math.max(0, -left(to));
  const cents = owes && due ? Math.min(owes, due) : Math.max(owes, due);
  const same = w.manualTransfers.find(t => t.from === from && t.to === to);
  if (same) same.cents = (same.cents || 0) + cents; else w.manualTransfers.push({ from, to, cents, done: false });
  save(); render();
  toast(`${player(from).name} → ${player(to).name}${cents ? ': ' + money(cents) : '. Tutarı yaz.'}`);
}
function moveTransfer(index, to) {
  const w = week(), t = w.manualTransfers[index];
  if (!t || t.to === to) return;
  if (t.from === to) { toast('Kişi kendine ödeme yapamaz.'); return }
  const same = w.manualTransfers.find((x, j) => j !== index && x.from === t.from && x.to === to);
  if (same) { same.cents = (same.cents || 0) + (t.cents || 0); w.manualTransfers.splice(index, 1) } else t.to = to;
  save(); render();
  toast(`Ödeme taşındı: ${player(t.from).name} → ${player(to).name}`);
}
function dropOn(source, target) {
  if (!target) return;
  if (target.kind === 'receiver') {
    if (source.kind === 'sender') assignTransfer(source.id, target.id);
    else moveTransfer(source.index, target.id);
  } else if (target.kind === 'senders' && source.kind === 'transfer') removeTransfer(source.index);
}

// --- pointer dragging (mouse, touch, pen) ---
let drag = null, suppressClickUntil = 0;
document.addEventListener('click', e => { if (Date.now() < suppressClickUntil) { e.stopPropagation(); e.preventDefault() } }, { capture: true });
const dropTargetAt = (x, y) => {
  const el = document.elementFromPoint(x, y)?.closest('[data-drop]');
  return el ? { el, kind: el.dataset.drop, id: el.dataset.id } : null;
};
const sourceOf = el => el.dataset.drag === 'sender' ? { kind: 'sender', id: el.dataset.id } : { kind: 'transfer', index: +el.dataset.index };

document.addEventListener('pointerdown', e => {
  const el = e.target.closest('[data-drag]');
  if (!el || e.button > 0) return;
  drag = { el, source: sourceOf(el), x0: e.clientX, y0: e.clientY, started: false, id: e.pointerId };
});
document.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
  if (!drag.started) {
    if (Math.hypot(dx, dy) < 6) return;
    drag.started = true;
    const r = drag.el.getBoundingClientRect();
    drag.ghost = drag.el.cloneNode(true);
    drag.ghost.className = 'drag-ghost';
    drag.ghost.style.width = r.width + 'px';
    drag.ghost.style.left = r.left + 'px';
    drag.ghost.style.top = r.top + 'px';
    document.body.append(drag.ghost);
    drag.el.classList.add('is-dragging');
    document.body.classList.add('is-dragging-pay');
    try { drag.el.setPointerCapture(e.pointerId) } catch { }
  }
  e.preventDefault();
  // scroll the page when the finger nears the top or bottom edge
  const edge = 64; if (e.clientY < edge) window.scrollBy(0, -14); else if (e.clientY > innerHeight - edge) window.scrollBy(0, 14);
  drag.ghost.style.transform = `translate(${dx}px, ${dy}px) scale(1.03)`;
  const t = dropTargetAt(e.clientX, e.clientY);
  if (drag.over?.el !== t?.el) { drag.over?.el.classList.remove('is-over'); t?.el.classList.add('is-over'); drag.over = t }
}, { passive: false });
function endDrag(e, cancel) {
  if (!drag || (e && e.pointerId !== drag.id)) return;
  const d = drag; drag = null;
  if (!d.started) return;
  d.ghost.remove(); d.el.classList.remove('is-dragging'); document.body.classList.remove('is-dragging-pay'); d.over?.el.classList.remove('is-over');
  // the click that follows a drag must not also "pick" the chip
  suppressClickUntil = Date.now() + 250;
  if (!cancel) { picked = null; dropOn(d.source, d.over) }
}
document.addEventListener('pointerup', e => endDrag(e, false));
document.addEventListener('pointercancel', e => endDrag(e, true));
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (drag) endDrag({ pointerId: drag.id }, true);
  else if (picked) { picked = null; render() }
});

// --- tap / keyboard: pick a name, then pick where it goes ---
document.addEventListener('click', e => {
  const src = e.target.closest('[data-drag]');
  if (src) {
    const s = sourceOf(src);
    const same = picked && picked.kind === s.kind && (s.kind === 'sender' ? picked.id === s.id : picked.index === s.index);
    picked = same ? null : s; render();
    if (picked) toast(picked.kind === 'sender' ? 'Şimdi alacak kişiye dokun.' : 'Şimdi yeni alacak kişiye dokun ya da silmek için “Gönderecekler”e.');
    return;
  }
  if (!picked) return;
  if (e.target.closest('input, select, label, .chip-remove')) return;
  const target = e.target.closest('[data-drop]');
  if (!target) return;
  const s = picked; picked = null;
  dropOn(s, { kind: target.dataset.drop, id: target.dataset.id });
});
document.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && picked && e.target.matches('.receiver[role=button]')) { e.preventDefault(); e.target.click() }
});
