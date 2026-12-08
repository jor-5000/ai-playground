const hour = new Date().getHours();
const part = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
document.getElementById("welcome").textContent = `Good ${part} — welcome to AI Playground.`;
document.getElementById("meta").textContent = `Rendered by JavaScript at ${new Date().toLocaleTimeString()}.`;
