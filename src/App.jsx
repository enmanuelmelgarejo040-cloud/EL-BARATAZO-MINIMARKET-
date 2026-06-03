import React, { useEffect, useMemo, useRef, useState } from "react";
import { BrowserMultiFormatReader } from "@zxing/browser";
import "./style.css";

const PRODUCT_KEY = "baratazo_products_v2";
const SALES_KEY = "baratazo_sales_v2";
const CLIENTS_KEY = "baratazo_clients_v2";

const BUSINESS = {
  name: "EL BARATAZO MINIMARKET",
  ruc: "2206422-2",
  address: "Amistad y 16 de Agosto",
  phone: "981311364",
};

const CATEGORIES = ["Almacén", "Bebidas", "Carnicería", "Verduras", "Frutas", "Lácteos", "Limpieza", "Panificados", "Congelados", "Otros"];

const EMPTY_PRODUCT = {
  barcode: "",
  name: "",
  price: "",
  cost: "",
  stock: "",
  minStock: "3",
  unitType: "unit",
  category: "Almacén",
  expiryDate: "",
  photo: "",
};

const EMPTY_CLIENT = { name: "", document: "", phone: "", address: "" };

function money(value) {
  return `${new Intl.NumberFormat("es-PY").format(Number(value || 0))} Gs`;
}

function unit(item) {
  return (item?.unitType || "unit") === "weight" ? "kg" : "unid.";
}

function normalizeDoc(value) {
  return String(value || "").replace(/[^0-9]/g, "");
}

