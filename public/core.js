const $ = (s) => document.querySelector(s),
  id = (s) => document.getElementById(s);
const esc = (x) =>
  String(x ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const uid = () => crypto.randomUUID();
const icon = (x) =>
  '<svg width="18" height="18" class="icon" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><use href="/icons.svg#' +
  x +
  '"/></svg>';
const cash = (n) => Number(n).toLocaleString("ru-RU") + " ₽";
const date = (s) =>
  new Date(s).toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
const brand =
  '<div class="brand"><img src="/mark.svg" alt="" width="33">Forma</div>';
const btn = (a, t, i = "", cls = "", extra = "") =>
  '<button type="button" class="' +
  cls +
  '" data-act="' +
  a +
  '" ' +
  extra +
  ">" +
  (i ? icon(i) : "") +
  esc(t) +
  "</button>";
const ib = (a, i, title) =>
  btn(
    a,
    "",
    i,
    "bare square",
    'aria-label="' + esc(title) + '" title="' + esc(title) + '"',
  );
const colors = [
  ["Лаванда", 253],
  ["Небо", 211],
  ["Мята", 162],
  ["Абрикос", 24],
  ["Роза", 337],
  ["Графит", 0],
];
const themes = ["Лендинг", "Корпоративный сайт", "Интернет-магазин"];
function sections(type) {
  const groups = [
    [
      "О компании",
      [
        "Как называется ваша компания?",
        "Чем вы занимаетесь?",
        "Кто ваши клиенты?",
        "Кто ваши основные конкуренты?",
      ],
    ],
    [
      "Задачи сайта",
      [
        [
          "Какую задачу должен решить сайт?",
          "Какие разделы и функции нужны?",
          "Сколько товаров и категорий в каталоге?",
        ][type],
        [
          "Какое действие должен совершить посетитель?",
          "Какие задачи решает сайт для разных аудиторий?",
          "Какие способы оплаты и доставки нужны?",
        ][type],
        "Что отличает вас от конкурентов?",
        "Какие сервисы нужно подключить?",
      ],
    ],
    [
      "Стиль и материалы",
      [
        "Какие сайты вам нравятся и почему?",
        "Есть ли логотип и фирменные цвета?",
        "Какие фото и тексты уже готовы?",
      ],
    ],
    [
      "Сроки и бюджет",
      [
        "Когда планируете запуск?",
        "Какой бюджет заложен на проект?",
        "Что ещё важно учесть?",
      ],
    ],
  ];
  return groups.map(([title, items], j) => ({
    id: uid(),
    title,
    items: items.map((label, i) => ({
      id: uid(),
      label,
      required: i === 0 && j < 2,
      short: i === 0 && j === 0,
    })),
  }));
}
function project(name = "Новый проект", type = 0) {
  return {
    id: uid(),
    name,
    type,
    studio: "Yakutc Studio",
    color: 0,
    title: "Бриф на разработку сайта",
    intro:
      "Расскажите о вашем бизнесе и задачах. Это поможет определить объём работ, сроки и стоимость проекта.",
    groups: sections(type),
    links: [],
    reply: null,
    offer: {
      title: "Коммерческое предложение",
      client: "",
      goal: "",
      contact: "",
      days: 14,
      advance: 50,
      valid: 10,
      terms:
        "В стоимость входят две итерации правок. Домен и хостинг оплачиваются отдельно. Работа начинается после получения материалов и предоплаты.",
      items: [
        ["Исследование и прототип", 10000],
        ["Дизайн сайта", 20000],
        ["Адаптивная вёрстка", 25000],
        ["Тестирование и запуск", 5000],
      ].map(([label, price]) => ({ label, price, qty: 1 })),
    },
  };
}
function snapshot(p, kind) {
  const { name, type, studio, color, title, intro, groups, offer } = p;
  const common = { kind, studio, color, created: Date.now(), type };
  return structuredClone(
    kind === "brief"
      ? { ...common, title, intro, groups }
      : { ...common, offer },
  );
}
const total = (o) => o.items.reduce((v, r) => v + r.price * r.qty, 0);
const encode = (b) =>
  btoa(String.fromCharCode(...new Uint8Array(b)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
const decode = (s) =>
  Uint8Array.from(atob(s.replaceAll("-", "+").replaceAll("_", "/")), (c) =>
    c.charCodeAt(0),
  );
const rand = (n) => crypto.getRandomValues(new Uint8Array(n));
async function api(token, method = "GET", owner, payload) {
  const bytes = decode(token);
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
  const key = await crypto.subtle.importKey("raw", bytes, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
  const headers = { "Content-Type": "application/json" };
  if (owner) headers.Authorization = "Bearer " + owner;
  const params = {
    headers,
    method,
    signal: AbortSignal.timeout(15000),
    cache: "no-store",
  };
  const aad = (type) => new TextEncoder().encode(type);
  if (payload) {
    const iv = rand(12);
    const encrypted = await crypto.subtle.encrypt(
      {
        name: "AES-GCM",
        iv,
        additionalData: aad(method === "PUT" ? "document" : "response"),
      },
      key,
      new TextEncoder().encode(JSON.stringify(payload)),
    );
    if (encrypted.byteLength > 70000)
      throw Error("Слишком много текста. Сократите документ.");
    params.body = JSON.stringify({ payload: encode(iv) + encode(encrypted) });
  }
  const res = await fetch("/api/" + hash, params);
  if (!res.ok)
    throw Error(
      {
        404: "Ссылка отозвана или срок её действия истёк.",
        409: "Ответ уже отправлен или ссылка недоступна.",
        413: "Документ слишком большой.",
      }[res.status] || "Сервис временно недоступен. Повторите попытку.",
    );
  const data = await res.json();
  for (const field of ["document", "response"])
    if (data[field]) {
      const text = data[field];
      const decrypted = await crypto.subtle.decrypt(
        {
          name: "AES-GCM",
          iv: decode(text.slice(0, 16)),
          additionalData: aad(field),
        },
        key,
        decode(text.slice(16)),
      );
      data[field] = JSON.parse(new TextDecoder().decode(decrypted));
    }
  return data;
}
// A stack of tilted, polished rings. Render once per palette.
const covers = new Map();
function art(hue) {
  const canvas = document.createElement("canvas");
  canvas.width = 800;
  canvas.height = 800;
  const ctx = canvas.getContext("2d");
  if (covers.has(hue)) {
    ctx.drawImage(covers.get(hue), 0, 0);
    return canvas;
  }
  const tone = (l, s = 85, shift = 0) =>
    "hsl(" + (hue + shift) + " " + (hue ? s : 5) + "% " + l + "%)";
  ctx.translate(400, 400);
  ctx.rotate(-0.64);
  for (let i = 0; i < 56; i++) {
    const f = i / 55,
      t = f * Math.PI;
    ctx.save();
    ctx.translate((f - 0.5) * 410, 54 * Math.sin(t * 2));
    ctx.rotate(-0.7 + 1.4 * f);
    const a = 144 + 32 * Math.sin(t * 2),
      b = 272 - 44 * Math.sin(t);
    const g = ctx.createLinearGradient(-a, -b, a, b);
    [
      tone(93),
      tone(61, 76, 8),
      tone(88),
      tone(45, 76, -8),
      tone(26, 65),
      tone(73),
      tone(95),
    ].forEach((c, j) =>
      g.addColorStop([0, 0.16, 0.29, 0.45, 0.68, 0.88, 1][j], c),
    );
    ctx.beginPath();
    ctx.ellipse(0, 0, a, b, 0, 0, Math.PI * 2);
    ctx.ellipse(0, 0, a * 0.5, b * 0.54, 0, 0, Math.PI * 2, true);
    ctx.fillStyle = g;
    ctx.fill("evenodd");
    ctx.strokeStyle = tone(90);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
  covers.set(hue, canvas);
  return canvas;
}
