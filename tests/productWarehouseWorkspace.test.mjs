import assert from "node:assert/strict";
import test from "node:test";
import { JSDOM } from "jsdom";
import { createServer } from "vite";

const vite = await createServer({
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
});
test.after(() => vite.close());

const DOM_GLOBAL_NAMES = [
  "document",
  "Element",
  "Event",
  "FormData",
  "HTMLElement",
  "HTMLInputElement",
  "HTMLTextAreaElement",
  "MouseEvent",
  "navigator",
  "Node",
  "window",
  "IS_REACT_ACT_ENVIRONMENT",
];

test("everyone sees the stock with the fields of appendix A; the reserved number opens the composition of the reservation", async () => {
  const context = await mountWorkspace({ roles: [] });
  try {
    const { React, container, body } = context;
    await waitFor(React, () => container.querySelector(".product-warehouse-table tbody tr") !== null);

    const headers = Array.from(container.querySelectorAll(".product-warehouse-table thead th"))
      .map((cell) => cell.textContent);
    assert.deepEqual(headers, [
      "Марка", "Норматив (ГОСТ, ТУ)", "Остаток, шт.", "Забронировано, шт.", "На подтверждении, шт.", "Доступно, шт.",
      "Дата выпуска", "Место хранения", "Шамот в составе", "Механические повреждения", "Выплавки", "Механическая прочность, Н/мм²",
      "Количество на поддоне, шт.", "Вес на поддоне, т",
    ]);
    const firstRow = Array.from(container.querySelectorAll(".product-warehouse-table tbody tr")[0].children)
      .map((cell) => cell.textContent);
    assert.deepEqual(firstRow, [
      "ШСУ-35", "ГОСТ 390-96", "100", "30", "20", "70", "01.12.2026", "Склад 2, ряд 5", "ШГР-35", "Сколы", "Да", "35,5", "240", "1,25",
    ]);
    // A viewer has no output, reservation or warehouse actions.
    assert.equal(findButtonOrNull(container, "Внести выпуск"), null);
    assert.equal(container.querySelector(".product-warehouse-selection"), null);
    assert.match(container.textContent, /Доступен просмотр остатков, броней и движения по складу/u);
    assert.deepEqual(
      Array.from(container.querySelectorAll('[role="tab"]')).map((tab) => tab.textContent),
      ["Остатки", "Бронирование · 1 на подтверждении", "Движение по складу"],
    );

    // A click on the reserved number opens what the reservation consists of (п. 6.6).
    const reservedButton = container.querySelector('button[aria-label="Состав брони: ШСУ-35, выпуск 01.12.2026"]');
    assert.ok(reservedButton);
    await React.act(async () => {
      reservedButton.dispatchEvent(new globalThis.window.MouseEvent("click", { bubbles: true }));
    });
    const dialog = body.querySelector(".product-warehouse-dialog");
    assert.match(dialog.textContent, /Состав брони/u);
    const [composition, movements] = dialog.querySelectorAll("table");
    assert.deepEqual(
      Array.from(composition.querySelectorAll("tbody tr")).map((row) => row.children[1].textContent),
      ["ЗАО Металл", "ООО «Огнеупор»"],
    );
    assert.equal(movements.querySelectorAll("tbody tr").length, 2);
    assert.equal(findButtonOrNull(dialog, "Корректировка остатка"), null);
    assert.equal(findButtonOrNull(dialog, "Изменить характеристики"), null);
  } finally {
    await context.dispose();
  }
});

test("a sales manager ticks stock rows, enters quantities and sends one request for a client to the warehouse", async () => {
  const toasts = [];
  const context = await mountWorkspace({ roles: ["sales"], onToast: (title) => toasts.push(title) });
  try {
    const { React, container, body, dom, requests } = context;
    await waitFor(React, () => container.querySelector(".product-warehouse-table tbody tr") !== null);
    assert.match(container.textContent, /Вы видите свои брони и отгрузки по ним/u);
    assert.equal(container.querySelector(".product-warehouse-table thead th").textContent, "Бронь, шт.");
    const rows = container.querySelectorAll(".product-warehouse-table tbody tr");
    assert.equal(rows[0].querySelector(".product-warehouse-quantity"), null);

    await toggle(React, rows[0].querySelector('input[type="checkbox"]'));
    const firstQuantity = rows[0].querySelector(".product-warehouse-quantity");
    assert.ok(firstQuantity, "the quantity field appears after the tick");
    setValue(React, dom.window, firstQuantity, "71");
    await clickButton(React, container, "Забронировать под клиента");
    assert.match(container.querySelector(".product-warehouse-selection .form-status-error")?.textContent ?? "", /доступно для брони только 70 шт/u);
    assert.equal(body.querySelector(".product-warehouse-dialog"), null);

    setValue(React, dom.window, firstQuantity, "70");
    await toggle(React, rows[1].querySelector('input[type="checkbox"]'));
    setValue(React, dom.window, rows[1].querySelector(".product-warehouse-quantity"), "10");
    await clickButton(React, container, "Забронировать под клиента");
    const dialog = body.querySelector(".product-warehouse-dialog");
    assert.deepEqual(
      Array.from(dialog.querySelectorAll(".product-warehouse-lines strong")).map((line) => line.textContent),
      ["ШСУ-35, выпуск 01.12.2026: 70 шт.", "МКРП-45, выпуск 05.12.2026: 10 шт."],
    );
    const form = dialog.querySelector(".product-warehouse-form");
    await submit(React, dom.window, form);
    assert.match(body.querySelector(".product-warehouse-dialog .form-status-error")?.textContent ?? "", /название клиента/u);
    const [company, requestNumber, desiredDate, urgent] = form.querySelectorAll("input");
    setValue(React, dom.window, company, "ООО «Огнеупор»");
    setValue(React, dom.window, requestNumber, "З-17");
    setValue(React, dom.window, desiredDate, "2026-12-20");
    await toggle(React, urgent);
    await submit(React, dom.window, form);
    await waitFor(React, () => requests.some((request) => request.method === "POST"));
    const sent = requests.find((request) => request.method === "POST");
    assert.equal(sent.pathname, "/api/product-warehouse/reservations");
    assert.deepEqual(JSON.parse(sent.body), {
      companyName: "ООО «Огнеупор»",
      requestNumber: "З-17",
      desiredShipmentDate: "2026-12-20",
      isUrgent: true,
      comment: "",
      lines: [{ itemId: "item-1", quantityPieces: "70" }, { itemId: "item-2", quantityPieces: "10" }],
    });
    await waitFor(React, () => body.querySelector(".product-warehouse-dialog") === null);
    assert.equal(container.querySelectorAll(".product-warehouse-table tbody input:checked").length, 0);
    assert.deepEqual(toasts, ["Заявка отправлена на склад"]);
  } finally {
    await context.dispose();
  }
});

