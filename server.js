const express = require("express");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const Razorpay = require("razorpay");

require("dotenv").config({ path: path.join(__dirname, ".env") });

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, "public", "products.json");
const ORDERS_FILE = path.join(__dirname, "orders.json");
const LEGACY_ORDERS_FILE = path.join(__dirname, "public", "orders.json");
const COUPONS_FILE = path.join(__dirname, "coupons.json");
const PENDING_PAYMENTS_FILE = path.join(__dirname, "pending-payments.json");
const STORE_SETTINGS_FILE = path.join(__dirname, "store-settings.json");
const DEFAULT_STORE_SETTINGS = {
  name: "Verdant",
  logo: "/images/verdant-mark.svg",
  favicon: "/images/verdant-mark.svg",
  heroImages: ["/images/hero-garden.svg"],
  heroSlideInterval: 5,
  heroTitle: "Good things grow here.",
  heroHeight: 500,
  heroDescription: "Thoughtfully picked plants and everything you need to help them thrive. A happier home is just one leaf away.",
  showHeroSection: true,
  showPromiseStrip: true,
  showCategoriesSection: true,
  categoriesDesign: "original",
  disabledCategories: [],
  showCategoryTileBackground: true,
  showCategoryTileBorder: true,
  categoryTileWidth: 180,
  categoryTileHeight: 132,
  categoryTileGap: 12,
  categoryTitlePosition: "bottom",
  categorySectionTitlePosition: "top",
  showHomeLoadingScreen: true,
  supportEmail: "hello@verdant.example",
  supportPhone: ""
};

app.use(express.json({ limit: "5mb" }));
app.use(express.urlencoded({ extended: true }));
app.use((req, res, next) => {
  if (req.path === "/orders.json") return res.sendStatus(404);
  next();
});
app.use(express.static(path.join(__dirname, "public")));

function readProducts() {
  return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
}

function readOrders() {
  if (!fs.existsSync(ORDERS_FILE)) {
    const legacyOrders = fs.existsSync(LEGACY_ORDERS_FILE)
      ? JSON.parse(fs.readFileSync(LEGACY_ORDERS_FILE, "utf8"))
      : [];
    fs.writeFileSync(ORDERS_FILE, JSON.stringify(legacyOrders, null, 2));
  }
  return JSON.parse(fs.readFileSync(ORDERS_FILE, "utf8"));
}

function writeProducts(products) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(products, null, 2));
}

function writeOrders(orders) {
  fs.writeFileSync(ORDERS_FILE, JSON.stringify(orders, null, 2));
}

function readCoupons() {
  if (!fs.existsSync(COUPONS_FILE)) fs.writeFileSync(COUPONS_FILE, "[]");
  return JSON.parse(fs.readFileSync(COUPONS_FILE, "utf8"));
}

function writeCoupons(coupons) {
  fs.writeFileSync(COUPONS_FILE, JSON.stringify(coupons, null, 2));
}

function readPendingPayments() {
  if (!fs.existsSync(PENDING_PAYMENTS_FILE)) fs.writeFileSync(PENDING_PAYMENTS_FILE, "{}");
  return JSON.parse(fs.readFileSync(PENDING_PAYMENTS_FILE, "utf8"));
}

function writePendingPayments(payments) {
  fs.writeFileSync(PENDING_PAYMENTS_FILE, JSON.stringify(payments, null, 2));
}

function readStoreSettings() {
  if (!fs.existsSync(STORE_SETTINGS_FILE)) {
    fs.writeFileSync(STORE_SETTINGS_FILE, JSON.stringify(DEFAULT_STORE_SETTINGS, null, 2));
  }
  return { ...DEFAULT_STORE_SETTINGS, ...JSON.parse(fs.readFileSync(STORE_SETTINGS_FILE, "utf8")) };
}

function writeStoreSettings(settings) {
  fs.writeFileSync(STORE_SETTINGS_FILE, JSON.stringify(settings, null, 2));
}

