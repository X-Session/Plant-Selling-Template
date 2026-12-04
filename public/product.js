const params=new URLSearchParams(window.location.search);
const productId=params.get('id');
const loading=document.getElementById('productLoading');
const errorState=document.getElementById('productError');
const content=document.getElementById('productContent');
const fallbackImage='images/peace-lily.svg';
const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const formatPrice=value=>`₹${Number(value||0).toLocaleString('en-IN')}`;
let catalogProducts=[];
let detailAppliedCoupon=null;

const mobileMenu=document.getElementById('detailMobileMenu');
const menuToggle=document.getElementById('detailMenuToggle');
function closeMobileMenu(){
  mobileMenu.classList.remove('open');
  mobileMenu.setAttribute('aria-hidden','true');
  mobileMenu.inert=true;
  menuToggle.setAttribute('aria-expanded','false');
}
menuToggle.addEventListener('click',()=>{
  const isOpen=mobileMenu.classList.toggle('open');
  mobileMenu.setAttribute('aria-hidden',String(!isOpen));
  mobileMenu.inert=!isOpen;
  menuToggle.setAttribute('aria-expanded',String(isOpen));
});
document.getElementById('detailMenuClose').addEventListener('click',closeMobileMenu);
mobileMenu.querySelectorAll('a').forEach(link=>link.addEventListener('click',closeMobileMenu));

const searchToggle=document.getElementById('detailSearchToggle');
const searchPanel=document.getElementById('detailSearchPanel');
const searchInput=document.getElementById('detailSearchInput');
const searchResults=document.getElementById('detailSearchResults');
const mobileProductSearch=window.matchMedia('(max-width:650px)');
const detailBagDrawer=document.getElementById('detailBagDrawer');
const detailBagOverlay=document.getElementById('detailBagOverlay');
const detailBagItems=document.getElementById('detailBagItems');
function syncProductSearchVisibility(){
  const isMobile=mobileProductSearch.matches;
  searchToggle.hidden=isMobile;
  searchPanel.hidden=!isMobile;
  searchResults.hidden=true;
  searchInput.setAttribute('aria-expanded','false');
  searchToggle.setAttribute('aria-expanded','false');
}
function closeProductSearch(){
  searchPanel.hidden=mobileProductSearch.matches?false:true;
  searchResults.hidden=true;
  searchInput.setAttribute('aria-expanded','false');
  searchToggle.setAttribute('aria-expanded','false');
}
syncProductSearchVisibility();
mobileProductSearch.addEventListener('change',syncProductSearchVisibility);
function renderProductSearchResults(){
  const query=searchInput.value.trim().toLowerCase();
  searchResults.replaceChildren();
  if(!query){
    searchResults.hidden=true;
    searchInput.setAttribute('aria-expanded','false');
    return;
  }
  const matches=catalogProducts.filter(product=>`${product.name} ${product.category} ${product.description||''}`.toLowerCase().includes(query)).slice(0,6);
  if(matches.length){
    matches.forEach(product=>{
      const link=document.createElement('a');
      const image=document.createElement('img');
      const details=document.createElement('span');
      const name=document.createElement('b');
      const category=document.createElement('small');
      const price=document.createElement('b');
      link.className='detail-search-result';
      link.setAttribute('role','option');
      link.href=`/product.html?id=${encodeURIComponent(product.id)}`;
      image.src=product.image||fallbackImage;
      image.alt='';
      image.onerror=()=>{image.src=fallbackImage;};
      name.textContent=product.name;
      category.textContent=product.category;
      details.className='detail-search-result-copy';
      details.append(name,category);
      price.className='detail-search-price';
      price.textContent=formatPrice(product.price);
      link.append(image,details,price);
      searchResults.append(link);
    });
  }else{
    const emptyResult=document.createElement('p');
    emptyResult.className='detail-search-empty';
    emptyResult.textContent='No products found. Try another search.';
    searchResults.append(emptyResult);
  }
  searchResults.hidden=false;
  searchInput.setAttribute('aria-expanded','true');
}
searchToggle.addEventListener('click',()=>{
  const isOpen=searchPanel.hidden;
  searchPanel.hidden=!isOpen;
  searchToggle.setAttribute('aria-expanded',String(isOpen));
  if(isOpen)searchInput.focus();
  else closeProductSearch();
});
searchInput.addEventListener('input',renderProductSearchResults);
searchInput.addEventListener('keydown',event=>{
  if(event.key==='Escape')closeProductSearch();
  else if(event.key==='Enter'&&!searchResults.hidden){
    const firstResult=searchResults.querySelector('a');
    if(firstResult)window.location.href=firstResult.href;
  }
});
document.addEventListener('click',event=>{
  if(!searchPanel.contains(event.target)&&!searchToggle.contains(event.target))closeProductSearch();
});

