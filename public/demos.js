const $ = (s) => document.querySelector(s),
  box = $("dialog");
$("#close").onclick = () => box.close();
if ($("#ride")) {
  const slides = Array.from(document.querySelectorAll("section"));
  let active = 0;
  function go(i) {
    slides[i].scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  document
    .querySelectorAll("[data-floor]")
    .forEach((b) => (b.onclick = () => go(+b.dataset.floor)));
  $("#next").onclick = () => go((active + 1) % 3);
  $("#about").onclick = () => box.showModal();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries)
        if (entry.isIntersecting) {
          active = slides.indexOf(entry.target);
          slides.forEach((s, i) => s.classList.toggle("show", i === active));
          document
            .querySelectorAll("[data-floor]")
            .forEach((b) =>
              b.classList.toggle("lit", +b.dataset.floor === active),
            );
          $("#next").textContent = active === 2 ? "К началу ↓" : "Подняться ↑";
        }
    },
    { threshold: 0.55 },
  );
  slides.forEach((s) => observer.observe(s));
  document.onkeydown = (e) => {
    if (box.open) return;
    if (e.key === "ArrowRight") go(Math.min(2, active + 1));
    if (e.key === "ArrowLeft") go(Math.max(0, active - 1));
  };
} else {
  const items = [
    ["Классический", 190],
    ["С миндалём", 290],
    ["С шоколадом", 260],
  ];
  const amount = [0, 0, 0];
  let total;
  function render() {
    $("#count").textContent = amount.reduce((a, b) => a + b, 0);
    total = items.reduce((a, [, price], i) => a + amount[i] * price, 0);
    $("#sum").textContent = total + " ₽";
    $("#copy").textContent = "Скопировать заказ";
    $("#copy").disabled = !total;
    $("#list").innerHTML = items
      .map(
        ([name, price], i) =>
          '<div class="line"><div>' +
          name +
          "<small>" +
          price +
          ' ₽</small></div><div class="buttons"><button data-minus="' +
          i +
          '" aria-label="Убрать ' +
          name +
          '" ' +
          (!amount[i] ? "disabled" : "") +
          ">−</button>" +
          amount[i] +
          '<button aria-label="Добавить ' +
          name +
          '" data-plus="' +
          i +
          '">+</button></div></div>',
      )
      .join("");
  }
  $("#list").onclick = (e) => {
    const { plus, minus } = e.target.dataset;
    if (plus) amount[plus]++;
    else if (minus) amount[minus]--;
    else return;
    render();
  };
  $("#basket").onclick = $("#menu").onclick = () => box.showModal();
  $("#copy").onclick = async () => {
    const text =
      items
        .map(([name], i) => (amount[i] ? name + " × " + amount[i] : ""))
        .filter(Boolean)
        .join(", ") +
      " — " +
      total +
      " ₽";
    try {
      await navigator.clipboard.writeText(text);
      $("#copy").textContent = "Заказ скопирован ✓";
    } catch {
      prompt("Ваш заказ", text);
    }
  };
  render();
}