function isValidStoreLogo(logo) {
  if (/^data:image\/(png|jpeg|webp|svg\+xml|x-icon|vnd\.microsoft\.icon);base64,[A-Za-z0-9+/=]+$/.test(logo)) return logo.length <= 4_194_304;
  if (logo.startsWith("/images/") && !logo.includes("..")) return true;
  try {
    return new URL(logo).protocol === "https:";
  } catch (_error) {
    return false;
  }
}

function makeId(name) {
  const slug = String(name).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${slug || "product"}-${Date.now().toString(36)}`;
}

function calculateCoupon(code, subtotal) {
  const coupon = readCoupons().find(item => item.code === code);
  if (!coupon || !coupon.active) return { error: "This coupon code is invalid or inactive." };
  if (coupon.expiresAt && new Date(`${coupon.expiresAt}T23:59:59.999`) < new Date()) {
    return { error: "This coupon has expired." };
  }
  if (subtotal < coupon.minimumPurchase) {
    return { error: `This coupon requires a minimum purchase of ₹${coupon.minimumPurchase}.` };
  }
  const rawDiscount = coupon.type === "percent" ? subtotal * coupon.value / 100 : coupon.value;
  const discount = Math.round(Math.min(subtotal, rawDiscount) * 100) / 100;
  return {
    coupon: {
      code: coupon.code,
      type: coupon.type,
      value: coupon.value,
      minimumPurchase: coupon.minimumPurchase
    },
    discount,
    total: Math.max(0, Math.round((subtotal - discount) * 100) / 100)
  };
}

function calculateBasket(items, couponCode = "") {
  if (!Array.isArray(items) || items.length === 0) return { error: "Your cart is empty." };
  const catalogue = readProducts();
  const orderItems = [];
  let subtotal = 0;
  for (const item of items) {
    const product = catalogue.find(candidate => candidate.id === item.id) || catalogue.find(candidate => candidate.name.toLowerCase() === String(item.name || "").trim().toLowerCase());
    const quantity = Number(item.quantity);
    if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      return { error: "Invalid product or quantity in cart." };
    }
    subtotal += product.price * quantity;
    orderItems.push({ id: product.id, name: product.name, price: product.price, quantity });
  }
  let discount = 0;
  let total = subtotal;
  if (couponCode) {
    const result = calculateCoupon(couponCode, subtotal);
    if (result.error) return result;
    discount = result.discount;
    total = result.total;
  }
  return { items: orderItems, subtotal, discount, total, coupon: couponCode || null };
}

function normalizeCustomer(input = {}) {
  const customer = {
    name: String(input.name || "").trim(),
    email: String(input.email || "").trim().toLowerCase(),
    phone: String(input.phone || "").replace(/\D/g, ""),
    addressLine1: String(input.addressLine1 || "").trim(),
    addressLine2: String(input.addressLine2 || "").trim(),
    city: String(input.city || "").trim(),
    state: String(input.state || "").trim(),
    postalCode: String(input.postalCode || "").trim()
  };
  if (customer.name.length < 2 || customer.name.length > 100) return { error: "Enter your full name." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) return { error: "Enter a valid email address." };
  if (!/^\d{10}$/.test(customer.phone)) return { error: "Enter a valid 10-digit phone number." };
  if (!customer.addressLine1 || customer.addressLine1.length > 200) return { error: "Enter a valid delivery address." };
  if (customer.addressLine2.length > 200 || !customer.city || !customer.state || !/^\d{6}$/.test(customer.postalCode)) {
    return { error: "Enter your city, state, and valid 6-digit PIN code." };
  }
  return customer;
}

function getRazorpayClient() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) return null;
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

// Health check
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", app: "Verdant Storefront API" });
});

app.get("/api/store-settings", (_req, res) => {
  res.json(readStoreSettings());
});

app.put("/api/admin/store-settings", (req, res) => {
  const current = readStoreSettings();
  const name = String(req.body.name ?? current.name).trim();
  const logo = String(req.body.logo ?? current.logo).trim();
  const favicon = String(req.body.favicon ?? current.favicon).trim();
  const heroImages = req.body.heroImages === undefined ? current.heroImages : req.body.heroImages;
  const heroSlideInterval = Number(req.body.heroSlideInterval ?? current.heroSlideInterval);
  const heroTitle = String(req.body.heroTitle ?? current.heroTitle ?? "Good things grow here.").trim();
  const heroHeight = Number(req.body.heroHeight ?? current.heroHeight ?? 500);
  const heroDescription = String(req.body.heroDescription ?? current.heroDescription ?? "").trim();
  const showHeroSection = req.body.showHeroSection ?? current.showHeroSection;
  const showPromiseStrip = req.body.showPromiseStrip ?? current.showPromiseStrip;
  const showCategoriesSection = req.body.showCategoriesSection ?? current.showCategoriesSection;
  const categoriesDesign = req.body.categoriesDesign ?? current.categoriesDesign;
  const disabledCategories = req.body.disabledCategories ?? current.disabledCategories ?? [];
  const showCategoryTileBackground = req.body.showCategoryTileBackground ?? current.showCategoryTileBackground;
  const showCategoryTileBorder = req.body.showCategoryTileBorder ?? current.showCategoryTileBorder;
  const categoryTileWidth = Number(req.body.categoryTileWidth ?? current.categoryTileWidth ?? 180);
  const categoryTileHeight = Number(req.body.categoryTileHeight ?? current.categoryTileHeight ?? 132);
  const categoryTileGap = Number(req.body.categoryTileGap ?? current.categoryTileGap ?? 12);
  const categoryTitlePosition = req.body.categoryTitlePosition ?? current.categoryTitlePosition;
  const categorySectionTitlePosition = req.body.categorySectionTitlePosition ?? current.categorySectionTitlePosition ?? "top";
  const showHomeLoadingScreen = req.body.showHomeLoadingScreen ?? current.showHomeLoadingScreen;
  const supportEmail = String(req.body.supportEmail ?? current.supportEmail).trim().toLowerCase();
  const supportPhone = String(req.body.supportPhone ?? current.supportPhone).trim();
  if (name.length < 2 || name.length > 80) {
    return res.status(400).json({ error: "Store name must be between 2 and 80 characters." });
  }
  if (!isValidStoreLogo(logo)) {
    return res.status(400).json({ error: "Choose a valid logo image or an HTTPS image URL." });
  }
  if (!isValidStoreLogo(favicon)) {
    return res.status(400).json({ error: "Choose a valid favicon or an HTTPS image URL." });
  }
  if (!Array.isArray(heroImages) || heroImages.length > 5 || heroImages.some(image => typeof image !== "string" || !isValidStoreLogo(image))) {
    return res.status(400).json({ error: "Add up to five valid hero images." });
  }
  if (!Number.isInteger(heroSlideInterval) || heroSlideInterval < 2 || heroSlideInterval > 120) {
    return res.status(400).json({ error: "Hero image interval must be between 2 and 120 seconds." });
  }
  if (typeof showHeroSection !== "boolean" || typeof showPromiseStrip !== "boolean" || typeof showCategoriesSection !== "boolean" || typeof showHomeLoadingScreen !== "boolean" || typeof showCategoryTileBackground !== "boolean" || typeof showCategoryTileBorder !== "boolean") {
    return res.status(400).json({ error: "Homepage section visibility settings must be boolean values." });
  }
  if (!['original', 'tiles'].includes(categoriesDesign)) {
    return res.status(400).json({ error: "Choose a valid category design." });
  }
  if (!['top', 'side', 'bottom'].includes(categoryTitlePosition)) {
    return res.status(400).json({ error: "Choose a valid category title position." });
  }
  if (!['top', 'bottom'].includes(categorySectionTitlePosition)) {
    return res.status(400).json({ error: "Choose a valid category section title position." });
  }
  const validCategories = ["Plants", "Pots", "Soil", "Care", "Seeds", "Garden Tools"];
  if (!Array.isArray(disabledCategories) || disabledCategories.some(category => !validCategories.includes(category))) {
    return res.status(400).json({ error: "Choose valid categories to hide." });
  }
  if (Buffer.byteLength(JSON.stringify({ logo, favicon, heroImages }), "utf8") > 4_800_000) {
    return res.status(413).json({ error: "The combined store images are too large. Use smaller images or HTTPS URLs." });
  }
  if (supportEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail)) {
    return res.status(400).json({ error: "Enter a valid support email address." });
  }
  if (supportPhone && !/^[+0-9(). -]{7,24}$/.test(supportPhone)) {
    return res.status(400).json({ error: "Enter a valid support phone number." });
  }
  if (heroTitle.length < 2 || heroTitle.length > 120) {
    return res.status(400).json({ error: "Hero title must be between 2 and 120 characters." });
  }
  if (!Number.isInteger(heroHeight) || heroHeight < 300 || heroHeight > 900) {
    return res.status(400).json({ error: "Hero height must be between 300 and 900 pixels." });
  }
  if (heroDescription.length > 300) {
    return res.status(400).json({ error: "Hero description must be 300 characters or fewer." });
  }
  const settings = { name, logo, favicon, heroImages, heroSlideInterval, heroTitle, heroHeight, heroDescription, showHeroSection, showPromiseStrip, showCategoriesSection, categoriesDesign, disabledCategories: [...new Set(disabledCategories)], showCategoryTileBackground, showCategoryTileBorder, categoryTileWidth, categoryTileHeight, categoryTileGap, categoryTitlePosition, categorySectionTitlePosition, showHomeLoadingScreen, supportEmail, supportPhone };
  writeStoreSettings(settings);
  res.json(settings);
});

// Product catalogue with optional category and search filters
app.get("/api/products", (req, res) => {
  let products = readProducts();
  const category = (req.query.category || "").toLowerCase();
  const search = (req.query.search || "").toLowerCase();

  if (category && category !== "all") {
    products = products.filter(p => p.category.toLowerCase() === category);
  }
  if (search) {
    products = products.filter(p =>
      `${p.name} ${p.description} ${p.category}`.toLowerCase().includes(search)
    );
  }
  res.json({ count: products.length, products });
});

// Newsletter demo endpoint. Connect an email provider/database for production.
app.post("/api/newsletter", (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Please provide a valid email address." });
  }
  res.status(201).json({
    message: "Thanks for subscribing!",
    email,
    note: "Demo endpoint: connect your email service or database to persist subscribers."
  });
});

app.get("/api/admin/coupons", (_req, res) => {
  res.json(readCoupons());
});

app.post("/api/admin/coupons", (req, res) => {
  const code = String(req.body.code || "").trim().toUpperCase();
  const type = String(req.body.type || "");
  const value = Number(req.body.value);
  const minimumPurchase = Number(req.body.minimumPurchase || 0);
  const expiresAt = String(req.body.expiresAt || "").trim();
  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) {
    return res.status(400).json({ error: "Coupon codes must be 3–30 letters, numbers, hyphens, or underscores." });
  }
  if (!['percent', 'fixed'].includes(type) || !Number.isFinite(value) || value <= 0 || (type === 'percent' && value > 100)) {
    return res.status(400).json({ error: "Enter a valid discount amount." });
  }
  if (!Number.isFinite(minimumPurchase) || minimumPurchase < 0) {
    return res.status(400).json({ error: "Minimum purchase must be zero or more." });
  }
  if (expiresAt && (!/^\d{4}-\d{2}-\d{2}$/.test(expiresAt) || Number.isNaN(Date.parse(`${expiresAt}T00:00:00`)))) {
    return res.status(400).json({ error: "Enter a valid expiry date." });
  }
  const coupons = readCoupons();
  if (coupons.some(coupon => coupon.code === code)) {
    return res.status(409).json({ error: "A coupon with this code already exists." });
  }
  const coupon = {
    id: makeId(code),
    code,
    type,
    value,
    minimumPurchase,
    expiresAt,
    active: req.body.active !== false,
    createdAt: new Date().toISOString()
  };
  coupons.push(coupon);
  writeCoupons(coupons);
  res.status(201).json(coupon);
});

app.patch("/api/admin/coupons/:id", (req, res) => {
  const coupons = readCoupons();
  const coupon = coupons.find(item => item.id === req.params.id);
  if (!coupon) return res.status(404).json({ error: "Coupon not found." });
  if (typeof req.body.active !== "boolean") return res.status(400).json({ error: "Active status must be true or false." });
  coupon.active = req.body.active;
  writeCoupons(coupons);
  res.json(coupon);
});

app.delete("/api/admin/coupons/:id", (req, res) => {
  const coupons = readCoupons();
  const next = coupons.filter(item => item.id !== req.params.id);
  if (next.length === coupons.length) return res.status(404).json({ error: "Coupon not found." });
  writeCoupons(next);
  res.status(204).end();
});

app.post("/api/coupons/validate", (req, res) => {
  const code = String(req.body.code || "").trim().toUpperCase();
  const subtotal = Number(req.body.subtotal);
  if (!code || !Number.isFinite(subtotal) || subtotal < 0) {
    return res.status(400).json({ error: "Enter a coupon code and valid cart subtotal." });
  }
  const result = calculateCoupon(code, subtotal);
  if (result.error) return res.status(400).json({ error: result.error });
  res.json(result);
});

app.get("/api/payments/config", (_req, res) => {
  const enabled = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
  res.json({ enabled, keyId: enabled ? process.env.RAZORPAY_KEY_ID : null, currency: "INR" });
});

app.post("/api/payments/create-order", async (req, res) => {
  const razorpay = getRazorpayClient();
  if (!razorpay) return res.status(503).json({ error: "Online payments are not configured. Add Razorpay test keys to your .env file." });
  const customer = normalizeCustomer(req.body.customer);
  if (customer.error) return res.status(400).json({ error: customer.error });
  const couponCode = String(req.body.coupon || "").trim().toUpperCase();
  const basket = calculateBasket(req.body.items, couponCode);
  if (basket.error) return res.status(400).json({ error: basket.error });
  const amount = Math.round(basket.total * 100);
  if (amount < 100) return res.status(400).json({ error: "The order total must be at least ₹1 to use Razorpay checkout." });

  try {
    const receipt = `vd_${Date.now().toString(36)}`;
    const paymentOrder = await razorpay.orders.create({
      amount,
      currency: "INR",
      receipt,
      notes: { coupon: couponCode || "", item_count: String(basket.items.length) }
    });
    const pendingPayments = readPendingPayments();
    pendingPayments[paymentOrder.id] = {
      ...basket,
      customer,
      amount,
      createdAt: new Date().toISOString()
    };
    writePendingPayments(pendingPayments);
    res.status(201).json({
      keyId: process.env.RAZORPAY_KEY_ID,
      orderId: paymentOrder.id,
      amount: paymentOrder.amount,
      currency: paymentOrder.currency,
      customer,
      subtotal: basket.subtotal,
      discount: basket.discount,
      total: basket.total
    });
  } catch (error) {
    console.error("Razorpay order creation failed:", error.message);
    res.status(502).json({ error: "Could not start payment. Check your Razorpay test keys and try again." });
  }
});

app.post("/api/payments/verify", async (req, res) => {
  const razorpay = getRazorpayClient();
  if (!razorpay) return res.status(503).json({ error: "Online payments are not configured." });
  const orderId = String(req.body.razorpay_order_id || "");
  const paymentId = String(req.body.razorpay_payment_id || "");
  const signature = String(req.body.razorpay_signature || "");
  if (!orderId || !paymentId || !/^[a-f0-9]{64}$/i.test(signature)) {
    return res.status(400).json({ error: "Payment verification details are incomplete." });
  }
  const expectedSignature = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  if (!crypto.timingSafeEqual(Buffer.from(expectedSignature, "hex"), Buffer.from(signature, "hex"))) {
    return res.status(400).json({ error: "Payment signature is invalid." });
  }

  const orders = readOrders();
  const existingOrder = orders.find(order => order.paymentId === paymentId);
  if (existingOrder) return res.json({ message: "Payment already verified.", order: existingOrder });
  const pendingPayments = readPendingPayments();
  const pending = pendingPayments[orderId];
  if (!pending) return res.status(404).json({ error: "Payment order was not found or has already expired." });

  try {
    let payment = await razorpay.payments.fetch(paymentId);
    if (payment.order_id !== orderId || Number(payment.amount) !== pending.amount || payment.currency !== "INR") {
      return res.status(400).json({ error: "Payment details do not match this order." });
    }
    if (payment.status === "authorized") {
      payment = await razorpay.payments.capture(paymentId, pending.amount, "INR");
    }
    if (payment.status !== "captured") return res.status(400).json({ error: "Payment has not been captured." });

    const order = {
      id: makeId("order"),
      items: pending.items,
      subtotal: pending.subtotal,
      discount: pending.discount,
      coupon: pending.coupon,
      total: pending.total,
      currency: "INR",
      status: "Pending",
      paymentStatus: "captured",
      paymentId,
      paymentOrderId: orderId,
      customer: {
        name: pending.customer.name,
        email: pending.customer.email,
        phone: pending.customer.phone
      },
      shippingAddress: {
        addressLine1: pending.customer.addressLine1,
        addressLine2: pending.customer.addressLine2,
        city: pending.customer.city,
        state: pending.customer.state,
        postalCode: pending.customer.postalCode,
        country: "India"
      },
      createdAt: new Date().toISOString()
    };
    orders.unshift(order);
    writeOrders(orders);
    delete pendingPayments[orderId];
    writePendingPayments(pendingPayments);
    res.json({ message: "Payment verified and order placed.", order });
  } catch (error) {
    console.error("Razorpay payment verification failed:", error.message);
    res.status(502).json({ error: "Could not verify payment with Razorpay. Contact support before retrying." });
  }
});

app.post("/api/orders", (_req, res) => {
  res.status(410).json({ error: "Demo checkout is disabled. Use the Razorpay checkout flow." });
});

// Admin product management
app.post("/api/products", (req, res) => {
  const products = readProducts();
  const name = String(req.body.name || "").trim();
  const category = String(req.body.category || "").trim();
  const price = Number(req.body.price);
  const originalPrice = Number(req.body.originalPrice || price);
  const discount = Number(req.body.discount || 0);
  if (!name || !category || !Number.isFinite(price) || price < 0) {
    return res.status(400).json({ error: "Name, category and a valid price are required." });
  }
  const product = {
    id: makeId(name), name, category, price,
    originalPrice: originalPrice > 0 ? originalPrice : price,
    discount: Math.max(0, Math.min(100, discount)),
    rating: Number(req.body.rating || 5),
    reviews: Number(req.body.reviews || 0),
    description: String(req.body.description || "Freshly added to the Verdant collection."),
    image: String(req.body.image || "")
  };
  products.push(product);
  writeProducts(products);
  res.status(201).json(product);
});

app.put("/api/products/:id", (req, res) => {
  const products = readProducts();
  const index = products.findIndex(p => p.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: "Product not found." });
  const current = products[index];
  const price = req.body.price === undefined ? current.price : Number(req.body.price);
  if (!Number.isFinite(price) || price < 0) return res.status(400).json({ error: "Invalid price." });
  products[index] = {
    ...current,
    name: String(req.body.name ?? current.name).trim(),
    category: String(req.body.category ?? current.category).trim(),
    price,
    originalPrice: Number(req.body.originalPrice ?? current.originalPrice),
    discount: Number(req.body.discount ?? current.discount ?? 0),
    rating: Number(req.body.rating ?? current.rating),
    reviews: Number(req.body.reviews ?? current.reviews),
    description: String(req.body.description ?? current.description),
    image: String(req.body.image ?? current.image)
  };
  writeProducts(products);
  res.json(products[index]);
});

app.delete("/api/products/:id", (req, res) => {
  const products = readProducts();
  const next = products.filter(p => p.id !== req.params.id);
  if (next.length === products.length) return res.status(404).json({ error: "Product not found." });
  writeProducts(next);
  res.status(204).end();
});

app.get("/api/admin/orders", (_req, res) => {
  const pendingOrders = Object.entries(readPendingPayments()).map(([paymentOrderId, pending]) => ({
    id: `PAY-${paymentOrderId}`,
    paymentOrderId,
    items: pending.items,
    subtotal: pending.subtotal,
    discount: pending.discount,
    coupon: pending.coupon,
    total: pending.total,
    currency: "INR",
    status: "Awaiting payment",
    paymentStatus: "pending",
    customer: {
      name: pending.customer.name,
      email: pending.customer.email,
      phone: pending.customer.phone
    },
    shippingAddress: {
      addressLine1: pending.customer.addressLine1,
      addressLine2: pending.customer.addressLine2,
      city: pending.customer.city,
      state: pending.customer.state,
      postalCode: pending.customer.postalCode,
      country: "India"
    },
    createdAt: pending.createdAt
  }));
  res.json([...readOrders(), ...pendingOrders].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
});

app.get("/api/orders", (_req, res) => {
  res.json(readOrders());
});

app.patch("/api/orders/:id/status", (req, res) => {
  const allowed = ["Pending", "Processing", "Shipped", "Delivered", "Cancelled"];
  const status = String(req.body.status || "");
  if (!allowed.includes(status)) return res.status(400).json({ error: "Invalid order status." });
  const orders = readOrders();
  const order = orders.find(item => item.id === req.params.id);
  if (!order) return res.status(404).json({ error: "Order not found." });
  order.status = status;
  order.updatedAt = new Date().toISOString();
  writeOrders(orders);
  res.json(order);
});

app.delete("/api/admin/orders/:id", (req, res) => {
  if (req.params.id.startsWith("PAY-")) {
    return res.status(409).json({ error: "This payment is still in progress and cannot be deleted yet." });
  }
  const orders = readOrders();
  const next = orders.filter(order => order.id !== req.params.id);
  if (next.length === orders.length) return res.status(404).json({ error: "Order not found." });
  writeOrders(next);
  res.status(204).end();
});

// Create and persist storefront checkout orders for the admin dashboard to track.
app.post("/api/admin/orders", (req, res) => {
  const items = req.body.items;
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "Your cart is empty." });
  }
  const catalogue = readProducts();
  let total = 0;
  const orderItems = [];
  for (const item of items) {
    const product = catalogue.find(p => p.id === item.id) || catalogue.find(p => p.name.toLowerCase() === String(item.name || "").trim().toLowerCase());
    const quantity = Number(item.quantity);
    if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      return res.status(400).json({ error: "Invalid product or quantity in cart." });
    }
    total += product.price * quantity;
    orderItems.push({ id: product.id, name: product.name, price: product.price, quantity });
  }
  const orderId = `VD-${Date.now().toString().slice(-8)}`;
  const newOrder = {
    id: orderId,
    items: orderItems,
    total,
    currency: "INR",
    status: "Pending",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  const orders = readOrders();
  orders.unshift(newOrder);
  writeOrders(orders);
  res.status(201).json({
    message: "Order placed successfully.",
    order: newOrder
  });
});

app.get("/sitemap.xml", (req, res) => {
  const host = req.get("x-forwarded-host") || req.get("host") || "localhost:3000";
  const protocol = req.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  const base = `${protocol}://${host}`;
  const paths = ["", "/about.html", "/contact.html", "/faq.html", "/plant-care.html", "/shipping-returns.html", "/refund-cancellation.html", "/privacy.html", "/terms.html"];
  res.type("application/xml").send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(path => `<url><loc>${base}${path}</loc></url>`).join("")}</urlset>`);
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`Verdant is running at http://localhost:${PORT}`);
});
