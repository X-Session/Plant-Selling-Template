const checkoutDialog=document.getElementById('checkoutDialog');
const checkoutForm=document.getElementById('checkoutForm');
const payNowButton=document.getElementById('payNowButton');
const checkoutContext=window.verdantCheckout;
const rememberCustomer=document.getElementById('rememberCustomer');
const forgetCustomer=document.getElementById('forgetCustomer');
const SAVED_CUSTOMER_KEY='verdant-saved-checkout-details';
const ORDER_HISTORY_KEY='verdant-order-history';
const customerFieldNames=['name','email','phone','addressLine1','addressLine2','city','state','postalCode'];

function loadSavedCustomer(){
  try{
    const saved=JSON.parse(localStorage.getItem(SAVED_CUSTOMER_KEY));
    if(!saved||typeof saved!=='object')return;
    customerFieldNames.forEach(name=>{
      if(typeof saved[name]==='string')checkoutForm.elements.namedItem(name).value=saved[name];
    });
    rememberCustomer.checked=true;
    forgetCustomer.hidden=false;
  }catch(_error){
    localStorage.removeItem(SAVED_CUSTOMER_KEY);
  }
}

function saveCustomerLocally(customer){
  if(rememberCustomer.checked){
    const saved=Object.fromEntries(customerFieldNames.map(name=>[name,customer[name]||'']));
    try{
      localStorage.setItem(SAVED_CUSTOMER_KEY,JSON.stringify(saved));
      forgetCustomer.hidden=false;
    }catch(_error){
      checkoutContext.notify('Could not save your details on this device.');
    }
  }else{
    localStorage.removeItem(SAVED_CUSTOMER_KEY);
    forgetCustomer.hidden=true;
  }
}

function saveOrderLocally(order){
  const summary={
    id:order.id,
    items:(order.items||[]).map(item=>({name:item.name,price:item.price,quantity:item.quantity})),
    total:order.total,
    status:order.status,
    createdAt:order.createdAt
  };
  try{
    const saved=JSON.parse(localStorage.getItem(ORDER_HISTORY_KEY)||'[]');
    const history=Array.isArray(saved)?saved.filter(item=>item.id!==summary.id):[];
    localStorage.setItem(ORDER_HISTORY_KEY,JSON.stringify([summary,...history].slice(0,30)));
  }catch(_error){
    checkoutContext.notify('Your order is confirmed, but its history could not be saved on this device.');
  }
}

async function getRazorpayStoreLogo(logo){
  if(logo.startsWith('data:image/'))return logo;
  const url=new URL(logo,window.location.origin).href;
  try{
    const response=await fetch(url);
    if(!response.ok)throw new Error('Logo unavailable');
    const blob=await response.blob();
    return await new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(reader.result);
      reader.onerror=()=>reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }catch(_error){
    return url;
  }
}

function closeCheckout(){
  checkoutDialog.close();
  checkoutForm.reset();
}

document.getElementById('closeCheckout').addEventListener('click',closeCheckout);
document.getElementById('cancelCheckout').addEventListener('click',closeCheckout);
forgetCustomer.addEventListener('click',()=>{
  localStorage.removeItem(SAVED_CUSTOMER_KEY);
  customerFieldNames.forEach(name=>checkoutForm.elements.namedItem(name).value='');
  rememberCustomer.checked=false;
  forgetCustomer.hidden=true;
});

document.getElementById('checkoutButton').addEventListener('click',async()=>{
  if(!checkoutContext.getItems().length){checkoutContext.notify('Your bag is empty.');return;}
  try{
    const response=await fetch('/api/payments/config');
    const config=await response.json();
    if(!response.ok)throw new Error(config.error||'Could not check payment setup.');
    if(!config.enabled)throw new Error('Online payments are not configured. Add Razorpay test keys to .env.');
    if(typeof window.Razorpay!=='function')throw new Error('Razorpay Checkout could not load. Check your internet connection and try again.');
    loadSavedCustomer();
    checkoutDialog.showModal();
  }catch(error){
    checkoutContext.notify(error.message);
  }
});

checkoutForm.addEventListener('submit',async event=>{
  event.preventDefault();
  const items=checkoutContext.getItems();
  if(!items.length){checkoutContext.notify('Your bag is empty.');return;}
  payNowButton.disabled=true;
  payNowButton.textContent='Starting secure payment…';
  const formData=new FormData(checkoutForm);
  const customer=Object.fromEntries([...formData.entries()].filter(([name])=>name!=='rememberCustomer'));
  try{
    const response=await fetch('/api/payments/create-order',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({
        items:items.map(item=>({id:item.id,name:item.name,quantity:item.qty})),
        coupon:checkoutContext.getCouponCode(),
        customer
      })
    });
    const order=await response.json();
    if(!response.ok)throw new Error(order.error||'Could not start payment.');
    saveCustomerLocally(customer);
    const storeSettings=await window.verdantStoreSettingsReady;
    const storeLogo=await getRazorpayStoreLogo(storeSettings.logo);
    checkoutDialog.close();
    const razorpay=new window.Razorpay({
      key:order.keyId,
      amount:order.amount,
      currency:order.currency,
      name:storeSettings.name,
      image:storeLogo,
      description:'Botanical store order',
      order_id:order.orderId,
      prefill:{name:customer.name,email:customer.email,contact:customer.phone},
      theme:{color:'#064d3d'},
      handler:async payment=>{
        try{
          const verificationResponse=await fetch('/api/payments/verify',{
            method:'POST',
            headers:{'Content-Type':'application/json'},
            body:JSON.stringify(payment)
          });
          const verification=await verificationResponse.json();
          if(!verificationResponse.ok)throw new Error(verification.error||'Payment verification failed.');
          saveOrderLocally(verification.order);
          checkoutContext.clearCart();
          if(checkoutDialog.open)checkoutDialog.close();
          checkoutForm.reset();
          checkoutContext.closeBag();
          checkoutContext.notify(`Payment successful. Order ${verification.order.id} confirmed.`);
        }catch(error){
          console.error('Payment verification needs attention:',error);
          checkoutContext.notify(`Payment may have succeeded. Save payment ID ${payment.razorpay_payment_id} and contact support.`);
        }
      }
    });
    razorpay.on('payment.failed',payment=>{
      checkoutContext.notify(payment.error?.description||'Payment was not completed. You can try again.');
    });
    razorpay.open();
  }catch(error){
    checkoutContext.notify(error.message);
  }finally{
    payNowButton.disabled=false;
    payNowButton.textContent='Continue to payment';
  }
});