function sameDay(a, b) {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

function esc(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function ticketText(sale) {
  if (!sale) return "";
  const lines = [
    BUSINESS.name,
    `RUC: ${BUSINESS.ruc}`,
    `Dirección: ${BUSINESS.address}`,
    `Tel: ${BUSINESS.phone}`,
    "Ticket de venta",
    `Nro: ${sale.number}`,
    `Fecha: ${new Date(sale.date).toLocaleString("es-PY")}`,
    `Pago: ${sale.paymentMethod}`,
    ...(sale.paymentMethod === "efectivo" ? [`Recibido: ${money(sale.cashReceived || 0)}`, `Vuelto: ${money(sale.changeDue || 0)}`] : []),
    `Cliente: ${sale.client?.name || "Consumidor final"}`,
  ];

  if (sale.client?.document) lines.push(`RUC/CI: ${sale.client.document}`);
  if (sale.client?.phone) lines.push(`Tel. cliente: ${sale.client.phone}`);
  if (sale.client?.address) lines.push(`Dir. cliente: ${sale.client.address}`);

  lines.push("------------------------------");
  sale.items.forEach((item) => {
    lines.push(item.name);
    lines.push(`${item.qty} ${unit(item)} x ${money(item.price)} = ${money(Number(item.qty) * Number(item.price))}`);
  });
  lines.push("------------------------------");
  lines.push(`TOTAL: ${money(sale.total)}`);
  lines.push("Gracias por su compra");
  lines.push("Vuelva pronto");
  return lines.join("\n");
}

function ticketHtml(sale) {
  const rows = sale.items.map((item) => `
    <div class="item">
      <div class="item-name">${esc(item.name)}</div>
      <div class="item-line">
        <span>${esc(item.qty)} ${esc(unit(item))} x ${esc(money(item.price))}</span>
        <strong>${esc(money(Number(item.qty) * Number(item.price)))}</strong>
      </div>
    </div>
  `).join("");

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Ticket</title>
<style>
@page { size: 58mm auto; margin: 0; }
* { box-sizing: border-box; }
body { width: 58mm; margin: 0; padding: 6px; font-family: Arial, sans-serif; font-size: 10.5px; color: #000; background: #fff; }
.center { text-align: center; }
.business { font-size: 15px; font-weight: 900; text-transform: uppercase; line-height: 1.15; }
.sub { font-size: 9.5px; margin-top: 2px; }
.line { border-top: 1px dashed #000; margin: 7px 0; }
.row { display: flex; justify-content: space-between; gap: 5px; margin: 3px 0; }
.item { margin: 6px 0; }
.item-name { font-weight: 700; text-transform: uppercase; word-break: break-word; }
.item-line { display: flex; justify-content: space-between; gap: 5px; }
.total { font-size: 15px; font-weight: 900; }
.thanks { margin-top: 9px; font-weight: 700; }
.small { font-size: 9px; }
</style>
</head>
<body>
  <div class="center">
    <div class="business">El Baratazo<br/>Minimarket</div>
    <div class="sub">Ticket de venta</div>
    <div class="sub">RUC: ${esc(BUSINESS.ruc)}</div>
    <div class="sub">Dirección: ${esc(BUSINESS.address)}</div>
    <div class="sub">Tel: ${esc(BUSINESS.phone)}</div>
  </div>
  <div class="line"></div>
  <div><strong>Cliente:</strong> ${esc(sale.client?.name || "Consumidor final")}</div>
  ${sale.client?.document ? `<div><strong>RUC/CI:</strong> ${esc(sale.client.document)}</div>` : ""}
  ${sale.client?.phone ? `<div><strong>Tel:</strong> ${esc(sale.client.phone)}</div>` : ""}
  ${sale.client?.address ? `<div><strong>Dir:</strong> ${esc(sale.client.address)}</div>` : ""}
  <div class="line"></div>
  <div class="row"><span>Nro:</span><strong>${esc(sale.number)}</strong></div>
  <div class="row"><span>Fecha:</span><span>${esc(new Date(sale.date).toLocaleString("es-PY"))}</span></div>
  <div class="row"><span>Pago:</span><strong>${esc(sale.paymentMethod)}</strong></div>
  ${sale.paymentMethod === "efectivo" ? `<div class="row"><span>Recibido:</span><strong>${esc(money(sale.cashReceived || 0))}</strong></div>` : ""}
  ${sale.paymentMethod === "efectivo" ? `<div class="row"><span>Vuelto:</span><strong>${esc(money(sale.changeDue || 0))}</strong></div>` : ""}
  <div class="line"></div>
  ${rows}
  <div class="line"></div>
  <div class="row total"><span>TOTAL</span><span>${esc(money(sale.total))}</span></div>
  <div class="line"></div>
  <div class="center thanks">¡Gracias por su compra!</div>
  <div class="center small">Vuelva pronto</div>
<script>
window.onload = function() {
  window.focus();
  setTimeout(function(){ window.print(); }, 250);
};
</script>
</body>
</html>`;
}

function closingText(data) {
  return [
    `CIERRE DE CAJA - ${BUSINESS.name}`,
    `Fecha: ${new Date().toLocaleDateString("es-PY")}`,
    "",
    `Ventas realizadas: ${data.todaySales.length}`,
    `Total vendido: ${money(data.todayTotal)}`,
    `Colchón 10% de hoy: ${money(data.todaySavings10)}`,
    `Colchón 10% acumulado: ${money(data.totalSavings10)}`,
    "",
    `Efectivo: ${money(data.todayCash)}`,
    `Transferencia: ${money(data.todayTransfer)}`,
    `QR: ${money(data.todayQr)}`,
    `Tarjeta: ${money(data.todayCard)}`,
    "",
    `Fondo inicial: ${money(data.cashStart || 0)}`,
    `Retiros: ${money(data.cashWithdrawals || 0)}`,
    `Gastos: ${money(data.cashExpenses || 0)}`,
    `Efectivo esperado: ${money(data.expectedCash)}`,
    `Efectivo contado: ${money(data.cashCounted || 0)}`,
    `Diferencia: ${money(data.cashDifference)}`,
    "",
    `Ganancia estimada: ${money(data.todayProfit)}`,
  ].join("\n");
}

export default function App() {
  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [clients, setClients] = useState([]);
  const [cart, setCart] = useState([]);

  const [screen, setScreen] = useState("sale");
  const [message, setMessage] = useState("");
  const [barcodeInput, setBarcodeInput] = useState("");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("todas");
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT);
  const [clientForm, setClientForm] = useState(EMPTY_CLIENT);
  const [paymentMethod, setPaymentMethod] = useState("efectivo");
  const [cashReceived, setCashReceived] = useState("");
  const [saleClientId, setSaleClientId] = useState("final");
  const [clientRucSearch, setClientRucSearch] = useState("");
  const [lastSale, setLastSale] = useState(null);
  const [selectedSale, setSelectedSale] = useState(null);
  const [weightProduct, setWeightProduct] = useState(null);
  const [weightQty, setWeightQty] = useState("1");

  const [cashStart, setCashStart] = useState("");
  const [cashWithdrawals, setCashWithdrawals] = useState("");
  const [cashExpenses, setCashExpenses] = useState("");
  const [cashCounted, setCashCounted] = useState("");

  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const videoRef = useRef(null);
  const scannerControlsRef = useRef(null);
  const fileInputRef = useRef(null);
  const backupInputRef = useRef(null);

  useEffect(() => {
    try {
      setProducts(JSON.parse(localStorage.getItem(PRODUCT_KEY) || "[]"));
      setSales(JSON.parse(localStorage.getItem(SALES_KEY) || "[]"));
      setClients(JSON.parse(localStorage.getItem(CLIENTS_KEY) || "[]"));
    } catch {
      notify("No se pudieron leer los datos guardados.");
    }
  }, []);

  useEffect(() => localStorage.setItem(PRODUCT_KEY, JSON.stringify(products)), [products]);
  useEffect(() => localStorage.setItem(SALES_KEY, JSON.stringify(sales)), [sales]);
  useEffect(() => localStorage.setItem(CLIENTS_KEY, JSON.stringify(clients)), [clients]);

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    return () => stopCamera();
  }, []);

  function notify(text) {
    setMessage(text);
    setTimeout(() => setMessage(""), 2800);
  }

  const selectedClient = clients.find((client) => client.id === saleClientId) || null;

  const filteredProducts = useMemo(() => products.filter((p) => {
    const text = `${p.name} ${p.barcode} ${p.category}`.toLowerCase();
    const okSearch = text.includes(search.toLowerCase());
    const okCat = categoryFilter === "todas" || p.category === categoryFilter;
    return okSearch && okCat;
  }), [products, search, categoryFilter]);

  const todaySales = sales.filter((sale) => sameDay(sale.date, new Date()) && !sale.cancelled);
  const todayTotal = todaySales.reduce((s, sale) => s + Number(sale.total || 0), 0);
  const todaySavings10 = todaySales.reduce((s, sale) => s + Number(sale.total || 0) * 0.10, 0);
  const totalSavings10 = sales
    .filter((sale) => !sale.cancelled)
    .reduce((s, sale) => s + Number(sale.total || 0) * 0.10, 0);
  const todayProfit = todaySales.reduce((s, sale) => s + Number(sale.profit || 0), 0);
  const totalByPayment = (method) => todaySales.filter((sale) => (sale.paymentMethod || "efectivo") === method).reduce((s, sale) => s + Number(sale.total || 0), 0);
  const todayCash = totalByPayment("efectivo");
  const todayTransfer = totalByPayment("transferencia");
  const todayQr = totalByPayment("qr");
  const todayCard = totalByPayment("tarjeta");
  const expectedCash = Number(cashStart || 0) + todayCash - Number(cashWithdrawals || 0) - Number(cashExpenses || 0);
  const cashDifference = Number(cashCounted || 0) - expectedCash;

  const cartTotal = cart.reduce((s, item) => s + Number(item.qty) * Number(item.price), 0);
  const cartCost = cart.reduce((s, item) => s + Number(item.qty) * Number(item.cost || 0), 0);
  const cartProfit = cartTotal - cartCost;
  const cashReceivedNumber = Number(cashReceived || 0);
  const changeDue = paymentMethod === "efectivo" ? cashReceivedNumber - cartTotal : 0;

  const lowStockProducts = products.filter((p) => Number(p.stock) <= Number(p.minStock || 3));
  const expiringProducts = products.filter((p) => {
    if (!p.expiryDate) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.ceil((new Date(p.expiryDate) - today) / 86400000) <= 15;
  });

  const closeText = closingText({
    todaySales,
    todayTotal,
    todaySavings10,
    totalSavings10,
    todayCash,
    todayTransfer,
    todayQr,
    todayCard,
    cashStart,
    cashWithdrawals,
    cashExpenses,
    expectedCash,
    cashCounted,
    cashDifference,
    todayProfit,
  });

  function findClientByRuc(value) {
    const clean = normalizeDoc(value);
    if (!clean) {
      setSaleClientId("final");
      return;
    }
    const found = clients.find((client) => normalizeDoc(client.document) === clean);
    if (found) {
      setSaleClientId(found.id);
      setClientRucSearch(found.document || "");
      notify(`Cliente encontrado: ${found.name}`);
    } else {
      setSaleClientId("final");
      notify("Cliente no encontrado. Podés crearlo en Clientes.");
    }
  }

  function handlePhotoUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setProductForm((prev) => ({ ...prev, photo: reader.result }));
    reader.readAsDataURL(file);
  }

  function saveProduct() {
    const barcode = productForm.barcode.trim();
    const name = productForm.name.trim();
    const price = Number(productForm.price);
    const stock = Number(productForm.stock);
    if (!barcode || !name || !price || stock < 0) {
      notify("Completá código, nombre, precio y stock.");
      return;
    }

    const existing = products.findIndex((p) => p.barcode === barcode);
    const old = existing >= 0 ? products[existing] : {};
    const product = {
      id: old.id || crypto.randomUUID(),
      barcode,
      name,
      price,
      cost: Number(productForm.cost || 0),
      stock,
      minStock: Number(productForm.minStock || 3),
      unitType: productForm.unitType || "unit",
      category: productForm.category || "Otros",
      expiryDate: productForm.expiryDate || "",
      photo: productForm.photo || "",
      updatedAt: new Date().toISOString(),
    };

    if (existing >= 0) {
      const copy = [...products];
      copy[existing] = product;
      setProducts(copy);
      notify("Producto actualizado.");
    } else {
      setProducts([product, ...products]);
      notify("Producto guardado.");
    }
    setProductForm(EMPTY_PRODUCT);
  }

  function editProduct(product) {
    setProductForm({
      barcode: product.barcode,
      name: product.name,
      price: product.price,
      cost: product.cost || "",
      stock: product.stock,
      minStock: product.minStock || "3",
      unitType: product.unitType || "unit",
      category: product.category || "Otros",
      expiryDate: product.expiryDate || "",
      photo: product.photo || "",
    });
    setScreen("products");
  }

  function deleteProduct(id) {
    setProducts(products.filter((p) => p.id !== id));
    setCart(cart.filter((i) => i.id !== id));
    notify("Producto eliminado.");
  }

  function saveClient() {
    const name = clientForm.name.trim();
    if (!name) {
      notify("Cargá el nombre del cliente.");
      return;
    }
    const client = {
      id: crypto.randomUUID(),
      name,
      document: clientForm.document.trim(),
      phone: clientForm.phone.trim(),
      address: clientForm.address.trim(),
      createdAt: new Date().toISOString(),
    };
    setClients([client, ...clients]);
    setClientForm(EMPTY_CLIENT);
    setSaleClientId(client.id);
    setClientRucSearch(client.document || "");
    setScreen("sale");
    notify("Cliente guardado y seleccionado.");
  }

  function deleteClient(id) {
    setClients(clients.filter((c) => c.id !== id));
    if (saleClientId === id) setSaleClientId("final");
    notify("Cliente eliminado.");
  }

  function addToCart(product, qty = null) {
    if ((product.unitType || "unit") === "weight" && qty === null) {
      setWeightProduct(product);
      setWeightQty("1");
      return;
    }
    const addQty = qty !== null ? Number(qty) : 1;
    if (!addQty || addQty <= 0) {
      notify("Cantidad inválida.");
      return;
    }
    const existing = cart.find((item) => item.id === product.id);
    const currentQty = existing ? Number(existing.qty) : 0;
    if (currentQty + addQty > Number(product.stock)) {
      notify("No hay suficiente stock.");
      return;
    }
    if (existing) {
      setCart(cart.map((item) => item.id === product.id ? { ...item, qty: Number((Number(item.qty) + addQty).toFixed(3)) } : item));
    } else {
      setCart([...cart, { ...product, qty: Number(addQty.toFixed(3)) }]);
    }
  }

  function removeFromCart(id) {
    setCart(cart.map((item) => {
      const step = (item.unitType || "unit") === "weight" ? 0.1 : 1;
      return item.id === id ? { ...item, qty: Number((Number(item.qty) - step).toFixed(3)) } : item;
    }).filter((item) => item.qty > 0));
  }

  function processBarcode(code) {
    const clean = String(code || "").trim();
    if (!clean) return;
    const product = products.find((p) => p.barcode === clean);
    if (product) {
      addToCart(product);
      notify(`${product.name} agregado.`);
    } else {
      setProductForm((prev) => ({ ...prev, barcode: clean }));
      setScreen("products");
      notify("Producto nuevo: cargá datos y guardá.");
    }
    setBarcodeInput("");
  }

  async function startCamera() {
    setCameraError("");
    setCameraOpen(true);

    if (!window.isSecureContext) {
      setCameraError("La cámara necesita HTTPS. Abrí el link seguro de Vercel.");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Este navegador no permite usar cámara. Probá con Chrome o Safari actualizado.");
      return;
    }

    try {
      stopCamera();
      setCameraOpen(true);
      const reader = new BrowserMultiFormatReader();

      const onResult = (result, error, controls) => {
        if (result) {
          processBarcode(result.getText());
          controls.stop();
          scannerControlsRef.current = null;
          setCameraOpen(false);
        }
      };

      try {
        scannerControlsRef.current = await reader.decodeFromConstraints(
          { video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
          videoRef.current,
          onResult,
        );
      } catch {
        scannerControlsRef.current = await reader.decodeFromConstraints({ video: true, audio: false }, videoRef.current, onResult);
      }
    } catch {
      setCameraError("No se pudo abrir la cámara. Permití la cámara en el navegador o usá lector USB.");
    }
  }

  function stopCamera() {
    try {
      scannerControlsRef.current?.stop?.();
      scannerControlsRef.current = null;
    } catch {}
    setCameraOpen(false);
  }

  function finishSale() {
    if (cart.length === 0) {
      notify("El carrito está vacío.");
      return;
    }

    if (paymentMethod === "efectivo" && cashReceivedNumber < cartTotal) {
      notify("Monto recibido insuficiente para cobrar.");
      return;
    }

    const notEnough = cart.find((item) => item.qty > Number(products.find((p) => p.id === item.id)?.stock || 0));
    if (notEnough) {
      notify(`Stock insuficiente: ${notEnough.name}`);
      return;
    }

    const sale = {
      id: crypto.randomUUID(),
      number: sales.length + 1,
      date: new Date().toISOString(),
      items: cart.map((item) => ({ id: item.id, name: item.name, barcode: item.barcode, qty: item.qty, price: Number(item.price), unitType: item.unitType || "unit" })),
      total: cartTotal,
      profit: cartProfit,
      paymentMethod,
      cashReceived: paymentMethod === "efectivo" ? cashReceivedNumber : 0,
      changeDue: paymentMethod === "efectivo" ? Math.max(changeDue, 0) : 0,
      client: selectedClient ? { ...selectedClient } : null,
      cancelled: false,
    };

    setProducts(products.map((p) => {
      const sold = cart.find((item) => item.id === p.id);
      return sold ? { ...p, stock: Number((Number(p.stock) - Number(sold.qty)).toFixed(3)) } : p;
    }));
    setSales([sale, ...sales]);
    setCart([]);
    setCashReceived("");
    setLastSale(sale);
    notify("Venta registrada.");
  }

  function cancelSale(sale) {
    if (!sale || sale.cancelled) return;
    setProducts(products.map((p) => {
      const item = sale.items.find((i) => i.id === p.id);
      return item ? { ...p, stock: Number((Number(p.stock) + Number(item.qty)).toFixed(3)) } : p;
    }));
    setSales(sales.map((s) => s.id === sale.id ? { ...s, cancelled: true, cancelledAt: new Date().toISOString() } : s));
    setSelectedSale(null);
    notify("Venta anulada y stock devuelto.");
  }

  function printTicket(sale) {
    if (!sale) {
      notify("No hay ticket para imprimir.");
      return;
    }
    const win = window.open("", "_blank", "width=360,height=650");
    if (!win) {
      notify("El navegador bloqueó la ventana de impresión.");
      return;
    }
    win.document.open();
    win.document.write(ticketHtml(sale));
    win.document.close();
  }

  async function copyText(text, msg) {
    try {
      await navigator.clipboard.writeText(text);
      notify(msg);
    } catch {
      notify("No se pudo copiar.");
    }
  }

  function downloadFile(filename, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportBackup() {
    const data = { app: "El Baratazo Minimarket POS", version: 2, date: new Date().toISOString(), products, sales, clients };
    downloadFile(`backup_el_baratazo_${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 2), "application/json");
  }

  function importBackup(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        setProducts(data.products || []);
        setSales(data.sales || []);
        setClients(data.clients || []);
        notify("Backup importado.");
      } catch {
        notify("Backup inválido.");
      }
    };
    reader.readAsText(file);
  }

  function exportSales() {
    const rows = ["Fecha,Estado,Pago,Recibido,Vuelto,Colchon 10%,Cliente,RUC/CI,Producto,Codigo,Cantidad,Precio,Total"];
    sales.forEach((sale) => {
      sale.items.forEach((item) => {
        rows.push([new Date(sale.date).toLocaleString("es-PY"), sale.cancelled ? "Anulada" : "Activa", sale.paymentMethod, sale.cashReceived || 0, sale.changeDue || 0, Number(sale.total || 0) * 0.10, sale.client?.name || "Consumidor final", sale.client?.document || "", item.name, item.barcode, item.qty, item.price, Number(item.qty) * Number(item.price)].join(","));
      });
    });
    downloadFile("ventas_el_baratazo.csv", rows.join("\n"), "text/csv;charset=utf-8");
  }

  const navButton = (id, label) => <button className={screen === id ? "nav active" : "nav"} onClick={() => setScreen(id)}>{label}</button>;

  return (
    <div className="app">
      <header className="header card">
        <div>
          <h1>El Baratazo Minimarket POS</h1>
          <p>Caja rápida, stock, clientes, ticket 58mm y modo offline.</p>
        </div>
        <div className="navs">
          {navButton("sale", "Vender")}
          {navButton("products", "Productos")}
          {navButton("clients", "Clientes")}
          {navButton("reports", "Reportes")}
        </div>
      </header>

      {message && <div className="toast">{message}</div>}

      {screen === "sale" && (
        <main className="grid sale-grid">
          <section className="left">
            <div className="card">
              <h2>Escanear o cargar código</h2>
              <div className="row-input">
                <input value={barcodeInput} onChange={(e) => setBarcodeInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && processBarcode(barcodeInput)} placeholder="Escaneá o escribí el código" />
                <button className="primary" onClick={() => processBarcode(barcodeInput)}>Buscar</button>
                <button className="secondary" onClick={startCamera}>Cámara</button>
              </div>

              {cameraOpen && (
                <div className="camera-box">
                  <video ref={videoRef} autoPlay playsInline muted className="camera-video" />
                  {cameraError && <p className="error">{cameraError}</p>}
                  <button className="secondary full" onClick={stopCamera}>Cerrar cámara</button>
                </div>
              )}
            </div>

            <div className="card">
              <div className="filters">
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar producto" />
                <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                  <option value="todas">Todas las categorías</option>
                  {CATEGORIES.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
                </select>
              </div>

              <div className="products-grid">
                {filteredProducts.map((product) => (
                  <div className="product-card" key={product.id}>
                    <div className="product-photo">{product.photo ? <img src={product.photo} alt={product.name} /> : <span>📦</span>}</div>
                    <h3>{product.name}</h3>
                    <p>{product.category} · {product.barcode}</p>
                    <strong>{money(product.price)}</strong>
                    <p className={Number(product.stock) <= Number(product.minStock || 3) ? "danger" : ""}>Stock: {product.stock} {unit(product)}</p>
                    {product.expiryDate && <p className="warning">Vence: {product.expiryDate}</p>}
                    <button className="primary full" onClick={() => addToCart(product)}>Agregar</button>
                  </div>
                ))}
                {filteredProducts.length === 0 && <p>No hay productos cargados.</p>}
              </div>
            </div>
          </section>

          <aside className="card cart">
            <div className="between">
              <h2>Carrito</h2>
              <button className="secondary" onClick={() => setCart([])}>Limpiar</button>
            </div>

            <div className="cart-list">
              {cart.map((item) => (
                <div className="cart-item" key={item.id}>
                  <div className="cart-img">{item.photo ? <img src={item.photo} alt={item.name} /> : "📦"}</div>
                  <div className="grow">
                    <strong>{item.name}</strong>
                    <p>{money(item.price)} x {item.qty} {unit(item)}</p>
                  </div>
                  <button className="small" onClick={() => removeFromCart(item.id)}>-</button>
                  <button className="small" onClick={() => addToCart(item, (item.unitType || "unit") === "weight" ? 0.1 : 1)}>+</button>
                </div>
              ))}
              {cart.length === 0 && <p>Agregá productos para cobrar.</p>}
            </div>

            <label>Forma de pago</label>
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
              <option value="efectivo">Efectivo</option>
              <option value="transferencia">Transferencia</option>
              <option value="qr">QR</option>
              <option value="tarjeta">Tarjeta</option>
            </select>

            {paymentMethod === "efectivo" && (
              <div className="cash-box">
                <label>Monto recibido en efectivo</label>
                <input
                  type="number"
                  placeholder="Ej: 50000"
                  value={cashReceived}
                  onChange={(e) => setCashReceived(e.target.value)}
                />
                <div className={changeDue < 0 ? "change danger" : "change success"}>
                  <span>Vuelto</span>
                  <strong>{changeDue < 0 ? "Falta " + money(Math.abs(changeDue)) : money(changeDue)}</strong>
                </div>
              </div>
            )}

            <label>Buscar cliente por RUC/CI</label>
            <div className="row-input">
              <input value={clientRucSearch} onChange={(e) => setClientRucSearch(e.target.value)} onKeyDown={(e) => e.key === "Enter" && findClientByRuc(clientRucSearch)} placeholder="Ej: 1234567-8" />
              <button className="secondary" onClick={() => findClientByRuc(clientRucSearch)}>Buscar</button>
            </div>
            {selectedClient && <p className="success">Seleccionado: {selectedClient.name} - {selectedClient.document}</p>}

            <label>Cliente para ticket/factura</label>
            <select value={saleClientId} onChange={(e) => {
              setSaleClientId(e.target.value);
              const c = clients.find((x) => x.id === e.target.value);
              setClientRucSearch(c?.document || "");
            }}>
              <option value="final">Consumidor final</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name} {c.document ? `- ${c.document}` : ""}</option>)}
            </select>

            <div className="totals">
              <div><span>Total</span><strong>{money(cartTotal)}</strong></div>
              <div><span>Ganancia estimada</span><strong>{money(cartProfit)}</strong></div>
            </div>

            <button className="primary full big" onClick={finishSale}>Cobrar y descontar stock</button>
            {lastSale && <button className="dark full" onClick={() => printTicket(lastSale)}>Imprimir último ticket</button>}
            {lastSale && <button className="secondary full" onClick={() => copyText(ticketText(lastSale), "Ticket copiado.")}>Copiar último ticket</button>}
          </aside>
        </main>
      )}

      {screen === "products" && (
        <main className="grid form-grid">
          <section className="card">
            <h2>Cargar producto</h2>
            <input placeholder="Código de barra" value={productForm.barcode} onChange={(e) => setProductForm({ ...productForm, barcode: e.target.value })} />
            <input placeholder="Nombre del producto" value={productForm.name} onChange={(e) => setProductForm({ ...productForm, name: e.target.value })} />
            <select value={productForm.category} onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}>{CATEGORIES.map((cat) => <option key={cat}>{cat}</option>)}</select>
            <input type="number" placeholder="Precio de venta Gs" value={productForm.price} onChange={(e) => setProductForm({ ...productForm, price: e.target.value })} />
            <input type="number" placeholder="Costo opcional Gs" value={productForm.cost} onChange={(e) => setProductForm({ ...productForm, cost: e.target.value })} />
            <div className="two">
              <input type="number" step="0.001" placeholder="Stock" value={productForm.stock} onChange={(e) => setProductForm({ ...productForm, stock: e.target.value })} />
              <input type="number" step="0.001" placeholder="Stock mínimo" value={productForm.minStock} onChange={(e) => setProductForm({ ...productForm, minStock: e.target.value })} />
            </div>
            <select value={productForm.unitType} onChange={(e) => setProductForm({ ...productForm, unitType: e.target.value })}>
              <option value="unit">Venta por unidad</option>
              <option value="weight">Venta por kilo/peso</option>
            </select>
            <input type="date" value={productForm.expiryDate} onChange={(e) => setProductForm({ ...productForm, expiryDate: e.target.value })} />
            <input ref={fileInputRef} type="file" accept="image/*" hidden onChange={handlePhotoUpload} />
            <button className="secondary full" onClick={() => fileInputRef.current?.click()}>Subir foto</button>
            {productForm.photo && <img className="preview" src={productForm.photo} alt="Vista previa" />}
            <button className="primary full big" onClick={saveProduct}>Guardar producto</button>
          </section>

          <section className="card">
            <h2>Productos cargados</h2>
            <div className="products-grid">
              {products.map((product) => (
                <div className="product-card" key={product.id}>
                  <div className="product-photo">{product.photo ? <img src={product.photo} alt={product.name} /> : <span>📦</span>}</div>
                  <h3>{product.name}</h3>
                  <p>{product.category} · {product.barcode}</p>
                  <strong>{money(product.price)}</strong>
                  <p>Stock: {product.stock} {unit(product)}</p>
                  <div className="two">
                    <button className="secondary" onClick={() => editProduct(product)}>Editar</button>
                    <button className="secondary" onClick={() => deleteProduct(product.id)}>Borrar</button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </main>
      )}

      {screen === "clients" && (
        <main className="grid form-grid">
          <section className="card">
            <h2>Crear cliente</h2>
            <input placeholder="Nombre o razón social" value={clientForm.name} onChange={(e) => setClientForm({ ...clientForm, name: e.target.value })} />
            <input placeholder="RUC o CI" value={clientForm.document} onChange={(e) => setClientForm({ ...clientForm, document: e.target.value })} />
            <input placeholder="Teléfono" value={clientForm.phone} onChange={(e) => setClientForm({ ...clientForm, phone: e.target.value })} />
            <input placeholder="Dirección" value={clientForm.address} onChange={(e) => setClientForm({ ...clientForm, address: e.target.value })} />
            <button className="primary full big" onClick={saveClient}>Guardar cliente</button>
          </section>

          <section className="card">
            <h2>Clientes guardados</h2>
            <div className="list">
              {clients.map((client) => (
                <div className="list-card" key={client.id}>
                  <strong>{client.name}</strong>
                  {client.document && <p>RUC/CI: {client.document}</p>}
                  {client.phone && <p>Tel: {client.phone}</p>}
                  {client.address && <p>Dir: {client.address}</p>}
                  <div className="two">
                    <button className="secondary" onClick={() => {
                      setSaleClientId(client.id);
                      setClientRucSearch(client.document || "");
                      setScreen("sale");
                    }}>Usar en venta</button>
                    <button className="secondary" onClick={() => deleteClient(client.id)}>Eliminar</button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </main>
      )}

      {screen === "reports" && (
        <main className="reports">
          <div className="cards3">
            <div className="card"><h2>Ventas de hoy</h2><strong className="big-text">{money(todayTotal)}</strong><p>Ventas activas: {todaySales.length}</p></div>
            <div className="card"><h2>Productos</h2><strong className="big-text">{products.length}</strong><p>Stock bajo: {lowStockProducts.length}</p></div>
            <div className="card"><h2>Backup</h2><button className="primary full" onClick={exportBackup}>Exportar backup</button><input ref={backupInputRef} type="file" accept="application/json" hidden onChange={importBackup} /><button className="secondary full" onClick={() => backupInputRef.current?.click()}>Importar backup</button></div>
          </div>

          <section className="card savings-card">
            <h2>Colchón 10%</h2>
            <p className="muted-text">
              Esta sección calcula automáticamente el 10% de cada venta cobrada. No detalla productos, solo suma el 10% del total vendido.
            </p>
            <div className="cards4">
              <div>
                <span>10% de hoy</span>
                <strong>{money(todaySavings10)}</strong>
              </div>
              <div>
                <span>Vendido hoy</span>
                <strong>{money(todayTotal)}</strong>
              </div>
              <div>
                <span>10% acumulado</span>
                <strong>{money(totalSavings10)}</strong>
              </div>
              <div>
                <span>Base</span>
                <strong>10%</strong>
              </div>
            </div>
          </section>

          <section className="card">
            <h2>Cierre de caja</h2>
            <div className="cards4">
              <div><span>Total vendido</span><strong>{money(todayTotal)}</strong></div>
              <div><span>Ventas</span><strong>{todaySales.length}</strong></div>
              <div><span>Ganancia</span><strong>{money(todayProfit)}</strong></div>
              <div><span>Diferencia</span><strong>{money(cashDifference)}</strong></div>
            </div>
            <div className="cards4">
              <div><span>Efectivo</span><strong>{money(todayCash)}</strong></div>
              <div><span>Transferencia</span><strong>{money(todayTransfer)}</strong></div>
              <div><span>QR</span><strong>{money(todayQr)}</strong></div>
              <div><span>Tarjeta</span><strong>{money(todayCard)}</strong></div>
            </div>
            <div className="cards4">
              <input type="number" placeholder="Fondo inicial" value={cashStart} onChange={(e) => setCashStart(e.target.value)} />
              <input type="number" placeholder="Retiros" value={cashWithdrawals} onChange={(e) => setCashWithdrawals(e.target.value)} />
              <input type="number" placeholder="Gastos" value={cashExpenses} onChange={(e) => setCashExpenses(e.target.value)} />
              <input type="number" placeholder="Efectivo contado" value={cashCounted} onChange={(e) => setCashCounted(e.target.value)} />
            </div>
            <textarea readOnly value={closeText} />
            <button className="primary" onClick={() => copyText(closeText, "Cierre copiado.")}>Copiar cierre</button>
            <button className="secondary" onClick={exportSales}>Descargar ventas CSV</button>
          </section>

          <section className="card">
            <h2>Historial de ventas</h2>
            <div className="list">
              {sales.map((sale) => (
                <div className={sale.cancelled ? "list-card muted" : "list-card"} key={sale.id}>
                  <strong>Venta #{sale.number} · {money(sale.total)} · {sale.paymentMethod}</strong>
                  <p>{new Date(sale.date).toLocaleString("es-PY")} · {sale.client?.name || "Consumidor final"} {sale.cancelled ? "· ANULADA" : ""}</p>
                  <button className="secondary" onClick={() => setSelectedSale(sale)}>Ver</button>
                  {!sale.cancelled && <button className="secondary" onClick={() => cancelSale(sale)}>Anular</button>}
                </div>
              ))}
            </div>
          </section>

          <section className="card">
            <h2>Alertas</h2>
            <h3>Stock bajo</h3>
            {lowStockProducts.map((p) => <p className="danger" key={p.id}>{p.name}: {p.stock} {unit(p)}</p>)}
            <h3>Vencidos o por vencer</h3>
            {expiringProducts.map((p) => <p className="warning" key={p.id}>{p.name}: vence {p.expiryDate}</p>)}
          </section>
        </main>
      )}

      {selectedSale && (
        <div className="modal">
          <div className="modal-card">
            <div className="between">
              <h2>Detalle de venta</h2>
              <button className="secondary" onClick={() => setSelectedSale(null)}>Cerrar</button>
            </div>
            <textarea readOnly value={ticketText(selectedSale)} />
            <button className="primary" onClick={() => printTicket(selectedSale)}>Imprimir</button>
            <button className="secondary" onClick={() => copyText(ticketText(selectedSale), "Ticket copiado.")}>Copiar</button>
          </div>
        </div>
      )}

      {weightProduct && (
        <div className="modal">
          <div className="modal-card">
            <div className="between">
              <h2>Producto por kilo</h2>
              <button className="secondary" onClick={() => setWeightProduct(null)}>Cerrar</button>
            </div>
            <strong>{weightProduct.name}</strong>
            <p>Precio por kg: {money(weightProduct.price)}</p>
            <p>Stock: {weightProduct.stock} kg</p>
            <div className="three">
              <button className="secondary" onClick={() => setWeightQty("0.25")}>250 g</button>
              <button className="secondary" onClick={() => setWeightQty("0.5")}>500 g</button>
              <button className="secondary" onClick={() => setWeightQty("1")}>1 kg</button>
            </div>
            <input type="number" step="0.001" value={weightQty} onChange={(e) => setWeightQty(e.target.value)} />
            <div className="totals"><div><span>Total</span><strong>{money(Number(weightQty || 0) * Number(weightProduct.price || 0))}</strong></div></div>
            <button className="primary full big" onClick={() => {
              addToCart(weightProduct, Number(weightQty));
              setWeightProduct(null);
              setWeightQty("1");
            }}>Agregar al carrito</button>
          </div>
        </div>
      )}
    </div>
  );
}