test("the author fixes a rejected request and sends it to the warehouse again", async () => {
  const context = await mountWorkspace({ roles: ["sales"] });
  try {
    const { React, container, body, dom, requests } = context;
    await waitFor(React, () => container.querySelector(".product-warehouse-notice-danger") !== null);
    assert.match(container.querySelector(".product-warehouse-notice-danger").textContent, /Склад отклонил ваши заявки: 1/u);
    await clickButton(React, container, "Открыть");
    const dialog = body.querySelector(".product-warehouse-dialog");
    assert.match(dialog.textContent, /мало на складе/u);
    await clickButton(React, dialog, "Исправить и отправить повторно");
    const form = body.querySelector(".product-warehouse-form");
    const [quantity, company] = form.querySelectorAll("input");
    assert.deepEqual([quantity.value, company.value], ["50", "ООО «Огнеупор»"]);
    setValue(React, dom.window, quantity, "40");
    await submit(React, dom.window, form);
    await waitFor(React, () => requests.some((request) => request.method === "POST"));
    const sent = requests.find((request) => request.method === "POST");
    assert.equal(sent.pathname, "/api/product-warehouse/reservations/reservation-3/resubmit");
    assert.deepEqual(JSON.parse(sent.body), {
      companyName: "ООО «Огнеупор»",
      requestNumber: "",
      desiredShipmentDate: "",
      isUrgent: false,
      comment: "",
      quantityPieces: "40",
    });
  } finally {
    await context.dispose();
  }
});

test("the warehouse finds waiting requests by client, confirms them and records a shipment with its document", async () => {
  const context = await mountWorkspace({ roles: ["warehouse"] });
  try {
    const { React, container, body, dom, requests } = context;
    await waitFor(React, () => container.querySelector(".product-warehouse-notice") !== null);
    assert.match(container.querySelector(".product-warehouse-notice").textContent, /Ждут подтверждения: 1 заявка, срочных — 1/u);
    await clickButton(React, container, "Показать");
    const clients = () => Array.from(container.querySelectorAll(".product-warehouse-table tbody tr"))
      .map((row) => row.children[0].textContent);
    assert.deepEqual(clients(), ["ЗАО Металл"]);

    await clickButton(React, container, "ЗАО Металл");
    let dialog = body.querySelector(".product-warehouse-dialog");
    assert.match(dialog.textContent, /Забронированная продукция/u);
    await React.act(async () => {
      dialog.querySelector("tbody tr button").dispatchEvent(new globalThis.window.MouseEvent("click", { bubbles: true }));
    });
    dialog = body.querySelector(".product-warehouse-dialog");
    assert.match(dialog.textContent, /Срочно/u);
    await clickButton(React, dialog, "Подтвердить или отклонить");
    await clickButton(React, dialog, "Отклонить");
    assert.match(body.querySelector(".form-status-error")?.textContent ?? "", /комментарий обязателен/u);
    assert.equal(requests.some((request) => request.method === "POST"), false);
    await clickButton(React, dialog, "Подтвердить");
    await waitFor(React, () => requests.some((request) => request.method === "POST"));
    const decision = requests.find((request) => request.method === "POST");
    assert.equal(decision.pathname, "/api/product-warehouse/reservations/reservation-2/decision");
    assert.deepEqual(JSON.parse(decision.body), { decision: "confirm", comment: "" });

    await clickButton(React, dialog, "Закрыть");
    setSelect(React, dom.window, container.querySelector(".product-warehouse-filters select"), "open");
    assert.deepEqual(clients(), ["ЗАО Металл", "ООО «Огнеупор»"]);
    await clickButton(React, container, "ООО «Огнеупор»");
    dialog = body.querySelector(".product-warehouse-dialog");
    await React.act(async () => {
      dialog.querySelector("tbody tr button").dispatchEvent(new globalThis.window.MouseEvent("click", { bubbles: true }));
    });
    dialog = body.querySelector(".product-warehouse-dialog");
    await clickButton(React, dialog, "Внести отгрузку");
    const shipmentForm = dialog.querySelector('form[aria-label="Отгрузка по брони"]');
    const [quantity, documentNumber, documentDate] = shipmentForm.querySelectorAll("input");
    assert.equal(quantity.value, "30");
    assert.equal(documentDate.value, today());
    await submit(React, dom.window, shipmentForm);
    assert.match(body.querySelector(".form-status-error")?.textContent ?? "", /номер отгрузочного документа/u);
    setValue(React, dom.window, quantity, "31");
    setValue(React, dom.window, documentNumber, "ТН-8");
    await submit(React, dom.window, shipmentForm);
    assert.match(body.querySelector(".form-status-error")?.textContent ?? "", /не больше остатка брони: 30 шт/u);
    setValue(React, dom.window, quantity, "20");
    await submit(React, dom.window, shipmentForm);
    await waitFor(React, () => requests.some((request) => request.pathname.endsWith("/shipments")));
    const shipment = requests.find((request) => request.pathname.endsWith("/shipments"));
    assert.equal(shipment.pathname, "/api/product-warehouse/reservations/reservation-1/shipments");
    assert.deepEqual(JSON.parse(shipment.body), { quantityPieces: "20", documentNumber: "ТН-8", documentDate: today(), comment: "" });
  } finally {
    await context.dispose();
  }
});

