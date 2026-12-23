import {initExperience, updateCake, refreshLayout} from './experience.js';
import {bakery, customOptions, cakes, findCake, leadTime, money, pickupDate, sizes, total, unitPrice, validItem, weight} from './catalog.js';

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const dialog = $('dialog');
const panel = $('#panel');
const planning = document.body.hasAttribute('data-planning');
const asset = 'media/';
const icons = {
  search: '<circle cx="10.5" cy="10.5" r="7.7"/><path d="m16.2 16.2 5 5"/>',
  heart: '<path d="M12 21 3.7 12.6C-2 6.4 6.8-.4 12 6c5.2-6.4 14 0.4 8.3 6.6Z"/>',
  bag: '<path d="M4 7h16l1 14H3L4 7Zm4 2V6a4 4 0 0 1 8 0v3"/>',
  left: '<path d="M22 12H2m8 8-8-8 8-8"/>',
  right: '<path d="M2 12h20m-8-7 8 7-8 7"/>',
  down: '<path d="M12 1v22m-7-7 7 7 7-7"/>',
  chevron: '<path d="m5 9 7 7 7-7"/>',
  plus: '<path d="M4 12h16M12 4v16"/>',
  minus: '<path d="M4 12h16"/>',
  close: '<path d="m5 5 14 14M5 19 19 5"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h13"/>',
  check: '<circle cx="12" cy="12" r="10"/><path d="m7 12 3 3 7-7"/>'
};
const icon = name => '<svg viewBox="0 0 24 24" aria-hidden="true">' + icons[name] + '</svg>';
const escapeHTML = value => String(value).replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[char]);

function readList(key) {
  try {
    const value = JSON.parse(localStorage.getItem('mataji.' + key));
    return Array.isArray(value) ? value : [];
  } catch { return []; }
}
const store = (key, list) => {
  try { localStorage.setItem('mataji.' + key, JSON.stringify(list)); } catch { /* Keep this visit in memory. */ }
};
let bag = readList('bag').filter(validItem);
let saved = readList('saved').filter(findCake);
const requests = readList('orders').filter(key => typeof key === 'string');
const occasions = [...new Set(cakes.flatMap(cake => cake.tags))];
const filters = ['All cakes', ...occasions];
let current = 0;
let filter = 'All cakes';
let search = '';
let checkoutData = {};
let pendingRequest;
let sending = false;
let page = '';

function photo(cake) {
  return `<span class="photo ${cake.id}"><img loading="lazy" src="${asset + cake.image}" alt="${cake.name} cake"></span>`;
}
function saveButton(cake) {
  return `<button class="icon save" data-save="${cake.id}" aria-pressed="${saved.includes(cake.id)}"
    aria-label="Save ${cake.name}">${icon('heart')}</button>`;
}
function showFeature(index) {
  current = (index + 3) % 3;
  const cake = cakes[current];
  const [top, bottom] = cake.name.split(' ');
  $$('.scene').forEach((scene,i) => scene.classList.toggle('active', i === current));
  $('#feature').innerHTML = `<h1>${top} <em>${bottom}</em></h1>
    <p>${cake.description}</p>
    <div class="action">
      <button class="primary" data-cursor="Order" data-open="${cake.id}"><span class="roll"><span>Order Now</span></span> ${icon('right')}</button>
      <a href="#cakes" class="text-link" data-filter="All cakes">View collection</a>
    </div>`;
  if (planning) $('#feature .roll span').textContent = 'Choose cake';
  if (planning) $('#feature .primary').dataset.cursor = 'View';
  const touch = $('.cake-touch');
  touch.dataset.open = cake.id;
  touch.dataset.cursor = 'Drag';
  touch.setAttribute('aria-label','View ' + cake.name);
  updateCake(!current);
  if (!reduced.matches) $('#feature').animate([{opacity:0,transform:'translateY(9px)'},{opacity:1,transform:'none'}],{duration:450});
  $('#slide').textContent = '0' + (current + 1);
  $('.track i').style.transform = 'translateX(' + current * 100 + '%)';
}

