let products=[...document.querySelectorAll('.product-card')];
let activeCategory='All';
const CART_STORAGE_KEY='verdant-cart';
let cart=[];
let appliedCoupon=null;

try {
  const savedCart=JSON.parse(localStorage.getItem(CART_STORAGE_KEY));
  if (Array.isArray(savedCart)) {
    cart=savedCart.filter(item =>
      item && typeof item.name==='string' && Number.isFinite(item.price) && Number.isInteger(item.qty) && item.qty>0
    );
  }
} catch (_error) {
  localStorage.removeItem(CART_STORAGE_KEY);
}

const searchInput=document.getElementById('searchInput'), sortSelect=document.getElementById('sortSelect');
const grid=document.getElementById('productGrid'), empty=document.getElementById('emptyState');
const searchResults=document.getElementById('searchResults');
grid.addEventListener('click',event=>{
 const card=event.target.closest('.product-card');
 if(!card||event.target.closest('button'))return;
 if(card.dataset.id)window.location.href=`/product.html?id=${encodeURIComponent(card.dataset.id)}`;
});
grid.addEventListener('keydown',event=>{
 if(event.key!=='Enter'&&event.key!==' ')return;
 const card=event.target.closest('.product-card');
 if(!card||event.target.closest('button')||!card.dataset.id)return;
 event.preventDefault();
 window.location.href=`/product.html?id=${encodeURIComponent(card.dataset.id)}`;
});
function renderProducts(){
  const query=(searchInput.value||'').trim().toLowerCase();
  let visible=products.filter(p=>{
    const searchableText=`${p.dataset.name} ${p.dataset.category} ${p.querySelector('.product-info p')?.textContent||''}`.toLowerCase();
    return (activeCategory==='All'||p.dataset.category===activeCategory)&&searchableText.includes(query);
  });
  const sort=sortSelect.value;
  visible.sort((a,b)=>sort==='low'?+a.dataset.price-+b.dataset.price:sort==='high'?+b.dataset.price-+a.dataset.price:sort==='rating'?+b.dataset.rating-+a.dataset.rating:products.indexOf(a)-products.indexOf(b));
  products.forEach(p=>p.hidden=!visible.includes(p));
  visible.forEach(p=>grid.appendChild(p));
  document.getElementById('resultsCount').textContent=`${visible.length.toString().padStart(2,'0')} PRODUCTS`;
  empty.hidden=visible.length!==0;
}
function renderSearchResults(){
  const query=searchInput.value.trim().toLowerCase();
  searchResults.replaceChildren();
  if(!query){
    searchResults.hidden=true;
    searchInput.setAttribute('aria-expanded','false');
    return;
  }
  const matches=products.filter(card=>`${card.dataset.name} ${card.dataset.category} ${card.querySelector('.product-info p')?.textContent||''}`.toLowerCase().includes(query)).slice(0,6);
  if(matches.length){
    matches.forEach(card=>{
      const link=document.createElement('a');
      const image=document.createElement('img');
      const details=document.createElement('span');
      const name=document.createElement('b');
      const category=document.createElement('small');
      const price=document.createElement('b');
      link.className='search-result';
      link.setAttribute('role','option');
      link.href=`/product.html?id=${encodeURIComponent(card.dataset.id||card.dataset.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''))}`;
      image.src=card.querySelector('.product-image img').src;
      image.alt='';
      name.textContent=card.dataset.name;
      category.textContent=card.dataset.category;
      details.className='search-result-details';
      details.append(name,category);
      price.className='search-result-price';
      price.textContent=`₹${Number(card.dataset.price).toLocaleString('en-IN')}`;
      link.append(image,details,price);
      searchResults.append(link);
    });
  }else{
    const emptyResult=document.createElement('p');
    emptyResult.className='search-results-empty';
    emptyResult.textContent='No products found. Try another search.';
    searchResults.append(emptyResult);
  }
  searchResults.hidden=false;
  searchInput.setAttribute('aria-expanded','true');
}
function setCategory(cat){
 activeCategory=cat;
 document.querySelectorAll('[data-category],.filter-chip').forEach(el=>{if(el.classList.contains('category-card')||el.classList.contains('filter-chip'))el.classList.toggle('active',el.dataset.category===cat),el.classList.toggle('selected',el.dataset.filter===cat)});
 renderProducts();
}
document.querySelectorAll('.category-card').forEach(b=>b.addEventListener('click',()=>{setCategory(b.dataset.category);document.getElementById('shop').scrollIntoView({behavior:'smooth'})}));
const categorySlider=document.querySelector('.category-grid-tiles');
const categoryScrollButton=document.querySelector('.category-scroll-button');
if(categorySlider&&categoryScrollButton){
 const updateCategoryScrollButton=()=>{
  const hasOverflow=categorySlider.scrollWidth>categorySlider.clientWidth+2;
  const atEnd=categorySlider.scrollLeft+categorySlider.clientWidth>=categorySlider.scrollWidth-2;
  categoryScrollButton.hidden=!hasOverflow;
  categoryScrollButton.textContent=atEnd?'‹':'›';
  categoryScrollButton.setAttribute('aria-label',`Scroll categories ${atEnd?'left':'right'}`);
  const gridRect=categorySlider.getBoundingClientRect();
  const shellRect=categorySlider.closest('.category-scroll-shell')?.getBoundingClientRect();
  if(shellRect){
   categoryScrollButton.style.top='';
   categoryScrollButton.style.right='';
  }
 };
 categoryScrollButton.addEventListener('click',()=>{
  const atEnd=categorySlider.scrollLeft+categorySlider.clientWidth>=categorySlider.scrollWidth-2;
  const card=categorySlider.querySelector('.category-card-tile');
  const gap=parseFloat(getComputedStyle(categorySlider).gap)||0;
  const cardStep=card?(card.getBoundingClientRect().width+gap):categorySlider.clientWidth*.8;
  categorySlider.scrollBy({left:atEnd?-cardStep:cardStep,behavior:'smooth'});
 });
 categorySlider.addEventListener('scroll',updateCategoryScrollButton,{passive:true});
 window.addEventListener('resize',updateCategoryScrollButton);
 if('ResizeObserver'in window)new ResizeObserver(updateCategoryScrollButton).observe(categorySlider);
 updateCategoryScrollButton();
}
document.querySelectorAll('.filter-chip').forEach(b=>b.addEventListener('click',()=>setCategory(b.dataset.filter)));
searchInput.addEventListener('input',()=>{renderProducts();renderSearchResults()});
searchInput.addEventListener('focus',()=>{if(searchInput.value.trim())renderSearchResults()});
searchInput.addEventListener('keydown',event=>{
 if(event.key==='Escape'){
  searchResults.hidden=true;
  searchInput.setAttribute('aria-expanded','false');
 }else if(event.key==='Enter'&&!searchResults.hidden){
  const firstResult=searchResults.querySelector('a');
  if(firstResult)window.location.href=firstResult.href;
 }
});
document.addEventListener('click',event=>{
 if(!event.target.closest('.search-wrap')){
  searchResults.hidden=true;
  searchInput.setAttribute('aria-expanded','false');
 }
});
sortSelect.addEventListener('change',renderProducts);
let toastTimer;
function toast(msg){const t=document.getElementById('toast');t.textContent=msg;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),2100)}
function addToCart(card){const name=card.dataset.name,price=+card.dataset.price;const image=card.querySelector('.product-image img');const item=cart.find(x=>x.name===name);if(item)item.qty++;else cart.push({name,price,image:image.src,imageAlt:image.alt,qty:1});updateCart();toast(`${name} added to your bag`)}
products.forEach(card=>{card.querySelector('.add-button').addEventListener('click',()=>addToCart(card));card.querySelector('.quick-add').addEventListener('click',()=>addToCart(card))});
function updateCart(){
 localStorage.setItem(CART_STORAGE_KEY,JSON.stringify(cart));
 const count=cart.reduce((s,x)=>s+x.qty,0),subtotal=cart.reduce((s,x)=>s+x.qty*x.price,0);
 let discount=0;
 const couponMessage=document.getElementById('couponMessage');
 if(appliedCoupon&&subtotal<appliedCoupon.minimumPurchase){
  appliedCoupon=null;
  localStorage.removeItem('verdant-applied-coupon');
  couponMessage.textContent='Coupon removed because the minimum spend is no longer met.';
  couponMessage.className='coupon-message error';
 }
 if(appliedCoupon){
  const rawDiscount=appliedCoupon.type==='percent'?subtotal*appliedCoupon.value/100:appliedCoupon.value;
  discount=Math.round(Math.min(subtotal,rawDiscount)*100)/100;
  couponMessage.textContent=`${appliedCoupon.code} applied. You save ₹${discount.toLocaleString('en-IN')}.`;
  couponMessage.className='coupon-message success';
 }
 document.getElementById('cartCount').textContent=count;document.getElementById('drawerCount').textContent=`(${count})`;document.getElementById('cartSubtotal').textContent=`₹${subtotal.toLocaleString('en-IN')}`;document.getElementById('cartTotal').textContent=`₹${(subtotal-discount).toLocaleString('en-IN')}`;
 document.getElementById('couponDiscountRow').hidden=!appliedCoupon;
 document.getElementById('appliedCouponCode').textContent=appliedCoupon?appliedCoupon.code:'';
 document.getElementById('couponDiscountAmount').textContent=`−₹${discount.toLocaleString('en-IN')}`;
 document.getElementById('removeCoupon').hidden=!appliedCoupon;
 const box=document.getElementById('cartItems');
 box.innerHTML=cart.length?cart.map((x,i)=>`<div class="cart-line"><div class="cart-item-main"><img class="cart-item-image" src="${x.image}" alt="${x.imageAlt}"><div><b>${x.name}</b><br><small>₹${x.price} each</small></div></div><div class="cart-item-total"><b>₹${(x.price*x.qty).toLocaleString('en-IN')}</b><div class="cart-quantity-controls"><button type="button" data-quantity="-1" data-index="${i}" aria-label="Decrease ${x.name} quantity" ${x.qty<=1?'disabled':''}>−</button><span aria-label="Quantity" aria-live="polite">${x.qty}</span><button type="button" data-quantity="1" data-index="${i}" aria-label="Increase ${x.name} quantity" ${x.qty>=99?'disabled':''}>+</button></div><button data-remove="${i}">Remove</button></div></div>`).join(''):'<p>Your bag is waiting for something green.</p>';
 box.querySelectorAll('[data-quantity]').forEach(button=>button.addEventListener('click',()=>{
  const item=cart[Number(button.dataset.index)];
  if(!item)return;
  item.qty=Math.max(1,Math.min(99,item.qty+Number(button.dataset.quantity)));
  updateCart();
 }));
 box.querySelectorAll('[data-remove]').forEach(b=>b.addEventListener('click',()=>{cart.splice(+b.dataset.remove,1);updateCart()}));
}
async function applyCoupon(){
 const code=document.getElementById('couponCodeInput').value.trim();
 const message=document.getElementById('couponMessage');
 if(!code){message.textContent='Enter a coupon code.';message.className='coupon-message error';return}
 if(!cart.length){message.textContent='Add an item to your bag before applying a coupon.';message.className='coupon-message error';return}
 const subtotal=cart.reduce((sum,item)=>sum+item.price*item.qty,0);
 try{
  const response=await fetch('/api/coupons/validate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code,subtotal})});
  const data=await response.json();
  if(!response.ok)throw new Error(data.error||'Could not apply coupon.');
  appliedCoupon=data.coupon;
  localStorage.setItem('verdant-applied-coupon',appliedCoupon.code);
  updateCart();
 }catch(error){
  localStorage.removeItem('verdant-applied-coupon');
  message.textContent=error.message;
  message.className='coupon-message error';
 }
}
document.getElementById('applyCoupon').addEventListener('click',applyCoupon);
document.getElementById('couponCodeInput').addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();applyCoupon()}});
document.getElementById('removeCoupon').addEventListener('click',()=>{
 appliedCoupon=null;
 localStorage.removeItem('verdant-applied-coupon');
 document.getElementById('couponCodeInput').value='';
 document.getElementById('couponMessage').textContent='Coupon removed.';
 document.getElementById('couponMessage').className='coupon-message';
 updateCart();
});
const overlay=document.getElementById('overlay'),drawer=document.getElementById('cartDrawer'),menu=document.getElementById('mobileMenu');
function openCart(){drawer.classList.add('open');drawer.setAttribute('aria-hidden','false');overlay.classList.add('open')}
function closePanels(){drawer.classList.remove('open');drawer.setAttribute('aria-hidden','true');menu.classList.remove('open');overlay.classList.remove('open')}
document.getElementById('cartButton').addEventListener('click',openCart);document.getElementById('closeCart').addEventListener('click',closePanels);overlay.addEventListener('click',closePanels);
document.getElementById('menuToggle').addEventListener('click',()=>{menu.classList.add('open');overlay.classList.add('open')});document.getElementById('closeMenu').addEventListener('click',closePanels);
menu.querySelectorAll('a').forEach(a=>a.addEventListener('click',closePanels));
document.getElementById('newsletterForm').addEventListener('submit',e=>{e.preventDefault();document.getElementById('newsletterMessage').textContent='You’re on the list — keep an eye on your inbox!';e.target.reset()});
async function loadStorefrontProducts(){
 try{
  const response=await fetch('/api/products');
  const data=await response.json();
  grid.innerHTML=data.products.map(p=>`<article class="product-card" data-id="${p.id}" data-name="${p.name}" data-category="${p.category}" data-price="${p.price}" data-rating="${p.rating||5}" role="link" tabindex="0" aria-label="View ${p.name} details"><div class="product-image"><img src="${p.image||'images/peace-lily.svg'}" alt="${p.name}">${p.discount?`<span class="discount">${p.discount}% OFF</span>`:''}<button class="quick-add" aria-label="Add ${p.name} to cart">+</button></div><div class="product-info"><div class="rating">★ ${p.rating||5} <span>(${p.reviews||0})</span></div><h3>${p.name}</h3><p>${p.description||''}</p><div class="price-row"><b>₹${p.price}</b>${p.originalPrice&&p.originalPrice!==p.price?`<del>₹${p.originalPrice}</del>`:''}<button class="add-button">Add to bag <span>↗</span></button></div></div></article>`).join('');
  products=[...grid.querySelectorAll('.product-card')];
  products.forEach(card=>{card.querySelector('.add-button').addEventListener('click',()=>addToCart(card));card.querySelector('.quick-add').addEventListener('click',()=>addToCart(card))});
  renderProducts();
 }catch(error){console.error(error)}
}
updateCart();
loadStorefrontProducts();
renderProducts();
const savedCouponCode=localStorage.getItem('verdant-applied-coupon');
if(savedCouponCode){
 document.getElementById('couponCodeInput').value=savedCouponCode;
 applyCoupon();
}
const storefrontAction=new URLSearchParams(window.location.search);
if(storefrontAction.has('focusSearch')){
 window.scrollTo({top:0});
 searchInput.focus();
}
if(storefrontAction.has('openCart'))openCart();
window.verdantCheckout={
 getItems:()=>cart.map(item=>({...item})),
 getCouponCode:()=>appliedCoupon?.code||'',
 clearCart:()=>{cart=[];appliedCoupon=null;localStorage.removeItem('verdant-applied-coupon');document.getElementById('couponCodeInput').value='';updateCart()},
 closeBag:closePanels,
 notify:toast
};