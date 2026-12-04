const defaultStoreSettings={name:'Verdant',logo:'/images/verdant-mark.svg',supportEmail:'hello@verdant.example',supportPhone:''};

function applyStoreSettings(settings){
  document.querySelectorAll('[data-store-name]').forEach(element=>{element.textContent=settings.name;});
  document.querySelectorAll('img[data-store-logo]').forEach(image=>{
    image.src=settings.logo||defaultStoreSettings.logo;
    image.alt=`${settings.name} logo`;
    image.onerror=()=>{image.src=defaultStoreSettings.logo;};
  });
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
  if(document.body.classList.contains('product-page-body')){
    const productName=document.getElementById('productName')?.textContent;
    document.title=productName?`${productName} | ${settings.name}`:`Product | ${settings.name}`;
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
