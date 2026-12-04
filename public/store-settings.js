const defaultStoreSettings={name:'Verdant',logo:'/images/verdant-mark.svg',favicon:'/images/verdant-mark.svg',heroImages:['/images/hero-garden.svg'],heroSlideInterval:5,showHeroSection:true,showPromiseStrip:true,showCategoriesSection:true,categoriesDesign:'original',showHomeLoadingScreen:true,supportEmail:'hello@verdant.example',supportPhone:''};
let heroSlideTimer=null;

function renderHeroSlideshow(images){
  const hero=document.getElementById('heroSlideshow');
  const slides=document.getElementById('heroSlides');
  if(!hero||!slides)return;
  if(heroSlideTimer)window.clearInterval(heroSlideTimer);
  const sources=(Array.isArray(images)?images:[]).filter(Boolean).slice(0,5);
  const slidesToShow=sources.length?sources:['/images/hero-garden.svg'];
  slides.replaceChildren();
  slidesToShow.forEach((source,index)=>{
    const image=document.createElement('img');
    image.className=`hero-slide${index===0?' is-active':''}`;
    image.src=source;
    image.alt='';
    image.onerror=()=>{image.src='/images/hero-garden.svg';};
    slides.append(image);
  });
  hero.setAttribute('aria-label',`${window.verdantStoreSettings?.name||'Store'} featured images`);
  const counter=hero.querySelector('.hero-image-tag span');
  if(counter)counter.textContent=`01 / ${String(slidesToShow.length).padStart(2,'0')}`;
  if(slidesToShow.length<2)return;
  let activeIndex=0;
  heroSlideTimer=window.setInterval(()=>{
    const current=slides.children[activeIndex];
    current.classList.remove('is-active');
    current.classList.add('is-leaving');
    current.addEventListener('animationend',()=>current.classList.remove('is-leaving'),{once:true});
    window.setTimeout(()=>current.classList.remove('is-leaving'),1300);
    activeIndex=(activeIndex+1)%slides.children.length;
    slides.children[activeIndex].classList.remove('is-leaving');
    slides.children[activeIndex].classList.add('is-active');
    if(counter)counter.textContent=`${String(activeIndex+1).padStart(2,'0')} / ${String(slides.children.length).padStart(2,'0')}`;
  },Math.min(120,Math.max(2,Number(window.verdantStoreSettings?.heroSlideInterval)||5))*1000);
}

function configureHomeLoadingScreen(isEnabled){
  const loadingScreen=document.getElementById('storeLoadingScreen');
  if(!loadingScreen)return;
  if(!isEnabled){loadingScreen.remove();return;}
  if(loadingScreen.dataset.dismissScheduled)return;
  loadingScreen.dataset.dismissScheduled='true';
  const pageLoadReady=new Promise(resolve=>{
    if(document.readyState!=='loading')resolve();
    else document.addEventListener('DOMContentLoaded',resolve,{once:true});
  });
  pageLoadReady.then(()=>window.setTimeout(()=>loadingScreen.classList.add('is-hidden'),250));
}

function applyStoreSettings(settings){
  configureHomeLoadingScreen(settings.showHomeLoadingScreen!==false);
  const heroSection=document.querySelector('.hero');
  if(heroSection){const isVisible=settings.showHeroSection!==false;heroSection.hidden=!isVisible;heroSection.style.display=isVisible?'':'none';}
  const promiseStrip=document.querySelector('.promise-strip');
  if(promiseStrip){const isVisible=settings.showPromiseStrip!==false;promiseStrip.hidden=!isVisible;promiseStrip.style.display=isVisible?'':'none';}
  const categoriesDesign=settings.categoriesDesign==='tiles'?'tiles':'original';
  document.querySelectorAll('.categories-section[data-category-layout]').forEach(section=>{
    const isVisible=settings.showCategoriesSection!==false&&section.dataset.categoryLayout===categoriesDesign;
    section.hidden=!isVisible;
    section.style.display=isVisible?'':'none';
  });
  document.querySelectorAll('[data-store-name]').forEach(element=>{element.textContent=settings.name;});
  document.querySelectorAll('img[data-store-logo]').forEach(image=>{
    image.src=settings.logo||defaultStoreSettings.logo;
    image.alt=`${settings.name} logo`;
    image.onerror=()=>{image.src=defaultStoreSettings.logo;};
  });
  document.querySelectorAll('link[data-store-favicon]').forEach(link=>{link.href=settings.favicon||defaultStoreSettings.favicon||defaultStoreSettings.logo;});
  document.querySelectorAll('[data-store-support-email]').forEach(link=>{
    link.textContent=settings.supportEmail||'';
    link.href=settings.supportEmail?`mailto:${settings.supportEmail}`:'#';
    link.hidden=!settings.supportEmail;
  });
  document.querySelectorAll('[data-store-support-phone]').forEach(link=>{
    link.textContent=settings.supportPhone||'';
    link.href=settings.supportPhone?`tel:${settings.supportPhone.replace(/[^+\d]/g,'')}`:'#';
    link.hidden=!settings.supportPhone;
  });
  document.querySelectorAll('[data-store-support-message]').forEach(element=>{
    element.hidden=!(settings.supportEmail||settings.supportPhone);
  });
  renderHeroSlideshow(settings.heroImages);
  if(document.body.classList.contains('product-page-body')){
    const productName=document.getElementById('productName')?.textContent;
    document.title=productName?`${productName} | ${settings.name}`:`Product | ${settings.name}`;
  }else if(document.body.classList.contains('account-page-body')){
    document.title=`Account | ${settings.name}`;
  }else if(!document.body.classList.contains('admin-page')){
    document.title=`${settings.name} — Grow a happier home`;
  }
}

window.verdantStoreSettingsReady=fetch('/api/store-settings')
  .then(response=>{if(!response.ok)throw new Error('Store settings unavailable');return response.json();})
  .catch(()=>defaultStoreSettings)
  .then(settings=>{
    const normalized={...defaultStoreSettings,...settings};
    window.verdantStoreSettings=normalized;
    applyStoreSettings(normalized);
    return normalized;
  });

const storeLoadingScreen=document.getElementById('storeLoadingScreen');
if(storeLoadingScreen)window.setTimeout(()=>storeLoadingScreen.classList.add('is-hidden'),10000);

window.addEventListener('storage',event=>{
  if(event.key!=='verdantStoreSettingsUpdated'||!event.newValue)return;
  try{
    const settings={...defaultStoreSettings,...JSON.parse(event.newValue)};
    window.verdantStoreSettings=settings;
    applyStoreSettings(settings);
  }catch(_error){}
});
