const params=new URLSearchParams(window.location.search);
const productId=params.get('id');
const loading=document.getElementById('productLoading');
const errorState=document.getElementById('productError');
const content=document.getElementById('productContent');
const fallbackImage='images/peace-lily.svg';
const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const formatPrice=value=>`₹${Number(value||0).toLocaleString('en-IN')}`;
let catalogProducts=[];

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
function closeProductSearch(){
  searchPanel.hidden=true;
  searchResults.hidden=true;
  searchInput.setAttribute('aria-expanded','false');
  searchToggle.setAttribute('aria-expanded','false');
}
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
  const itemCount=Array.isArray(savedCart)?savedCart.reduce((total,item)=>total+(Number.isInteger(item?.qty)&&item.qty>0?item.qty:0),0):0;
  document.getElementById('detailCartCount').textContent=itemCount;
  document.getElementById('detailBagLink').setAttribute('aria-label',`Shopping bag, ${itemCount} items`);
}catch(_error){
  document.getElementById('detailCartCount').textContent='0';
}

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
    const toast=document.getElementById('detailToast');
    toast.textContent=`${product.name} added to your bag`;
    toast.classList.add('show');
    window.setTimeout(()=>toast.classList.remove('show'),2100);
  }catch(_error){
    window.alert('Your bag could not be updated in this browser.');
  }
}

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

    document.title=`${product.name} | Verdant`;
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

loadProduct();