function showCakes(next) {
  filter = next;
  $$('#filters button').forEach(button => button.setAttribute('aria-pressed', button.dataset.filter === next));
  $('.cards').innerHTML = cakes.filter(cake => filter === 'All cakes' || cake.tags.includes(filter)).map(cake =>
    `<article class="card ${cake.id === 'rose' ? 'bridal' : ''}">
      <button data-open="${cake.id}" class="cover">${photo(cake)}</button>
      ${saveButton(cake)}
      <div class="between">
        <div>${cake.id === 'rose' ? '<div class="bridal-copy eyebrow">The wedding collection</div>' : ''}
        <h3><button data-open="${cake.id}">${cake.name}</button></h3>
        ${cake.id === 'rose' ? '<p class="bridal-copy">' + cake.description + '</p>' : ''}
        <p>From ${money(cake.price)} &nbsp;·&nbsp; ${weight(sizes(cake.id)[0])}</p></div>
        <button class="circle" data-open="${cake.id}" aria-label="Choose ${cake.name}">${icon('plus')}</button>
      </div>
    </article>`).join('');
}

function updateTools() {
  const count = bag.reduce((sum,item) => sum + item.qty, 0);
  $('#count').textContent = count;
  $('.bag').setAttribute('aria-label', 'Shopping bag, ' + count + ' items');
  $('.tools [data-action=saved]').classList.toggle('selected', saved.length > 0);
  $$('[data-save]').forEach(button => button.setAttribute('aria-pressed', saved.includes(button.dataset.save)));
}
function showPanel(title, content, name, back = '') {
  page = name;
  panel.innerHTML = `<div class="row panel-head">
    ${back ? `<button class="icon" data-action="${back}" aria-label="Back">${icon('left')}</button>` : ''}
    <h2 id="panel-heading">${title}</h2>
    <button class="icon" data-action="close" aria-label="Close">${icon('close')}</button>
    </div>${content}`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  panel.querySelector('[data-action=close]').focus({preventScroll:true});
}
function empty(symbol, title, body) {
  return `<div class="empty">${icon(symbol)}<h3>${title}</h3><p class="muted">${body}</p>
    <a class="primary dark full" href="#cakes" data-filter="All cakes">Explore cakes</a></div>`;
}
function listProducts(list) {
  return list.map(cake => `<div class="row line">
    <button data-open="${cake.id}">${photo(cake)}</button>
    <div><button data-open="${cake.id}"><strong>${cake.name}</strong></button>
    <p class="muted">Sample from ${money(cake.price)}</p></div>
    <button class="icon ${saved.includes(cake.id) ? 'liked' : ''}" data-save="${cake.id}" aria-label="Save ${cake.name}" aria-pressed="${saved.includes(cake.id)}">${icon('heart')}</button>
    </div>`).join('');
}
function showSaved() {
  showPanel('Saved cakes', listProducts(saved.map(findCake)) ||
    empty('heart', 'Save a favourite', 'Tap the heart on a cake to keep it here.'), 'saved');
}
function results() {
  const query = search.trim().toLowerCase();
  const matches = cakes.filter(cake => [cake.name, cake.description, ...cake.tags].join(' ').toLowerCase().includes(query));
  $('#results').innerHTML = listProducts(matches) || '<p class="center">No cakes found. Try “chocolate” or “birthday”.</p>';
}
function showSearch() {
  showPanel('Find a cake', '<input type="search" id="query" aria-label="Search cakes" placeholder="Search by flavour or occasion"><div id="results" aria-live="polite"></div>', 'search');
  $('#query').value = search;
  $('#query').focus();
  $('#query').oninput = event => { search = event.target.value; results(); };
  results();
}
function quantity(qty, index = 'new') {
  return `<div class="qty">
    <button type="button" data-qty="${index}" data-step="-1" aria-label="Decrease quantity" ${qty === 1 ? 'disabled' : ''}>${icon('minus')}</button>
    <span aria-live="polite" aria-atomic="true">${qty}</span>
    <button type="button" data-qty="${index}" data-step="1" aria-label="Increase quantity" ${qty === 10 ? 'disabled' : ''}>${icon('plus')}</button>
  </div>`;
}
function changeQuantity(button, qty) {
  const group = button.closest('.qty');
  group.querySelector('span').textContent = qty;
  group.querySelector('[data-step="-1"]').disabled = qty <= 1;
  group.querySelector('[data-step="1"]').disabled = qty >= 10;
  if (button.disabled) group.querySelector('button:enabled').focus({preventScroll:true});
}
let preference = {occasion:'Any occasion', guests:8, portions:8};
function finder() {
  showPanel('Find my cake', `<p>How many people are celebrating?</p>
    <form id="finder">
    <div class="finder-grid"><label>Guests<input name="guests" type="number" inputmode="numeric" required min="1" max="500" value="${preference.guests}"></label>
    <label>Occasion<select name="occasion">${['Any occasion',...occasions].map(tag=>'<option>'+tag+'</option>').join('')}</select></label></div>
    <label>Slice size<select name="portions"><option value="8">Generous · 8 per kg</option><option value="12">Small · 12 per kg</option></select></label>
    <p class="muted">Serving counts are estimates. Actual portions vary.</p>
    </form><div id="matches" aria-live="polite"></div>
    <button class="inline" data-action="enquire">Plan a custom cake instead</button>`, 'finder');
  const form = $('#finder');
  const f = form.elements;
  f.occasion.value = preference.occasion;
  f.portions.value = preference.portions;
  function match() {
    const guests = f.guests.valueAsNumber;
    if (!f.guests.validity.valid) {
      $('#matches').textContent = 'Enter a whole number from 1 to 500.';
      return;
    }
    const portions = Number(f.portions.value);
    preference = {guests,portions,occasion:f.occasion.value};
    const options = [];
    for (const cake of cakes) {
      if (preference.occasion !== 'Any occasion' && !cake.tags.includes(preference.occasion)) continue;
      const weights = sizes(cake.id);
      const qty = Math.ceil(guests/(weights.at(-1)*portions));
      if (qty > 10) continue;
      const kg = weights.find(w=>w*portions*qty >= guests);
      options.push({cake,kg,qty});
    }
    options.sort((a,b)=>a.kg*a.qty-b.kg*b.qty);
    $('#matches').innerHTML = options.map(({cake,kg,qty})=>
      `<button class="line row suggestion" data-pick="${cake.id}" data-weight="${kg}" data-count="${qty}">
      ${photo(cake)}<span><strong>${cake.name}</strong><br>${qty} × ${weight(kg)} · ~${kg*qty*portions} slices<br>
      <small>Sample total ${money(qty*unitPrice(cake.id,kg))}</small></span>${icon('right')}</button>`).join('') ||
      '<p>For this many guests, try a custom cake.</p>';
  }
  form.oninput = match;
  form.onsubmit = event=>event.preventDefault();
  match();
}
function inscription(input) {
  input.insertAdjacentHTML('afterend',`<div class="inscription" hidden><small>Message preview</small><em dir="auto"></em></div>
    <div class="message-tools"><button type="button">Happy Birthday</button><button type="button">With love</button><small></small></div>`);
  const preview = input.nextElementSibling, tools = preview.nextElementSibling;
  function render() {
    preview.hidden = !input.value.trim();
    preview.querySelector('em').textContent = input.value;
    tools.querySelector('small').textContent = input.value.length+'/40';
    tools.querySelectorAll('button').forEach(b=>b.hidden=!!input.value);
  }
  tools.onclick = e=>{
    if (!e.target.matches('button')) return;
    input.value = e.target.textContent+' ';
    input.focus();
    render();
  };
  input.addEventListener('input',render);
  render();
}
function configure(id, editing, suggestion) {
  const cake = findCake(id);
  const item = bag[editing] || suggestion || {kg:sizes(id)[0], qty:1, message:''};
  let qty = item.qty;
  const back = ['saved','bag','search','gallery','finder'].includes(page) ? page : '';
  showPanel(cake.name, `<div class="detail">${photo(cake)}${saveButton(cake)}</div><p>${cake.description}</p>
    <form id="options">
      <div class="between"><span class="label">Cake weight</span><span class="muted" id="serves"></span></div>
      <div class="sizes">${sizes(id).map(kg => `<label><input type="radio" value="${kg}" name="kg" ${kg === item.kg ? 'checked':''}><span>${weight(kg)}</span></label>`).join('')}</div>
      <label for="message">Cake message <span class="muted">(optional)</span></label>
      <input id="message" name="message" maxlength="40" placeholder="Happy birthday!" value="${escapeHTML(item.message)}">
      <div class="between total">Quantity <div id="quantity">${quantity(qty)}</div></div>
      <p class="muted">Sample price. Final quote subject to confirmation.</p>
      <button class="primary dark full" type="submit">${editing === undefined ? 'Add to bag' : 'Update bag'} <span id="cost"></span></button>
      <p class="error" role="alert"></p>
    </form>`, 'detail', back);
  const form = $('#options');
  inscription(form.elements.message);
  const kg = () => Number(form.elements.kg.value);
  function update() {
    $('#cost').textContent = '· ' + money(qty * unitPrice(id, kg()));
    $('#serves').textContent = 'Approx. ' + qty * kg() * 8 + '–' + qty * kg() * 12 + ' slices total';
  }
  form.onchange = update;
  form.onclick = event => {
    const button = event.target.closest('[data-step]');
    if (!button) return;
    qty += Number(button.dataset.step);
    changeQuantity(button,qty);
    update();
  };
  form.onsubmit = event => {
    event.preventDefault();
    const line = {id, kg:kg(), qty, message:form.elements.message.value.trim()};
    if (editing === undefined && bag.length >= 30) {
      $('.error').textContent = 'Please split orders with more than 30 items.';
      return;
    }
    if (editing !== undefined) bag[editing] = line;
    else bag.push(line);
    commitBag();
  };
  update();
}
function commitBag() {
  store('bag',bag);
  updateTools();
  showBag();
}
function showBag() {
  const rows = bag.map((item,index) => {
    const cake = findCake(item.id);
    return `<div class="line row">
      <button data-edit="${index}">${photo(cake)}</button>
      <div>
        <div class="between"><strong>${cake.name}</strong><button class="icon" data-remove="${index}" aria-label="Remove ${cake.name}">${icon('close')}</button></div>
        <p class="muted">${weight(item.kg)} · <button class="inline" data-edit="${index}">Edit</button></p>
        <p class="muted">${escapeHTML(item.message)}</p>
        <div class="between">${quantity(item.qty,index)} <span class="line-cost">${money(item.qty * unitPrice(item.id,item.kg))}</span></div>
      </div></div>`;
  }).join('');
  showPanel('Your bag', bag.length ? rows + `
    <div class="between total">Sample subtotal <span id="subtotal">${money(total(bag))}</span></div>
    <p class="muted" id="bag-serves"></p>
    ${whatsapp(bagMessage())}
    ${planning ? '<p class="muted">Save your plan to share with the bakery. Online ordering is not available yet.</p>' : '<button class="primary dark full" data-action="checkout">Checkout '+icon('right')+'</button>'}
    <button class="${planning?'primary dark full':'center inline'}" data-action="copyBag">Copy cake plan</button>
    <div class="copy-status" role="status"></div>
    <a class="center inline" href="#cakes" data-filter="All cakes">Continue shopping</a>` :
    empty('bag','Your bag is empty','Choose a cake to get started.'), 'bag');
  if (bag.length) bagServings();
}
function bagServings() {
  const kg = bag.reduce((sum,item)=>sum+item.qty*item.kg,0);
  $('#bag-serves').textContent = kg+' kg total · Approx. '+kg*8+'–'+kg*12+' slices';
  $('.copy-status').replaceChildren();
}
async function copyPlan(text) {
  const status = $('.copy-status');
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = 'Plan copied. Paste it into a message to share.';
  } catch {
    status.innerHTML = '<label>Copy your plan below<textarea rows="6" readonly></textarea></label>';
    const field = status.querySelector('textarea');
    field.value = text;
    field.select();
  }
}
async function post(path, body) {
  const response = await fetch('/api/' + path, {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Please try again.');
  return data;
}
const dateLabel = date => new Date(date + 'T12:00:00').toLocaleDateString('en-IN', {day:'numeric',month:'long',year:'numeric'});
function orderCard(order) {
  return `<article class="order"><div class="between"><strong>${order.reference}</strong>${order.status}</div>
    ${order.amount === null ? '<p>Custom cake enquiry · ' + dateLabel(order.date) + '</p>' : `<p>${order.items.map(item => item.qty + ' × ' + escapeHTML(item.name) + ' (' + weight(item.kg) + ')').join('<br>')}</p>
    <p class="muted">Pickup · ${dateLabel(order.date)} · Sample ${money(order.amount)}</p>`}</article>`;
}
async function showOrders() {
  showPanel('My orders', requests.length ? '<div id="orders">Checking your orders…</div>' :
    empty('bag','No orders yet','Requests placed in this browser will appear here.'), 'orders');
  if (!requests.length) return;
  const orders = await Promise.allSettled(requests.map(request => post('status',{request})));
  if (page === 'orders') $('#orders').innerHTML = orders.map(result => result.status === 'fulfilled' ?
    orderCard(result.value) : '<p class="error">Could not load this order.</p>').join('');
}
function checkout() {
  const earliest = pickupDate(leadTime(bag));
  showPanel('Checkout', `<p>Bakery pickup · Sample prices</p>
    <form id="checkout">
      <label for="name">Full name</label>
      <input id="name" name="name" required minlength="2" maxlength="80" autocomplete="name">
      <label for="phone">Mobile number</label>
      <input id="phone" name="phone" type="tel" autocomplete="tel-national" inputmode="numeric" required pattern="[6-9][0-9]{9}" maxlength="10" placeholder="10-digit Indian number" title="Enter a 10-digit Indian mobile number">
      <label for="date">Preferred pickup date</label>
      <input type="date" id="date" name="date" min="${earliest}" max="${pickupDate(90)}" required>
      <p class="muted">First request date · ${dateLabel(earliest)}</p>
      <div class="total">Order summary</div>
      ${bag.map(item => `<div class="between line"><span>${item.qty} × ${findCake(item.id).name} · ${weight(item.kg)}</span><span>${money(unitPrice(item.id,item.kg)*item.qty)}</span></div>`).join('')}
      <div class="between total">Sample estimate <span>${money(total(bag))}</span></div>
      <p class="muted">Your request needs bakery confirmation. Confirm the quote, pickup time and location before travelling.</p>
      <button class="primary dark full" type="submit">Request order ${icon('right')}</button>
      <p role="alert" class="error"></p>
    </form>`, 'checkout', 'bag');
  const form = $('#checkout');
  for (const [key,value] of Object.entries(checkoutData)) form.elements[key].value = value;
  form.oninput = () => { checkoutData = Object.fromEntries(new FormData(form)); };
  submitRequest(form,false);
}
function submitRequest(form, custom) {
  form.onsubmit = async event => {
    event.preventDefault();
    if (sending) return;
    const order = Object.fromEntries(new FormData(form));
    if (!custom) Object.assign(order,{items:bag,amount:total(bag)});
    const fingerprint = JSON.stringify(order);
    if (pendingRequest?.fingerprint !== fingerprint) pendingRequest = {fingerprint, request:crypto.randomUUID()};
    sending = true;
    const buttons = panel.querySelectorAll('button,input,textarea,select');
    buttons.forEach(control => control.disabled = true);
    try {
      const request = pendingRequest.request;
      const response = await post(custom ? 'enquiries' : 'orders', {...order,request});
      requests.unshift(request);
      store('orders',requests);
      if (!custom) {
        bag = [];
        store('bag',bag);
        checkoutData = {};
      }
      pendingRequest = null;
      updateTools();
      showPanel('Request received', orderCard(response) +
        '<p>Save your reference. Your request is pending bakery confirmation.</p><button class="primary dark full" data-action="orders">My orders</button>', 'receipt');
    } catch (error) {
      form.querySelector('.error').textContent = error instanceof TypeError ? 'Connection interrupted. Please retry your request.' : error.message;
    } finally {
      sending = false;
      buttons.forEach(control => control.disabled = false);
    }
  };
}

function menu() {
  showPanel('Menu', `<a class="menu-link" href="#home">Home</a>
    <a class="menu-link" href="#cakes" data-filter="All cakes">Our Cakes</a>
    ${occasions.map(tag => `<a class="menu-link small" href="#cakes" data-filter="${tag}">${tag}</a>`).join('')}
    <a class="menu-link" href="#story">Our Craft</a>
    <a class="menu-link" href="#custom">Custom Cakes</a>
    <a class="menu-link" href="#contact">Contact</a>
    <button class="menu-link" data-action="gallery">Gallery</button>
    <button class="menu-link" data-action="orders">My orders</button>
    <a class="menu-link" href="#help">Ordering guide</a>`, 'menu');
  if (planning) panel.querySelector('[data-action=orders]').remove();
  panel.querySelector('.menu-link').insertAdjacentHTML('afterend','<button class="menu-link" data-action="finder">Find my cake</button>');
}
const dropButton = $('[data-action=occasions]');
function dropdown(open) {
  $('#occasions').hidden = !open;
  dropButton.setAttribute('aria-expanded', open);
}
const actions = {
  finder, copyBag:()=>copyPlan(['Mataji Cakes · My cake plan',...bag.map(i=>i.qty+' × '+findCake(i.id).name+' · '+weight(i.kg)+(i.message?' · “'+i.message+'”':'')),$('#bag-serves').textContent,'Sample subtotal '+money(total(bag))+' · Please confirm price and availability.'].join('\n')),
  menu, enquire, gallery:()=>gallery(page === 'detail' ? shot : 0), previousShot:()=>gallery(shot-1), nextShot:()=>gallery(shot+1), search:showSearch, saved:showSaved, bag:showBag, orders:showOrders, checkout,
  occasions:() => dropdown($('#occasions').hidden),
  prev:() => showFeature(current - 1), next:() => showFeature(current + 1),
  close:() => dialog.close()
};
document.addEventListener('click', event => {
  if (sending) return;
  const target = event.target.closest('a,button');
  if (!event.target.closest('.drop')) dropdown(false);
  if (event.target === dialog && event.clientX < dialog.getBoundingClientRect().left) dialog.close();
  if (!target) return;
  const data = target.dataset;
  if (target.matches('a[href^="#"]')) {
    if (dialog.open) dialog.close();
    dropdown(false);
  }
  if (data.action) actions[data.action]();
  if (data.pick) configure(data.pick,undefined,{kg:Number(data.weight),qty:Number(data.count),message:''});
  if (data.filter) { showCakes(data.filter); refreshLayout(); }
  if (data.open) preview(target);
  if (data.edit !== undefined) configure(bag[data.edit].id, Number(data.edit));
  if (data.save) {
    saved = saved.includes(data.save) ? saved.filter(id => id !== data.save) : [...saved,data.save];
    store('saved',saved);
    updateTools();
    if (page === 'saved') showSaved();
    if (page === 'search') results();
  }
  if (data.remove !== undefined) {
    bag.splice(Number(data.remove),1);
    commitBag();
  }
  if (data.qty !== undefined && data.qty !== 'new') {
    const item = bag[data.qty];
    item.qty = Math.max(1,Math.min(10,item.qty + Number(data.step)));
    changeQuantity(target,item.qty);
    target.closest('.line').querySelector('.line-cost').textContent = money(item.qty*unitPrice(item.id,item.kg));
    $('#subtotal').textContent = money(total(bag));
    bagServings();
    store('bag',bag);
    updateTools();
    const link = panel.querySelector('a[href^="https://wa.me/"]');
    if (link) link.href = whatsappUrl(bagMessage());
  }
});
dialog.addEventListener('cancel', event => { if (sending) event.preventDefault(); });
dialog.addEventListener('close', () => {
  if (dialog.open) return;
  page = '';
  setTimeout(()=>{ if (!dialog.open) panel.replaceChildren(); },340);
});
document.addEventListener('focusin', event=>{
  if (!event.target.closest('.drop') && !$('#occasions').hidden) dropdown(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && page === 'search') {
    event.preventDefault();
    dialog.close();
    return;
  }
  if (event.key === 'Escape' && !$('#occasions').hidden) { dropdown(false); dropButton.focus(); }
  if (page === 'gallery') {
    if (event.key === 'ArrowRight') actions.nextShot();
    if (event.key === 'ArrowLeft') actions.previousShot();
  }
  if (dialog.open || scrollY > 80) return;
  if (event.key === 'ArrowRight') actions.next();
  if (event.key === 'ArrowLeft') actions.prev();
});
let start;
$('.hero').addEventListener('touchstart', event => { start = event.touches[0]; }, {passive:true});
$('.hero').addEventListener('touchend', event => {
  if (!start) return;
  const dx = event.changedTouches[0].clientX - start.clientX;
  const dy = event.changedTouches[0].clientY - start.clientY;
  if (Math.abs(dx) > Math.max(55, Math.abs(dy)*1.5)) showFeature(current - Math.sign(dx));
  start = null;
}, {passive:true});
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
$$('[data-icon]').forEach(node => node.innerHTML = icon(node.dataset.icon));
$('#occasions').innerHTML = occasions.map(tag => `<a href="#cakes" data-filter="${tag}">${tag}</a>`).join('');
$('#filters').innerHTML = filters.map(tag => `<button data-filter="${tag}">${tag}</button>`).join('');

function bagMessage() {
  return 'I would like to order ' + bag.map(item=>item.qty+' × '+findCake(item.id).name+' ('+weight(item.kg)+') '+item.message).join(', ');
}
const whatsappUrl = message => 'https://wa.me/'+bakery.whatsapp+'?text='+encodeURIComponent(message);
function whatsapp(message) {
  if (!/^[1-9][0-9]{7,14}$/.test(bakery.whatsapp)) return '';
  return `<a class="inline" href="${whatsappUrl(message)}" target="_blank" rel="noopener">Order via WhatsApp</a>`;
}

function enquire() {
  const fromFinder = page === 'finder';
  const fields = Object.entries(customOptions).map(([key,list]) =>
    `<label for="${key}">${key[0].toUpperCase()+key.slice(1)}</label>
     <select id="${key}" name="${key}">${list.map(value=>'<option>'+value+'</option>').join('')}</select>`).join('');
  showPanel('Design your cake', `<p>Tell us about your celebration for a personalised quote.</p>
    <form id="enquiry">
      ${fields}
      <label for="message">Cake message (optional)</label>
      <input id="message" name="message" maxlength="40" placeholder="Happy birthday!">
      <label for="notes">Design notes or delivery questions</label>
      <textarea id="notes" name="notes" maxlength="600" rows="3" placeholder="Colours, decorations, number of guests…"></textarea>
      <label for="date">Preferred date</label>
      <input type="date" id="date" name="date" min="${pickupDate(1)}" max="${pickupDate(90)}" required>
      <label for="name">Full name</label>
      <input id="name" name="name" autocomplete="name" required minlength="2" maxlength="80">
      <label for="phone">Mobile number</label>
      <input type="tel" id="phone" name="phone" required autocomplete="tel-national" inputmode="numeric" pattern="[6-9][0-9]{9}" maxlength="10" placeholder="10-digit Indian number">
      <button class="primary dark full" type="submit">Request a quote ${icon('right')}</button>
      <p class="error" role="alert"></p>
    </form>`, 'enquiry');
  const form = $('#enquiry');
  if (fromFinder) {
    if (preference.occasion !== 'Any occasion') form.elements.occasion.value = preference.occasion;
    form.elements.notes.value = preference.guests+' guests, '+(preference.portions===8?'generous':'small')+' slices.';
    form.elements.size.value = 'Help me choose';
  }
  inscription(form.elements.message);
  if (!planning) return submitRequest(form,true);
  form.previousElementSibling.textContent = 'Design your cake, then copy the details to share. This does not place an order.';
  for (const key of ['name','phone']) {
    form.querySelector('label[for="'+key+'"]').remove();
    form.elements[key].remove();
  }
  form.elements.date.required = false;
  form.querySelector('[type=submit]').textContent = 'Copy custom cake plan';
  form.querySelector('.error').className = 'copy-status';
  form.oninput = ()=>form.querySelector('.copy-status').replaceChildren();
  form.onsubmit = event=>{
    event.preventDefault();
    const lines = [...new FormData(form)].filter(([,value])=>value.trim()).map(([key,value])=>key[0].toUpperCase()+key.slice(1)+' · '+value);
    copyPlan(['Mataji Cakes · Custom cake plan',...lines,'Please confirm price and availability.'].join('\n'));
  };
}

const shots = [...cakes, {name:'Cocoa & dark chocolate',image:'cocoa.webp'},
  {name:'Sponge & cream',image:'sponge.webp'}, {name:'The ganache pour',image:'pour.webp'}];
let shot = 0;
function gallery(index) {
  const focus = document.activeElement?.dataset.action;
  shot = (index + shots.length) % shots.length;
  const cake = shots[shot];
  showPanel('Cake gallery',`<div class="detail" aria-live="polite">
    ${cake.id ? photo(cake) : '<img class="gallery-shot" src="'+asset+cake.image+'" alt="">'}
    <h3>${cake.name}</h3></div>
    <div class="between gallery-controls">
      <button class="circle" data-action="previousShot" aria-label="Previous photo">${icon('left')}</button>
      <span>${shot + 1} / ${shots.length}</span>
      <button class="circle" data-action="nextShot" aria-label="Next photo">${icon('right')}</button>
    </div><button class="primary dark full" ${cake.id ? 'data-open="'+cake.id+'"' : 'data-action="enquire"'}>${cake.id ? 'Choose cake' : 'Custom enquiry'}</button>`, 'gallery');
  if (['previousShot','nextShot'].includes(focus)) panel.querySelector('[data-action="'+focus+'"]').focus();
}
function preview(target) {
  const source = target.closest('.card')?.querySelector('.photo');
  const open = () => configure(target.dataset.open);
  if (!source || !document.startViewTransition || reduced.matches || dialog.open) return open();
  source.style.viewTransitionName = 'cake';
  let destination;
  const transition = document.startViewTransition(()=>{
    source.style.viewTransitionName = '';
    dialog.classList.add('sharing');
    open();
    destination = panel.querySelector('.detail .photo');
    destination.style.viewTransitionName = 'cake';
  });
  transition.finished.finally(()=>{
    dialog.classList.remove('sharing');
    if (destination) destination.style.viewTransitionName = '';
    source.style.viewTransitionName = '';
  });
}

const cakeTouch = $('.cake-touch');
let press;
cakeTouch.addEventListener('pointerdown',event=>{
  if (event.pointerType === 'mouse') {
    cakeTouch.setPointerCapture(event.pointerId);
    press = event.clientX;
  }
});
cakeTouch.addEventListener('pointerup',event=>{
  if (press === undefined) return;
  const dx = event.clientX - press;
  press = undefined;
  if (Math.abs(dx) < 45) return;
  showFeature(current - Math.sign(dx));
  cakeTouch.addEventListener('click',e=>e.stopPropagation(),{once:true});
});
cakeTouch.addEventListener('pointercancel',()=>press=undefined);
$('#location').innerHTML = [
  escapeHTML(bakery.address || 'Pickup address awaiting confirmation.'),
  bakery.phone ? '<a href="tel:'+escapeHTML(bakery.phone)+'">'+escapeHTML(bakery.phone)+'</a>' : 'Phone number to be confirmed.',
  whatsapp('I would like to enquire about a cake.')
].filter(Boolean).join('<br>');
$('.explore').dataset.cursor = 'Explore';
$$('details').forEach(item=>item.addEventListener('toggle',refreshLayout));
if (planning) {
  $$('[data-action=orders]').forEach(el=>el.remove());
  $('.custom-copy p').textContent = 'Choose the flavour, design and message. Copy your plan to share with the bakery.';
  $('#location').textContent = 'Contact details and pickup location coming soon.';
  $('#contact button').textContent = 'Plan a custom cake';
  $$('#help details').forEach(item=>{
    const title = item.querySelector('summary').textContent;
    if (title.includes('order a cake')) item.querySelector('p').textContent = 'Choose a cake, add it to your bag and copy your plan. Online orders and payments are not available yet.';
    if (title.includes('delivery')) item.querySelector('p').textContent = 'Delivery areas and fees have not been confirmed. Include delivery questions in your custom cake plan.';
    if (title.includes('notice') || title.includes('check my request')) item.remove();
  });
}
showFeature(0);
showCakes(filter);
updateTools();
initExperience();