try{
  const savedCart=JSON.parse(localStorage.getItem('verdant-cart'));
  updateDetailCartCount(Array.isArray(savedCart)?savedCart:[]);
}catch(_error){
  updateDetailCartCount([]);
}

function updateDetailCartCount(cart){
  const itemCount=cart.reduce((total,item)=>total+(Number.isInteger(item?.qty)&&item.qty>0?item.qty:0),0);
  document.getElementById('detailCartCount').textContent=itemCount;
  document.getElementById('detailBagLink').setAttribute('aria-label',`Shopping cart, ${itemCount} items`);
}

window.addEventListener('storage',event=>{
  if(event.key!=='verdant-cart')return;
  try{
    const updatedCart=JSON.parse(event.newValue||'[]');
    const cart=Array.isArray(updatedCart)?updatedCart:[];
    updateDetailCartCount(cart);
    if(!detailBagDrawer.inert)renderDetailBag(cart);
  }catch(_error){
    updateDetailCartCount([]);
  }
});

function renderRelatedProducts(products,current){
  const sameCategory=products.filter(product=>product.id!==current.id&&product.category===current.category);
  const otherProducts=products.filter(product=>product.id!==current.id&&product.category!==current.category);
  const related=[...sameCategory,...otherProducts].slice(0,4);
  document.getElementById('relatedProducts').innerHTML=related.map(product=>{
    const id=encodeURIComponent(product.id);
    const name=escapeHTML(product.name);
    const image=escapeHTML(product.image||fallbackImage);
    const category=escapeHTML(product.category);
    return `<a class="related-card" href="/product.html?id=${id}"><div class="related-image"><img src="${image}" alt="${name}"></div><div class="related-copy"><span>${category}</span><h3>${name}</h3><b>${formatPrice(product.price)}</b></div></a>`;
  }).join('');
}

function addToBag(product){
  let cart=[];
  try{
    const saved=JSON.parse(localStorage.getItem('verdant-cart'));
    if(Array.isArray(saved))cart=saved;
    const existing=cart.find(item=>item.name===product.name);
    if(existing)existing.qty++;
    else cart.push({name:product.name,price:Number(product.price),image:product.image||fallbackImage,imageAlt:product.name,qty:1});
    localStorage.setItem('verdant-cart',JSON.stringify(cart));
    updateDetailCartCount(cart);
    if(!detailBagDrawer.inert)renderDetailBag(cart);
    const toast=document.getElementById('detailToast');
    toast.textContent=`${product.name} added to your bag`;
    toast.classList.add('show');
    window.setTimeout(()=>toast.classList.remove('show'),2100);
  }catch(_error){
    window.alert('Your bag could not be updated in this browser.');
  }
}

function readDetailCart(){
  try{
    const cart=JSON.parse(localStorage.getItem('verdant-cart'));
    return Array.isArray(cart)?cart:[];
  }catch(_error){
    return [];
  }
}