test("the warehouse ticks waiting requests of a client and confirms them with one button; the client card closes", async () => {
  const toasts = [];
  const context = await mountWorkspace({
    roles: ["warehouse"],
    onToast: (title, message) => toasts.push(`${title}: ${message}`),
    extraReservations: [
      buildReservation({
        id: "reservation-4", itemId: "item-2", companyId: "company-2", companyName: "ЗАО Металл",
        productBrand: "МКРП-45", normativeDocument: "", releaseDate: "2026-12-05", quantityPieces: 15,
        remainingPieces: 15, status: "pending", requestedAt: "2026-12-09T09:20:00.000Z",
      }),
      buildReservation({
        id: "reservation-5", companyId: "company-2", companyName: "ЗАО Металл", quantityPieces: 5,
        remainingPieces: 5, status: "pending", isOwn: true, requestedAt: "2026-12-09T09:40:00.000Z",
      }),
    ],
  });
  try {
    const { React, container, body, requests } = context;
    await waitFor(React, () => container.querySelector(".product-warehouse-notice") !== null);
    await clickButton(React, container, "Показать");
    await clickButton(React, container, "ЗАО Металл");
    const dialog = body.querySelector(".product-warehouse-dialog");
    // Only requests of others waiting for the warehouse get a tick (п. 6.8 Положения).
    const checkboxes = () => Array.from(dialog.querySelectorAll('tbody input[type="checkbox"]'));
    assert.deepEqual(
      checkboxes().map((checkbox) => checkbox.getAttribute("aria-label")),
      ["Подтвердить бронь: МКРП-45, выпуск 05.12.2026, 15 шт.", "Подтвердить бронь: ШСУ-35, выпуск 01.12.2026, 20 шт."],
    );
    assert.match(dialog.textContent, /Свои заявки подтверждает другой сотрудник склада/u);
    assert.equal(findButtonOrNull(dialog, "Подтвердить выбранные").disabled, true);

    for (const checkbox of checkboxes()) await toggle(React, checkbox);
    assert.match(dialog.textContent, /Отмечено броней: 2\./u);
    await clickButton(React, dialog, "Подтвердить выбранные");
    await waitFor(React, () => requests.some((request) => request.method === "POST"));
    const confirmation = requests.find((request) => request.method === "POST");
    assert.equal(confirmation.pathname, "/api/product-warehouse/reservations/confirmations");
    assert.deepEqual(JSON.parse(confirmation.body), { reservationIds: ["reservation-4", "reservation-2"] });
    // Nothing else to press: the client card closes and the list of clients stays.
    await waitFor(React, () => body.querySelector(".product-warehouse-dialog") === null);
    assert.ok(findButtonOrNull(container, "ЗАО Металл"));
    assert.deepEqual(toasts, ["Брони подтверждены: ЗАО Металл: 2 позиции"]);
  } finally {
    await context.dispose();
  }
});

const shortage = { reservationId: "reservation-2", quantityPieces: 20, availablePieces: 8 };
const shortageAnswer = {
  status: 409,
  payload: { error: { code: "conflict", message: "ШСУ-35, выпуск 01.12.2026: Свободного остатка не хватает: доступно 8 шт. Отклоните заявку с комментарием.", shortage } },
};

