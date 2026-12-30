const card = await fetch("./.well-known/quits.json").then((response) => response.json()).catch(() => null);
for (const [id, label] of [["seal", "Sealing"], ["sign", "Signing"]]) {
  document.getElementById(id).textContent = card ? `${label}: ${card.keys[id]}` : "Not available right now.";
}