function renderDetailBag(cart=readDetailCart()){
  updateDetailCartCount(cart);
  const subtotal=cart.reduce((sum,item)=>sum+(Number(item.price)||0)*(Number(item.qty)||0),0);
  let discount=0;
  const couponMessage=document.getElementById('couponMessage');
  if(detailAppliedCoupon&&subtotal<detailAppliedCoupon.minimumPurchase){
    detailAppliedCoupon=null;
    localStorage.removeItem('verdant-applied-coupon');
    document.getElementById('couponCodeInput').value='';
    couponMessage.textContent='Coupon removed because the minimum spend is no longer met.';
    couponMessage.className='coupon-message error';
  }
  if(detailAppliedCoupon){
    const rawDiscount=detailAppliedCoupon.type==='percent'?subtotal*detailAppliedCoupon.value/100:detailAppliedCoupon.value;
    discount=Math.round(Math.min(subtotal,rawDiscount)*100)/100;
    couponMessage.textContent=`${detailAppliedCoupon.code} applied. You save ₹${discount.toLocaleString('en-IN')}.`;
    couponMessage.className='coupon-message success';
  }
  document.getElementById('detailDrawerCount').textContent=`(${cart.reduce((sum,item)=>sum+(Number(item.qty)||0),0)})`;
  document.getElementById('cartSubtotal').textContent=formatPrice(subtotal);
  document.getElementById('cartTotal').textContent=formatPrice(subtotal-discount);
  document.getElementById('couponDiscountRow').hidden=!detailAppliedCoupon;
  document.getElementById('appliedCouponCode').textContent=detailAppliedCoupon?detailAppliedCoupon.code:'';
  document.getElementById('couponDiscountAmount').textContent=`−₹${discount.toLocaleString('en-IN')}`;
  document.getElementById('removeCoupon').hidden=!detailAppliedCoupon;
  detailBagItems.innerHTML=cart.length?cart.map((item,index)=>`<div class="cart-line"><div class="cart-item-main"><img class="cart-item-image" src="${escapeHTML(item.image||fallbackImage)}" alt="${escapeHTML(item.imageAlt||item.name)}"><div><b>${escapeHTML(item.name)}</b><br><small>${formatPrice(item.price)} each</small></div></div><div class="cart-item-total"><b>${formatPrice(Number(item.price)*Number(item.qty))}</b><div class="cart-quantity-controls"><button type="button" data-bag-action="decrease" data-index="${index}" aria-label="Decrease ${escapeHTML(item.name)} quantity" ${item.qty<=1?'disabled':''}>−</button><span aria-label="Quantity" aria-live="polite">${Number(item.qty)||1}</span><button type="button" data-bag-action="increase" data-index="${index}" aria-label="Increase ${escapeHTML(item.name)} quantity" ${item.qty>=99?'disabled':''}>+</button></div><button type="button" data-bag-action="remove" data-index="${index}">Remove</button></div></div>`).join(''):'<p>Your bag is waiting for something green.</p>';
}

async function applyDetailCoupon(){
  const code=document.getElementById('couponCodeInput').value.trim();
  const message=document.getElementById('couponMessage');
  const cart=readDetailCart();
  if(!code){message.textContent='Enter a coupon code.';message.className='coupon-message error';return;}
  if(!cart.length){message.textContent='Add an item to your bag before applying a coupon.';message.className='coupon-message error';return;}
  const subtotal=cart.reduce((sum,item)=>sum+item.price*item.qty,0);
  try{
    const response=await fetch('/api/coupons/validate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code,subtotal})});
    const result=await response.json();
    if(!response.ok)throw new Error(result.error||'Could not apply coupon.');
    detailAppliedCoupon=result.coupon;
    localStorage.setItem('verdant-applied-coupon',detailAppliedCoupon.code);
    renderDetailBag(cart);
  }catch(error){
    detailAppliedCoupon=null;
    localStorage.removeItem('verdant-applied-coupon');
    message.textContent=error.message;
    message.className='coupon-message error';
    renderDetailBag(cart);
    message.textContent=error.message;
    message.className='coupon-message error';
  }
}

function openDetailBag(){
  renderDetailBag();
  detailBagDrawer.inert=false;
  detailBagDrawer.setAttribute('aria-hidden','false');
  document.getElementById('detailBagLink').setAttribute('aria-expanded','true');
  detailBagOverlay.hidden=false;
  requestAnimationFrame(()=>detailBagOverlay.classList.add('open'));
  detailBagDrawer.classList.add('open');
  const savedCoupon=localStorage.getItem('verdant-applied-coupon');
  if(savedCoupon&&!detailAppliedCoupon){
    document.getElementById('couponCodeInput').value=savedCoupon;
    applyDetailCoupon();
  }
}

function closeDetailBag(){
  detailBagDrawer.classList.remove('open');
  detailBagDrawer.inert=true;
  detailBagDrawer.setAttribute('aria-hidden','true');
  document.getElementById('detailBagLink').setAttribute('aria-expanded','false');
  detailBagOverlay.classList.remove('open');
  window.setTimeout(()=>{if(!detailBagOverlay.classList.contains('open'))detailBagOverlay.hidden=true;},220);
}

document.getElementById('detailBagLink').addEventListener('click',openDetailBag);
document.getElementById('detailBagClose').addEventListener('click',closeDetailBag);
detailBagOverlay.addEventListener('click',closeDetailBag);
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!detailBagDrawer.inert)closeDetailBag()});
document.getElementById('applyCoupon').addEventListener('click',applyDetailCoupon);
document.getElementById('couponCodeInput').addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();applyDetailCoupon()}});
document.getElementById('removeCoupon').addEventListener('click',()=>{
  detailAppliedCoupon=null;
  localStorage.removeItem('verdant-applied-coupon');
  document.getElementById('couponCodeInput').value='';
  document.getElementById('couponMessage').textContent='Coupon removed.';
  document.getElementById('couponMessage').className='coupon-message';
  renderDetailBag();
});
detailBagItems.addEventListener('click',event=>{
  const button=event.target.closest('[data-bag-action]');
  if(!button)return;
  const cart=readDetailCart();
  const index=Number(button.dataset.index);
  if(!cart[index])return;
  if(button.dataset.bagAction==='increase')cart[index].qty=Math.min(99,cart[index].qty+1);
  else if(button.dataset.bagAction==='decrease')cart[index].qty=Math.max(1,cart[index].qty-1);
  else cart.splice(index,1);
  localStorage.setItem('verdant-cart',JSON.stringify(cart));
  renderDetailBag(cart);
});