test("a shortage warning offers «Отклонить с комментарием»: the comment is ready, the request is rejected and the list of clients is back", async () => {
  const toasts = [];
  const context = await mountWorkspace({
    roles: ["warehouse"],
    onToast: (title, message) => toasts.push(`${title}: ${message}`),
    respond: ({ pathname }) => pathname.endsWith("/confirmations") ? shortageAnswer : undefined,
  });
  try {
    const { React, container, body, requests } = context;
    await waitFor(React, () => container.querySelector(".product-warehouse-notice") !== null);
    await clickButton(React, container, "Показать");
    await clickButton(React, container, "ЗАО Металл");
    const dialog = body.querySelector(".product-warehouse-dialog");
    assert.equal(findButtonOrNull(dialog, "Отклонить с комментарием"), null);
    const checkbox = dialog.querySelector('tbody input[type="checkbox"]');
    await toggle(React, checkbox);
    await clickButton(React, dialog, "Подтвердить выбранные");
    await waitFor(React, () => findButtonOrNull(dialog, "Отклонить с комментарием") !== null);
    assert.match(dialog.querySelector('[role="alert"]').textContent, /не хватает: доступно 8 шт/u);
    assert.match(dialog.textContent, /«Забронировано 20 шт\., доступно на складе 8 шт\., измените бронь»/u);
    // The warning belongs to the ticked set: changing the ticks removes it with its button.
    await toggle(React, checkbox);
    assert.equal(findButtonOrNull(dialog, "Отклонить с комментарием"), null);
    await toggle(React, checkbox);
    await clickButton(React, dialog, "Подтвердить выбранные");
    await waitFor(React, () => findButtonOrNull(dialog, "Отклонить с комментарием") !== null);

    await clickButton(React, dialog, "Отклонить с комментарием");
    await waitFor(React, () => requests.some((request) => request.pathname.endsWith("/decision")));
    const decision = requests.find((request) => request.pathname.endsWith("/decision"));
    assert.equal(decision.pathname, "/api/product-warehouse/reservations/reservation-2/decision");
    assert.deepEqual(JSON.parse(decision.body), {
      decision: "reject",
      comment: "Забронировано 20 шт., доступно на складе 8 шт., измените бронь",
    });
    await waitFor(React, () => body.querySelector(".product-warehouse-dialog") === null);
    assert.ok(findButtonOrNull(container, "ЗАО Металл"));
    assert.deepEqual(toasts, ["Заявка отклонена: ЗАО Металл — ШСУ-35, 20 шт."]);
  } finally {
    await context.dispose();
  }
});

test("after a shortage rejection the client's list stays while other requests of the client wait; the request card offers the same button", async () => {
  const context = await mountWorkspace({
    roles: ["warehouse"],
    extraReservations: [buildReservation({
      id: "reservation-4", itemId: "item-2", companyId: "company-2", companyName: "ЗАО Металл",
      productBrand: "МКРП-45", normativeDocument: "", releaseDate: "2026-12-05", quantityPieces: 15,
      remainingPieces: 15, status: "pending", requestedAt: "2026-12-09T08:20:00.000Z",
    })],
    respond: ({ pathname, body }) =>
      pathname.endsWith("/decision") && JSON.parse(body).decision === "confirm" ? shortageAnswer : undefined,
  });
  try {
    const { React, container, body, requests } = context;
    await waitFor(React, () => container.querySelector(".product-warehouse-notice") !== null);
    await clickButton(React, container, "Показать");
    await clickButton(React, container, "ЗАО Металл");
    await React.act(async () => {
      body.querySelector(".product-warehouse-dialog tbody tr button")
        .dispatchEvent(new globalThis.window.MouseEvent("click", { bubbles: true }));
    });
    const dialog = () => body.querySelector(".product-warehouse-dialog");
    await clickButton(React, dialog(), "Подтвердить или отклонить");
    await clickButton(React, dialog(), "Подтвердить");
    await waitFor(React, () => findButtonOrNull(dialog(), "Отклонить с комментарием") !== null);
    await clickButton(React, dialog(), "Отклонить с комментарием");
    await waitFor(React, () => requests.filter((request) => request.pathname.endsWith("/decision")).length === 2);
    await waitFor(React, () => dialog()?.getAttribute("aria-label") === "Клиент");
    assert.match(dialog().textContent, /Забронированная продукция/u);
  } finally {
    await context.dispose();
  }
});

test("a request rejected from the client card is no longer ticked or highlighted, the other ticks stay", async () => {
  const other = buildReservation({
    id: "reservation-4", itemId: "item-2", companyId: "company-2", companyName: "ЗАО Металл",
    productBrand: "МКРП-45", normativeDocument: "", releaseDate: "2026-12-05", quantityPieces: 15,
    remainingPieces: 15, status: "pending", requestedAt: "2026-12-09T08:20:00.000Z",
  });
  const context = await mountWorkspace({
    roles: ["warehouse"],
    extraReservations: [other],
    respond: ({ pathname }) => {
      if (pathname.endsWith("/confirmations")) return shortageAnswer;
      if (!pathname.endsWith("/decision")) return undefined;
      const state = buildState(["warehouse"], true, [other]);
      return {
        status: 200,
        payload: {
          ...state,
          reservations: state.reservations.map((entry) =>
            entry.id === "reservation-2" ? { ...entry, status: "rejected" } : entry),
        },
      };
    },
  });
  try {
    const { React, container, body } = context;
    await waitFor(React, () => container.querySelector(".product-warehouse-notice") !== null);
    await clickButton(React, container, "Показать");
    await clickButton(React, container, "ЗАО Металл");
    const dialog = body.querySelector(".product-warehouse-dialog");
    for (const checkbox of dialog.querySelectorAll('tbody input[type="checkbox"]')) await toggle(React, checkbox);
    assert.equal(dialog.querySelectorAll("tbody tr.is-selected").length, 2);
    await clickButton(React, dialog, "Подтвердить выбранные");
    await waitFor(React, () => findButtonOrNull(dialog, "Отклонить с комментарием") !== null);
    await clickButton(React, dialog, "Отклонить с комментарием");
    await waitFor(React, () => /Отмечено броней: 1\./u.test(dialog.textContent));
    const highlighted = Array.from(dialog.querySelectorAll("tbody tr.is-selected"));
    assert.equal(highlighted.length, 1);
    assert.match(highlighted[0].textContent, /МКРП-45/u);
  } finally {
    await context.dispose();
  }
});

