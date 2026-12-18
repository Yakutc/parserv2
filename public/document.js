function responseFields(d, answers = {}, editable = false) {
  let number = 0;
  return d.groups
    .map(
      (g) =>
        '<section class="group"><h3>' +
        esc(g.title) +
        "</h3>" +
        g.items
          .map((q) => {
            const a = answers[q.id] || "";
            return (
              '<label class="question"><span>' +
              esc(++number) +
              ". " +
              esc(q.label) +
              (q.required ? "<strong> *</strong>" : "") +
              "</span>" +
              (editable
                ? (q.short
                    ? '<input maxlength="240" value="' + esc(a) + '" '
                    : '<textarea maxlength="1600" ') +
                  'name="' +
                  esc(q.id) +
                  '" placeholder="Ваш ответ" ' +
                  (q.required ? "required " : "") +
                  (q.short ? ">" : ">" + esc(a) + "</textarea>")
                : '<div class="blank ' +
                  (!q.short ? "long" : "") +
                  '">' +
                  esc(a || "Ваш ответ") +
                  "</div>") +
              "</label>"
            );
          })
          .join("") +
        "</section>",
    )
    .join("");
}
function proposal(d) {
  const o = d.offer,
    sum = total(o),
    first = Math.round((sum * o.advance) / 100);
  return (
    '<section class="group"><h3>Задача</h3><p>' +
    esc(o.goal || "Опишите задачу проекта в редакторе.") +
    "</p></section>" +
    '<section class="group"><h3>Состав работ</h3><table><thead><tr><th>Этап</th><th>Кол-во</th><th>Цена</th><th>Сумма</th></tr></thead><tbody>' +
    o.items
      .map(
        (x) =>
          "<tr><td>" +
          esc(x.label) +
          "</td><td>" +
          esc(x.qty) +
          "</td><td>" +
          cash(x.price) +
          "</td><td>" +
          cash(x.price * x.qty) +
          "</td></tr>",
      )
      .join("") +
    '</tbody></table><div class="sum"><span>Итого</span><b>' +
    cash(sum) +
    "</b></div></section>" +
    '<section class="group"><h3>Сроки и оплата</h3><p>Срок в рабочих днях — ' +
    esc(o.days) +
    "\nПредоплата " +
    esc(o.advance) +
    "% — " +
    cash(first) +
    "\nОстаток при сдаче — " +
    cash(sum - first) +
    "</p><p>" +
    esc(o.terms) +
    "</p></section>" +
    '<section class="group"><h3>Связаться с исполнителем</h3><p>' +
    esc(o.contact || d.studio) +
    '</p><p class="muted">Предложение действительно до ' +
    date(d.created + o.valid * 86400000) +
    ".</p></section>"
  );
}
function paint(d, mode = "preview", answers = {}) {
  const doc = id("doc"),
    brief = d.kind === "brief",
    hue = colors[d.color][1],
    live = mode === "live",
    sent = mode === "sent";
  doc.className = "document " + d.kind;
  doc.style.setProperty("--tone", hue);
  doc.style.setProperty("--sat", hue ? "85%" : "5%");
  doc.innerHTML =
    '<div class="cover"><div class="studio"><em><svg viewBox="0 0 24 24" width="1em" height="1em" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" style="display:block"><path d="M12 2V22M2 12H22M5 5L19 19M5 19L19 5"/></svg></em>' +
    esc(d.studio) +
    "</div><h1>" +
    esc(brief ? d.title : d.offer.title) +
    '</h1><div class="meta">' +
    (brief
      ? icon("Clock3") +
        " ≈ " +
        Math.max(1, Math.ceil(d.groups.flatMap((g) => g.items).length * 0.65)) +
        " мин"
      : "Для «" + esc(d.offer.client || "Название компании") + "»") +
    "<span>·</span>" +
    esc(brief ? themes[d.type] : date(d.created)) +
    "</div></div>" +
    '<div class="paper">' +
    (brief ? '<p class="intro">' + esc(d.intro) + "</p>" : "") +
    (sent
      ? '<div class="success">' +
        icon("CircleCheck") +
        " " +
        (brief ? "Ответы отправлены" : "Ответ отправлен") +
        "</div>"
      : "") +
    (brief ? (sent ? "" : responseFields(d, answers, live)) : proposal(d)) +
    (live
      ? '<div class="end"><p class="muted">Ответ увидит автор ссылки. Не указывайте пароли и платёжные данные. После отправки изменить ответ нельзя.</p>' +
        (brief
          ? '<button class="primary" type="submit">Отправить бриф ' +
            icon("ArrowRight") +
            "</button>"
          : '<label>Комментарий<textarea name="comment" maxlength="1600" placeholder="Что хотите уточнить?"></textarea></label><div class="row"><button name="choice" value="yes" type="submit" class="primary">Готов обсудить</button><button type="submit" name="choice" value="revise">Нужны изменения</button></div>') +
        "</div>"
      : "") +
    "</div>";
  const existing = paint.last;
  const artwork = art(hue);
  if (existing === hue) artwork.style.animation = "none";
  paint.last = hue;
  $(".cover").append(artwork);
}
async function customer(token) {
  document.body.className = "guest";
  id("root").innerHTML =
    '<div class="guestBar">' +
    brand +
    btn("print", "PDF", "Download", "bare") +
    '</div><form id="doc" class="document"><p class="paper">Открываем документ…</p></form>';
  try {
    const { document: d, replied } = await api(token);
    document.title = (d.title || d.offer.title) + " — " + d.studio;
    paint(d, replied ? "sent" : "live");
    if (replied) return;
    id("doc").onsubmit = async (e) => {
      e.preventDefault();
      const form = e.currentTarget,
        values = Object.fromEntries(new FormData(form));
      for (const el of form.querySelectorAll("[required]"))
        if (!el.value.trim()) {
          el.focus();
          return toast("Заполните обязательные поля");
        }
      if (e.submitter?.value === "revise" && !values.comment.trim()) {
        form.elements.comment.focus();
        return toast("Напишите, что нужно изменить");
      }
      form.querySelectorAll("button").forEach((b) => (b.disabled = true));
      try {
        await api(token, "POST", null, {
          values,
          choice: e.submitter?.value || "brief",
        });
        paint(d, "sent");
        scrollTo(0, 0);
      } catch (err) {
        toast(errorText(err));
        form.querySelectorAll("button").forEach((b) => (b.disabled = false));
      }
    };
  } catch (err) {
    id("doc").innerHTML = '<p class="paper">' + esc(errorText(err)) + "</p>";
  }
}
