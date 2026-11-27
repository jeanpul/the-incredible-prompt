let count = 0;
const out = document.getElementById("count");
document.getElementById("plus").onclick = () => (out.textContent = ++count);
document.getElementById("minus").onclick = () => (out.textContent = --count);