test("the warehouse ships in the client card: actual quantities per reservation and one document", async () => {
  const toasts = [];
  const context = await mountWorkspace({
    roles: ["warehouse"],
    onToast: (title, message) => toasts.push(`${title}: ${message}`),
    extraReservations: [buildReservation({
      id: "reservation-6", itemId: "item-2", companyId: "company-1", companyName: "ООО «Огнеупор»",
      productBrand: "МКРП-45", normativeDocument: "", releaseDate: "2026-12-05", quantityPieces: 15,
      remainingPieces: 15, status: "confirmed", requestedAt: "2026-12-09T08:20:00.000Z",
    })],
  });
  try {
    const { React, container, body, dom, requests } = context;
    await waitFor(React, () => container.querySelector(".product-warehouse-notice") !== null);
    await clickButton(React, container, "Бронирование · 1 на подтверждении");
    await clickButton(React, container, "ООО «Огнеупор»");
    const dialog = body.querySelector(".product-warehouse-dialog");
    const headers = Array.from(dialog.querySelectorAll("thead th")).map((cell) => cell.textContent);
    assert.deepEqual(headers.slice(0, 2), ["Отгрузить, шт.", "Дата заявки"]);
    const quantities = Array.from(dialog.querySelectorAll("tbody .product-warehouse-quantity"));
    // Only confirmed and partially shipped reservations take a shipment; the rejected one has no field.
    assert.deepEqual(quantities.map((input) => input.placeholder), ["до 15", "до 30"]);
    const form = dialog.querySelector('form[aria-label="Отгрузка клиенту"]');
    assert.equal(findButtonOrNull(form, "Внести отгрузку").disabled, true);
    assert.equal(form.querySelector("input"), null);

    setValue(React, dom.window, quantities[1], "31");
    const [documentNumber, documentDate] = form.querySelectorAll("input");
    assert.equal(documentDate.value, today());
    await submit(React, dom.window, form);
    assert.match(dialog.querySelector('[role="alert"]').textContent, /номер отгрузочного документа/u);
    setValue(React, dom.window, documentNumber, "ТН-9");
    await submit(React, dom.window, form);
    assert.match(dialog.querySelector('[role="alert"]').textContent, /ШСУ-35, выпуск 01\.12\.2026: отгрузить можно не больше остатка брони — 30 шт/u);
    setValue(React, dom.window, quantities[1], "20");
    setValue(React, dom.window, quantities[0], "15");
    assert.match(form.textContent, /К отгрузке: 2 брони, 35 шт\./u);
    assert.equal(requests.some((request) => request.method === "POST"), false);
    await submit(React, dom.window, form);
    await waitFor(React, () => requests.some((request) => request.method === "POST"));
    const shipment = requests.find((request) => request.method === "POST");
    assert.equal(shipment.pathname, "/api/product-warehouse/reservations/shipments");
    assert.deepEqual(JSON.parse(shipment.body), {
      lines: [{ reservationId: "reservation-6", quantityPieces: "15" }, { reservationId: "reservation-1", quantityPieces: "20" }],
      documentNumber: "ТН-9",
      documentDate: today(),
    });
    // The card stays open with the new remainders; the entered quantities are cleared.
    await waitFor(React, () => toasts.length > 0);
    assert.deepEqual(toasts, ["Отгрузка внесена: ООО «Огнеупор»: 2 позиции, № ТН-9"]);
    assert.ok(body.querySelector(".product-warehouse-dialog"));
    assert.deepEqual(quantities.map((input) => input.value), ["", ""]);
  } finally {
    await context.dispose();
  }
});

test("nobody but the warehouse gets the shipment fields of a client", async () => {
  const context = await mountWorkspace({ roles: ["director"] });
  try {
    const { React, container, body } = context;
    await waitFor(React, () => container.querySelector(".product-warehouse-table") !== null);
    await clickButton(React, container, "Бронирование · 1 на подтверждении");
    await clickButton(React, container, "ООО «Огнеупор»");
    const dialog = body.querySelector(".product-warehouse-dialog");
    assert.equal(dialog.querySelector(".product-warehouse-quantity"), null);
    assert.equal(dialog.querySelector("form"), null);
  } finally {
    await context.dispose();
  }
});

test("the warehouse sets the storage location from the item card; the stock is searched by it", async () => {
  const context = await mountWorkspace({ roles: ["warehouse"] });
  try {
    const { React, container, body, dom, requests } = context;
    await waitFor(React, () => container.querySelector(".product-warehouse-table tbody tr") !== null);
    setValue(React, dom.window, container.querySelector('input[type="search"]'), "ряд 5");
    assert.deepEqual(
      Array.from(container.querySelectorAll(".product-warehouse-table tbody tr")).map((row) => row.children[0].textContent),
      ["ШСУ-35"],
    );
    setValue(React, dom.window, container.querySelector('input[type="search"]'), "");
    await clickButton(React, container, "МКРП-45");
    const dialog = () => body.querySelector(".product-warehouse-dialog");
    // The warehouse changes only the place: characteristics stay with OTK.
    assert.equal(findButtonOrNull(dialog(), "Изменить характеристики"), null);
    await clickButton(React, dialog(), "Указать место хранения");
    const form = dialog().querySelector(".product-warehouse-form");
    setValue(React, dom.window, form.querySelector("input"), "Навес 3");
    await submit(React, dom.window, form);
    await waitFor(React, () => requests.some((request) => request.method === "PATCH"));
    const sent = requests.find((request) => request.method === "PATCH");
    assert.equal(sent.pathname, "/api/product-warehouse/items/item-2/storage-location");
    assert.deepEqual(JSON.parse(sent.body), { storageLocation: "Навес 3" });
    await waitFor(React, () => dialog()?.getAttribute("aria-label") === "Позиция склада");
  } finally {
    await context.dispose();
  }
});