async function loadProduct(){
  if(!productId){loading.hidden=true;errorState.hidden=false;return;}
  try{
    const response=await fetch('/api/products');
    if(!response.ok)throw new Error('Could not load products');
    const data=await response.json();
    const products=data.products||[];
    catalogProducts=products;
    const product=products.find(item=>item.id===productId);
    if(!product)throw new Error('Product not found');

    const storeSettings=await window.verdantStoreSettingsReady;
    document.title=`${product.name} | ${storeSettings.name}`;
    document.getElementById('productBreadcrumb').textContent=product.name;
    document.getElementById('productCategory').textContent=product.category;
    document.getElementById('productName').textContent=product.name;
    document.getElementById('productDescription').textContent=product.description||'A thoughtful pick for your home.';
    const image=document.getElementById('productImage');
    image.src=product.image||fallbackImage;
    image.alt=product.name;
    image.onerror=()=>{image.src=fallbackImage;};
    const rating=Number(product.rating)||0;
    const reviewCount=Number(product.reviews)||0;
    document.getElementById('productRating').textContent=rating?rating.toFixed(1):'New';
    document.getElementById('productReviewLink').textContent=`(${reviewCount} ${reviewCount===1?'rating':'ratings'})`;
    document.getElementById('productPrice').textContent=formatPrice(product.price);
    const originalPrice=document.getElementById('productOriginalPrice');
    if(product.originalPrice&&Number(product.originalPrice)!==Number(product.price)){
      originalPrice.textContent=formatPrice(product.originalPrice);
      originalPrice.hidden=false;
    }
    document.getElementById('reviewAverage').textContent=rating?rating.toFixed(1):'New';
    document.getElementById('reviewCount').textContent=reviewCount?`Based on ${reviewCount} ${reviewCount===1?'rating':'ratings'}`:'No ratings yet';
    document.getElementById('reviewNote').textContent=reviewCount?'This is the average rating. Written review details are not available yet.':'Be the first to rate this product.';
    document.getElementById('addToBag').addEventListener('click',()=>addToBag(product));
    renderRelatedProducts(products,product);
    loading.hidden=true;
    content.hidden=false;
  }catch(_error){
    loading.hidden=true;
    errorState.hidden=false;
  }
}

window.verdantCheckout={
  getItems:()=>readDetailCart(),
  getCouponCode:()=>detailAppliedCoupon?.code||localStorage.getItem('verdant-applied-coupon')||'',
  clearCart:()=>{
    localStorage.setItem('verdant-cart','[]');
    localStorage.removeItem('verdant-applied-coupon');
    detailAppliedCoupon=null;
    document.getElementById('couponCodeInput').value='';
    renderDetailBag([]);
  },
  closeBag:closeDetailBag,
  notify:message=>{
    const toast=document.getElementById('detailToast');
    toast.textContent=message;
    toast.classList.add('show');
    window.setTimeout(()=>toast.classList.remove('show'),2200);
  }
};

loadProduct();