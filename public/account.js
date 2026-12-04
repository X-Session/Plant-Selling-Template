const SAVED_CUSTOMER_KEY='verdant-saved-checkout-details';
const ORDER_HISTORY_KEY='verdant-order-history';
const detailsContainer=document.getElementById('accountDetails');
const detailsEmpty=document.getElementById('accountDetailsEmpty');
const ordersContainer=document.getElementById('accountOrders');
const ordersEmpty=document.getElementById('accountOrdersEmpty');
const forgetCustomerButton=document.getElementById('forgetCustomer');

function readLocalValue(key,fallback){
  try{
    const value=JSON.parse(localStorage.getItem(key));
    return value??fallback;
  }catch(_error){
    return fallback;
  }
}

function addDetail(label,value){
  if(typeof value!=='string'||!value.trim())return;
  const row=document.createElement('div');
  const term=document.createElement('dt');
  const description=document.createElement('dd');
  row.className='account-detail';
  term.textContent=label;
  description.textContent=value;
  row.append(term,description);
  detailsContainer.append(row);
}

function renderDetails(){
  const customer=readLocalValue(SAVED_CUSTOMER_KEY,null);
  detailsContainer.replaceChildren();
  if(!customer||typeof customer!=='object'){
    detailsEmpty.hidden=false;
    forgetCustomerButton.hidden=true;
    return;
  }
  const address=[customer.addressLine1,customer.addressLine2,customer.city,customer.state,customer.postalCode].filter(value=>typeof value==='string'&&value.trim()).join(', ');
  addDetail('Name',customer.name);
  addDetail('Email',customer.email);
  addDetail('Phone',customer.phone);
  addDetail('Delivery address',address);
  detailsEmpty.hidden=detailsContainer.childElementCount>0;
  forgetCustomerButton.hidden=detailsContainer.childElementCount===0;
}

function formatMoney(value){
  return new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(Number(value)||0);
}

function formatDate(value){
  const date=new Date(value);
  return Number.isNaN(date.getTime())?'Date unavailable':date.toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'});
}

function renderOrders(){
  const saved=readLocalValue(ORDER_HISTORY_KEY,[]);
  const orders=Array.isArray(saved)?saved.filter(order=>order&&typeof order.id==='string'):[];
  ordersContainer.replaceChildren();
  document.getElementById('orderCount').textContent=`${orders.length} ${orders.length===1?'order':'orders'}`;
  ordersEmpty.hidden=orders.length>0;
  orders.forEach(order=>{
    const article=document.createElement('article');
    const heading=document.createElement('div');
    const title=document.createElement('h3');
    const date=document.createElement('time');
    const total=document.createElement('div');
    const status=document.createElement('span');
    const items=document.createElement('ul');
    article.className='account-order';
    heading.className='account-order-heading';
    title.textContent=`Order ${order.id}`;
    date.textContent=formatDate(order.createdAt);
    date.dateTime=order.createdAt||'';
    total.className='account-order-total';
    total.textContent=formatMoney(order.total);
    status.className='account-order-status';
    status.textContent=typeof order.status==='string'?order.status:'Confirmed';
    items.className='account-order-items';
    heading.append(title,date);
    const summary=document.createElement('div');
    summary.append(total,status);
    heading.append(summary);
    (Array.isArray(order.items)?order.items:[]).forEach(item=>{
      const row=document.createElement('li');
      const name=document.createElement('span');
      const quantity=document.createElement('span');
      row.className='account-order-item';
      name.textContent=typeof item.name==='string'?item.name:'Item';
      quantity.textContent=`x ${Math.max(1,Number(item.quantity)||1)}`;
      row.append(name,quantity);
      items.append(row);
    });
    article.append(heading,items);
    ordersContainer.append(article);
  });
}

forgetCustomerButton.addEventListener('click',()=>{
  localStorage.removeItem(SAVED_CUSTOMER_KEY);
  renderDetails();
});

window.addEventListener('storage',event=>{
  if(event.key===SAVED_CUSTOMER_KEY)renderDetails();
  if(event.key===ORDER_HISTORY_KEY)renderOrders();
});

renderDetails();
renderOrders();