test("OTK enters the output with its quantity and corrects the stock with a reason", async () => {
  const context = await mountWorkspace({ roles: ["output"] });
  try {
    const { React, container, body, dom, requests } = context;
    await waitFor(React, () => findButtonOrNull(container, "Внести выпуск") !== null);
    await clickButton(React, container, "Внести выпуск");
    const form = body.querySelector(".product-warehouse-form");
    const brand = form.querySelector('input[name="productBrand"]');
    setValue(React, dom.window, brand, "МКРП-45");
    const inputs = Array.from(form.querySelectorAll("input"));
    assert.equal(inputs[1].value, "ТУ 14-8-01");
    assert.equal(inputs[3].value, today());

    await submit(React, dom.window, form);
    assert.match(body.querySelector(".form-status-error")?.textContent ?? "", /Укажите количество/u);

    setValue(React, dom.window, inputs[2], "500");
    setValue(React, dom.window, inputs[3], "2026-12-05");
    const [chamotte, damage, meltdowns] = form.querySelectorAll("select");
    setSelect(React, dom.window, chamotte, "Лом");
    setSelect(React, dom.window, damage, "Трещины");
    setSelect(React, dom.window, meltdowns, "yes");
    setValue(React, dom.window, inputs[4], "42,5");
    setValue(React, dom.window, inputs[5], "200");
    setValue(React, dom.window, inputs[6], "1,1");
    // Places already used by other items are suggested.
    assert.deepEqual(
      Array.from(form.querySelectorAll(`datalist[id="${inputs[7].getAttribute("list")}"] option`)).map((option) => option.value),
      ["Склад 2, ряд 5"],
    );
    setValue(React, dom.window, inputs[7], "Навес 3");
    await submit(React, dom.window, form);
    await waitFor(React, () => requests.some((request) => request.pathname === "/api/product-warehouse/items"));
    const sent = requests.find((request) => request.pathname === "/api/product-warehouse/items");
    assert.equal(sent.method, "POST");
    assert.deepEqual(JSON.parse(sent.body), {
      productBrand: "МКРП-45",
      normativeDocument: "ТУ 14-8-01",
      stockPieces: "500",
      releaseDate: "2026-12-05",
      chamotte: "Лом",
      mechanicalDamage: "Трещины",
      hasMeltdowns: true,
      mechanicalStrength: "42,5",
      piecesPerPallet: "200",
      palletWeight: "1,1",
      storageLocation: "Навес 3",
    });
    await waitFor(React, () => body.querySelector(".product-warehouse-dialog") === null);

    await clickButton(React, container, "ШСУ-35");
    await clickButton(React, body.querySelector(".product-warehouse-dialog"), "Корректировка остатка");
    const correction = body.querySelector(".product-warehouse-form");
    const [change] = correction.querySelectorAll("input");
    const reason = correction.querySelector("textarea");
    setValue(React, dom.window, change, "-71");
    setValue(React, dom.window, reason, "бой");
    await submit(React, dom.window, correction);
    assert.match(body.querySelector(".form-status-error")?.textContent ?? "", /меньше забронированного: 30 шт/u);
    setValue(React, dom.window, change, "-5");
    setValue(React, dom.window, reason, " ");
    await submit(React, dom.window, correction);
    assert.match(body.querySelector(".form-status-error")?.textContent ?? "", /причину корректировки/u);
    setValue(React, dom.window, reason, "бой при погрузке");
    await submit(React, dom.window, correction);
    await waitFor(React, () => requests.some((request) => request.pathname.endsWith("/corrections")));
    const corrected = requests.find((request) => request.pathname.endsWith("/corrections"));
    assert.equal(corrected.pathname, "/api/product-warehouse/items/item-1/corrections");
    assert.deepEqual(JSON.parse(corrected.body), { changePieces: "-5", comment: "бой при погрузке" });
  } finally {
    await context.dispose();
  }
});

test("an instance without chamotte shows no chamotte column, fact or form field and sends no chamotte", async () => {
  const context = await mountWorkspace({ roles: ["output"], chamotteEnabled: false });
  try {
    const { React, container, body, dom, requests } = context;
    await waitFor(React, () => container.querySelector(".product-warehouse-table tbody tr") !== null);
    const headers = Array.from(container.querySelectorAll(".product-warehouse-table thead th")).map((cell) => cell.textContent);
    assert.equal(headers.includes("Шамот в составе"), false);
    assert.equal(headers.length, 14 - 1);
    const firstRow = Array.from(container.querySelectorAll(".product-warehouse-table tbody tr")[0].children)
      .map((cell) => cell.textContent);
    assert.deepEqual(firstRow, [
      "ШСУ-35", "ГОСТ 390-96", "100", "30", "20", "70", "01.12.2026", "Склад 2, ряд 5", "Сколы", "Да", "35,5", "240", "1,25",
    ]);
    assert.equal(container.querySelectorAll(".product-warehouse-table tfoot td, .product-warehouse-table tfoot th").length, headers.length);

    // The item card has no chamotte row.
    await clickButton(React, container, "ШСУ-35");
    assert.doesNotMatch(body.querySelector(".product-warehouse-dialog").textContent, /Шамот в составе/u);
    await clickButton(React, body.querySelector(".product-warehouse-dialog"), "Закрыть");

    // The output form has no chamotte select and the request carries no chamotte.
    await clickButton(React, container, "Внести выпуск");
    const form = body.querySelector(".product-warehouse-form");
    assert.doesNotMatch(form.textContent, /Шамот в составе/u);
    const selects = form.querySelectorAll("select");
    assert.equal(selects.length, 2);
    setValue(React, dom.window, form.querySelector('input[name="productBrand"]'), "МКРП-45");
    const inputs = Array.from(form.querySelectorAll("input"));
    setValue(React, dom.window, inputs[2], "500");
    await submit(React, dom.window, form);
    await waitFor(React, () => requests.some((request) => request.pathname === "/api/product-warehouse/items"));
    const sent = JSON.parse(requests.find((request) => request.pathname === "/api/product-warehouse/items").body);
    assert.equal("chamotte" in sent, false);
    assert.equal(sent.productBrand, "МКРП-45");
  } finally {
    await context.dispose();
  }
});

