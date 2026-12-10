// ===================== 1. DATA =====================
const KEY = "budgetBalanceApp";

let data = {
  balance: 0,
  budget: 0,
  tolerance: 20,
  expenses: []
};

// Shortcuts
const $ = id => document.getElementById(id);
const money = n =>
  Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });


// ===================== 2. SAVE & LOAD =====================
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved) data = saved;
  } catch (e) {
    // nothing saved yet, start fresh
  }
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch (e) {
    // ignore storage errors
  }
}


// ===================== 3. SHOW EVERYTHING ON SCREEN =====================
function render() {
  // --- numbers ---
  const spent = data.expenses.reduce((sum, e) => sum + e.amount, 0);
  const left = data.budget - spent;
  $("sSpent").textContent = money(spent);
  $("sLeft").textContent = money(left);
  $("sBalance").textContent = money(data.balance - spent);

  // --- where should you be today? (spending evenly across the month) ---
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const day = now.getDate();
  const daysLeft = Math.max(daysInMonth - day, 1);

  const idealSpent = data.budget * (day / daysInMonth);
  const tol = data.tolerance / 100;
  const lowLimit = idealSpent * (1 - tol);   // below this = spending too little
  const highLimit = idealSpent * (1 + tol);  // above this = spending too much

  // --- progress bar ---
  const pct = data.budget > 0 ? Math.min(spent / data.budget, 1) * 100 : 0;
  const idealPct = data.budget > 0 ? (idealSpent / data.budget) * 100 : 0;
  $("fill").style.width = pct + "%";
  $("marker").style.left = Math.min(idealPct, 100) + "%";

  // --- status message ---
  const status = $("status");
  const advice = $("advice");
  status.className = "status";

  if (data.budget <= 0) {
    status.classList.add("good");
    status.textContent = "Set your budget to begin.";
    advice.textContent = "";

  } else if (data.budget > data.balance) {
    status.classList.add("high");
    status.textContent = "⚠️ Your budget is higher than your balance.";
    advice.textContent = "Lower your budget to " + money(data.balance) + " or less so you do not run out of money.";
    $("fill").style.background = "var(--red)";

  } else if (spent > data.budget) {
    status.classList.add("high");
    status.textContent = "🚨 You are over your budget by " + money(spent - data.budget) + ".";
    advice.textContent = "Stop non-essential spending for the rest of the month.";
    $("fill").style.background = "var(--red)";

  } else if (spent > highLimit) {
    status.classList.add("high");
    status.textContent = "⚠️ Spending too fast. You are " + money(spent - idealSpent) + " above your pace.";
    advice.textContent = "Try to spend about " + money(Math.max(left, 0) / daysLeft) + " per day for the remaining " + daysLeft + " day(s).";
    $("fill").style.background = "var(--red)";

  } else if (spent < lowLimit) {
    status.classList.add("low");
    status.textContent = "ℹ️ Spending well below plan. You are " + money(idealSpent - spent) + " under your pace.";
    advice.textContent = "Check you are not skipping needs or unpaid bills. You can safely cover planned costs, or move extra into savings.";
    $("fill").style.background = "var(--amber)";

  } else {
    status.classList.add("good");
    status.textContent = "✅ On track. Your spending matches your budget pace.";
    advice.textContent = "You can spend about " + money(left / daysLeft) + " per day for the rest of the month.";
    $("fill").style.background = "var(--green)";
  }

  renderList();
}

function renderList() {
  const list = $("list");
  list.innerHTML = "";

  if (!data.expenses.length) {
    list.innerHTML = '<div class="empty">No expenses yet.</div>';
    return;
  }

  // newest first
  data.expenses.slice().reverse().forEach(e => {
    const li = document.createElement("li");

    const info = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = e.category + " · " + money(e.amount);
    const small = document.createElement("small");
    small.textContent = (e.note ? e.note + " · " : "") + e.date;
    info.append(title, small);

    const del = document.createElement("button");
    del.className = "ghost";
    del.textContent = "Delete";
    del.onclick = () => {
      data.expenses = data.expenses.filter(x => x.id !== e.id);
      save();
      render();
    };

    li.append(info, del);
    list.appendChild(li);
  });
}


// ===================== 4. BUTTONS =====================
$("saveSetup").onclick = () => {
  const balance = parseFloat($("balance").value);
  const budget = parseFloat($("budget").value);

  if (isNaN(balance) || isNaN(budget) || balance < 0 || budget < 0) {
    alert("Please enter your balance and budget.");
    return;
  }

  data.balance = balance;
  data.budget = budget;
  data.tolerance = parseInt($("tolerance").value, 10);
  save();
  render();
};

$("addExpense").onclick = () => {
  const amount = parseFloat($("amount").value);

  if (isNaN(amount) || amount <= 0) {
    alert("Enter a valid amount.");
    return;
  }

  data.expenses.push({
    id: Date.now(),
    amount: amount,
    category: $("category").value,
    note: $("note").value.trim(),
    date: new Date().toLocaleDateString()
  });

  $("amount").value = "";
  $("note").value = "";
  save();
  render();
};

$("reset").onclick = () => {
  if (confirm("Delete your budget and all expenses?")) {
    data = { balance: 0, budget: 0, tolerance: 20, expenses: [] };
    $("balance").value = "";
    $("budget").value = "";
    save();
    render();
  }
};


// ===================== 5. START THE APP =====================
load();
$("balance").value = data.balance || "";
$("budget").value = data.budget || "";
$("tolerance").value = data.tolerance;
$("year").textContent = new Date().getFullYear();
render();
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  });
}
// ===================== Welcome guide =====================
const guide = document.getElementById("guide");
try {
  if (localStorage.getItem("budgetGuideSeen")) guide.open = false;
} catch (e) {}

document.getElementById("hideGuide").onclick = () => {
  guide.open = false;
  try { localStorage.setItem("budgetGuideSeen", "yes"); } catch (e) {}
  window.scrollTo({ top: 0, behavior: "smooth" });
};