test("the register «Движение по складу» lists receipts and shipments with their documents", async () => {
  const context = await mountWorkspace({ roles: [] });
  try {
    const { React, container, dom } = context;
    await waitFor(React, () => container.querySelector(".product-warehouse-table") !== null);
    await clickButton(React, container, "Движение по складу");
    const rows = () => Array.from(container.querySelectorAll(".product-warehouse-table tbody tr"))
      .map((row) => Array.from(row.children).map((cell) => cell.textContent));
    assert.deepEqual(rows().map((row) => [row[1], row[2], row[4], row[5], row[7], row[8]]), [
      ["Отгрузка", "ШСУ-35, ГОСТ 390-96", "ООО «Огнеупор»", "−30", "30", "№ ТН-7 от 09.12.2026"],
      ["Поступление", "МКРП-45", "—", "+40", "—", "—"],
      ["Поступление", "ШСУ-35, ГОСТ 390-96", "—", "+130", "—", "—"],
    ]);
    setSelect(React, dom.window, container.querySelectorAll(".product-warehouse-filters select")[0], "shipment");
    assert.equal(rows().length, 1);
  } finally {
    await context.dispose();
  }
});

function buildState(roles, chamotteEnabled = true, extraReservations = []) {
  const own = roles.length === 1 && roles[0] === "sales";
  return {
    chamotteEnabled,
    roles,
    dealsVisibility: own ? "own" : "all",
    items: [
      buildItem({ id: "item-1", ...(chamotteEnabled ? {} : { chamotte: null }) }),
      buildItem({
        id: "item-2", productBrand: "МКРП-45", normativeDocument: "", stockPieces: 40, reservedPieces: 0,
        pendingPieces: 0, availablePieces: 40, releaseDate: "2026-12-05", storageLocation: "", ...(chamotteEnabled ? {} : { chamotte: null }),
      }),
    ],
    reservations: [
      buildReservation({
        id: "reservation-3", companyId: "company-1", companyName: "ООО «Огнеупор»", quantityPieces: 50,
        remainingPieces: 50, status: "rejected", isOwn: roles.includes("sales"), decisionComment: "мало на складе",
        decidedByDisplayName: "Кладовщик", decidedAt: "2026-12-09T09:30:00.000Z", requestedAt: "2026-12-09T09:10:00.000Z",
      }),
      buildReservation({
        id: "reservation-2", companyId: "company-2", companyName: "ЗАО Металл", quantityPieces: 20,
        remainingPieces: 20, status: "pending", isUrgent: true, requestedAt: "2026-12-09T09:00:00.000Z",
      }),
      buildReservation({
        id: "reservation-1", companyId: "company-1", companyName: "ООО «Огнеупор»", quantityPieces: 60,
        shippedPieces: 30, remainingPieces: 30, status: "partially_shipped", decidedByDisplayName: "Кладовщик",
        decidedAt: "2026-12-09T08:30:00.000Z", desiredShipmentDate: "2026-12-15",
      }),
      ...extraReservations,
    ],
    companies: [{ id: "company-2", name: "ЗАО Металл" }, { id: "company-1", name: "ООО «Огнеупор»" }],
    movements: [
      buildMovement({
        id: "movement-3", kind: "shipment", changePieces: -30, stockAfterPieces: 100, reservationId: "reservation-1",
        companyName: "ООО «Огнеупор»", reservationRemainingPieces: 30, documentNumber: "ТН-7",
        documentDate: "2026-12-09", createdAt: "2026-12-09T10:00:00.000Z",
      }),
      buildMovement({
        id: "movement-2", itemId: "item-2", changePieces: 40, stockAfterPieces: 40, productBrand: "МКРП-45",
        normativeDocument: "", releaseDate: "2026-12-05", createdAt: "2026-12-09T07:30:00.000Z",
      }),
      buildMovement({ id: "movement-1", changePieces: 130, stockAfterPieces: 130 }),
    ],
    brandOptions: roles.includes("output")
      ? [{ name: "ШСУ-35", normativeDocument: "ГОСТ 390-96" }, { name: "МКРП-45", normativeDocument: "ТУ 14-8-01" }]
      : [],
  };
}

function buildItem(patch) {
  return {
    productBrand: "ШСУ-35", normativeDocument: "ГОСТ 390-96", stockPieces: 100, reservedPieces: 30,
    pendingPieces: 20, availablePieces: 70, releaseDate: "2026-12-01", chamotte: "ШГР-35", mechanicalDamage: "Сколы",
    hasMeltdowns: true, mechanicalStrength: "35.5", piecesPerPallet: 240, palletWeight: "1.25",
    storageLocation: "Склад 2, ряд 5",
    createdByDisplayName: "ОТК", createdAt: "2026-12-09T07:00:00.000Z",
    updatedByDisplayName: "ОТК", updatedAt: "2026-12-09T08:00:00.000Z",
    ...patch,
  };
}

function buildReservation(patch) {
  return {
    itemId: "item-1", productBrand: "ШСУ-35", normativeDocument: "ГОСТ 390-96", releaseDate: "2026-12-01",
    shippedPieces: 0, requestNumber: "", desiredShipmentDate: null, isUrgent: false, comment: "", isOwn: false,
    requestedByDisplayName: "Менеджер", requestedAt: "2026-12-09T08:00:00.000Z",
    submittedAt: "2026-12-09T08:00:00.000Z", isResubmitted: false, decidedByDisplayName: null, decidedAt: null,
    decisionComment: "", cancelRequestedByDisplayName: null, cancelRequestedAt: null, cancelRequestComment: "",
    closedByDisplayName: null, closedAt: null,
    ...patch,
  };
}

function buildMovement(patch) {
  return {
    itemId: "item-1", kind: "receipt", reservationId: null, companyName: "", reservationRemainingPieces: null,
    documentNumber: "", documentDate: null, comment: "", productBrand: "ШСУ-35", normativeDocument: "ГОСТ 390-96",
    releaseDate: "2026-12-01", createdByDisplayName: "ОТК", createdAt: "2026-12-09T07:00:00.000Z",
    ...patch,
  };
}

function today() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

async function toggle(React, checkbox) {
  await React.act(async () => {
    checkbox.dispatchEvent(new globalThis.window.MouseEvent("click", { bubbles: true }));
  });
}

async function mountWorkspace({ roles, chamotteEnabled = true, onToast = () => {}, extraReservations = [], respond = () => undefined }) {
  const dom = new JSDOM(
    '<!doctype html><html><body><div id="root"></div></body></html>',
    { url: "http://127.0.0.1:5173/" },
  );
  const previousGlobals = captureDomGlobals();
  const previousFetch = globalThis.fetch;
  installDomGlobals(dom.window);
  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  const requests = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input), "http://127.0.0.1:5173/");
    const request = { pathname: url.pathname, method: init.method ?? "GET", body: init.body };
    requests.push(request);
    const answer = respond(request);
    if (answer !== undefined) return jsonResponse(answer.payload, answer.status);
    if (url.pathname.startsWith("/api/product-warehouse")) return jsonResponse(buildState(roles, chamotteEnabled, extraReservations));
    return jsonResponse({});
  };
  const { ProductWarehouseWorkspace } = await vite.ssrLoadModule("/src/ProductWarehouse.tsx");
  const container = dom.window.document.querySelector("#root");
  const root = createRoot(container);
  await React.act(async () => {
    root.render(React.createElement(ProductWarehouseWorkspace, { onShowToast: onToast }));
  });
  return {
    React,
    container,
    body: dom.window.document.body,
    dom,
    requests,
    async dispose() {
      await React.act(async () => root.unmount());
      globalThis.fetch = previousFetch;
      restoreDomGlobals(previousGlobals);
      dom.window.close();
    },
  };
}

function findButtonOrNull(root, label) {
  return Array.from(root.querySelectorAll("button")).find((item) => item.textContent === label) ?? null;
}

async function clickButton(React, root, label) {
  const button = findButtonOrNull(root, label);
  assert.ok(button, `Expected a button labelled ${label}`);
  await React.act(async () => {
    button.dispatchEvent(new globalThis.window.MouseEvent("click", { bubbles: true }));
  });
}

function setValue(React, window, input, value) {
  const prototype = input.tagName === "TEXTAREA" ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  React.act(() => {
    setter.call(input, value);
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
  });
}

function setSelect(React, window, select, value) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value")?.set;
  React.act(() => {
    setter.call(select, value);
    select.dispatchEvent(new window.Event("change", { bubbles: true }));
  });
}

async function submit(React, window, form) {
  await React.act(async () => {
    form.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  });
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function waitFor(React, predicate) {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    if (predicate()) return;
    await React.act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
  }
  assert.fail("Timed out waiting for the product warehouse state.");
}

function captureDomGlobals() {
  return Object.fromEntries(
    DOM_GLOBAL_NAMES.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]),
  );
}

function installDomGlobals(window) {
  const domGlobals = {
    document: window.document,
    Element: window.Element,
    Event: window.Event,
    FormData: window.FormData,
    HTMLElement: window.HTMLElement,
    HTMLInputElement: window.HTMLInputElement,
    HTMLTextAreaElement: window.HTMLTextAreaElement,
    MouseEvent: window.MouseEvent,
    navigator: window.navigator,
    Node: window.Node,
    window,
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  for (const [name, value] of Object.entries(domGlobals)) {
    Object.defineProperty(globalThis, name, {
      configurable: true,
      enumerable: true,
      value,
      writable: true,
    });
  }
}

function restoreDomGlobals(previousGlobals) {
  for (const [name, descriptor] of Object.entries(previousGlobals)) {
    if (descriptor === undefined) delete globalThis[name];
    else Object.defineProperty(globalThis, name, descriptor);
  }
}
