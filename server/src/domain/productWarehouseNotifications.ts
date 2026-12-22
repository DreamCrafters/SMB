import type {
  ProductWarehouseMovement,
  ProductWarehouseReservation,
} from "../contracts/productWarehouse.js";

/**
 * Тексты Email/MAX раздела «Оперативный складской учёт» (п. 10 Положения):
 * складу — новая, повторная заявка и запрос отмены; менеджеру — решение склада,
 * отгрузка и закрытие брони. Каждое сообщение самодостаточно: клиент, позиция,
 * количество и кто действовал.
 */
export type ProductWarehouseNotification = { subject: string; text: string };

export function buildProductWarehouseRequestNotification(
  reservations: readonly ProductWarehouseReservation[],
  { resubmitted }: { resubmitted: boolean },
): ProductWarehouseNotification {
  const first = reservations[0];
  if (first === undefined) throw new Error("A reservation request has no lines.");
  const urgent = first.isUrgent ? " — срочно" : "";
  const title = resubmitted
    ? "Исправленная заявка на бронирование отправлена повторно"
    : "Новая заявка на бронирование";
  return {
    subject: `${title}${urgent}: ${first.companyName}`,
    text: [
      `${title}${urgent}. Подтвердите или отклоните её в разделе «Оперативный складской учёт» → «Бронирование».`,
      `Клиент: ${first.companyName}`,
      ...reservations.map((reservation) => `- ${describePosition(reservation)}: ${formatPieces(reservation.quantityPieces)} шт.`),
      ...describeRequestDetails(first),
      `Менеджер: ${first.requestedByDisplayName}`,
    ].join("\n"),
  };
}

export function buildProductWarehouseCancelRequestNotification(
  reservation: ProductWarehouseReservation,
): ProductWarehouseNotification {
  return {
    subject: `Запрошена отмена брони: ${reservation.companyName}`,
    text: [
      "Менеджер просит отменить подтверждённую бронь. Подтвердите отмену в разделе «Оперативный складской учёт» → «Бронирование».",
      `Клиент: ${reservation.companyName}`,
      `Позиция: ${describePosition(reservation)}`,
      `Не отгружено по брони: ${formatPieces(reservation.remainingPieces)} шт.`,
      ...(reservation.cancelRequestComment === "" ? [] : [`Комментарий: ${reservation.cancelRequestComment}`]),
      `Менеджер: ${reservation.cancelRequestedByDisplayName ?? reservation.requestedByDisplayName}`,
    ].join("\n"),
  };
}

export function buildProductWarehouseDecisionNotification(
  reservation: ProductWarehouseReservation,
): ProductWarehouseNotification {
  const confirmed = reservation.status === "confirmed";
  return {
    subject: `${confirmed ? "Бронь подтверждена" : "Бронь отклонена"}: ${reservation.companyName}`,
    text: [
      confirmed
        ? "Склад подтвердил бронь: количество забронировано за клиентом."
        : "Склад отклонил заявку на бронирование. Исправьте её и при необходимости отправьте повторно.",
      `Клиент: ${reservation.companyName}`,
      `Позиция: ${describePosition(reservation)}`,
      `Количество: ${formatPieces(reservation.quantityPieces)} шт.`,
      ...(reservation.decisionComment === "" ? [] : [`Комментарий склада: ${reservation.decisionComment}`]),
      `Решение принял: ${reservation.decidedByDisplayName ?? "—"}`,
    ].join("\n"),
  };
}

/**
 * «Подтвердить выбранные»: одно сообщение автору на клиента вместо письма на
 * каждую строку; одна бронь — прежний текст решения склада.
 */
export function buildProductWarehouseConfirmationNotification(
  reservations: readonly ProductWarehouseReservation[],
): ProductWarehouseNotification {
  const first = reservations[0];
  if (first === undefined) throw new Error("A confirmation has no reservations.");
  if (reservations.length === 1) return buildProductWarehouseDecisionNotification(first);
  return {
    subject: `Брони подтверждены: ${first.companyName}`,
    text: [
      "Склад подтвердил брони: количество забронировано за клиентом.",
      `Клиент: ${first.companyName}`,
      ...reservations.map((reservation) => `- ${describePosition(reservation)}: ${formatPieces(reservation.quantityPieces)} шт.`),
      `Решение принял: ${first.decidedByDisplayName ?? "—"}`,
    ].join("\n"),
  };
}

export function buildProductWarehouseCancelledNotification(
  reservation: ProductWarehouseReservation,
): ProductWarehouseNotification {
  return {
    subject: `Бронь отменена: ${reservation.companyName}`,
    text: [
      "Склад подтвердил отмену брони, неотгруженное количество вернулось в доступный остаток.",
      `Клиент: ${reservation.companyName}`,
      `Позиция: ${describePosition(reservation)}`,
      `Отгружено по брони: ${formatPieces(reservation.shippedPieces)} из ${formatPieces(reservation.quantityPieces)} шт.`,
      `Отмену подтвердил: ${reservation.closedByDisplayName ?? "—"}`,
    ].join("\n"),
  };
}

export function buildProductWarehouseCancelDeclinedNotification(
  reservation: ProductWarehouseReservation,
): ProductWarehouseNotification {
  return {
    subject: `Склад не подтвердил отмену брони: ${reservation.companyName}`,
    text: [
      "Склад не подтвердил отмену брони: бронь действует.",
      `Клиент: ${reservation.companyName}`,
      `Позиция: ${describePosition(reservation)}`,
      `Не отгружено по брони: ${formatPieces(reservation.remainingPieces)} шт.`,
      `Комментарий склада: ${reservation.decisionComment || "—"}`,
    ].join("\n"),
  };
}

/**
 * Отгрузка по одному документу: одно сообщение автору на клиента. Одна бронь —
 * полный текст о ней, несколько — перечень с остатком каждой.
 */
export function buildProductWarehouseShipmentNotification(
  shipments: ReadonlyArray<{ reservation: ProductWarehouseReservation; movement: ProductWarehouseMovement }>,
): ProductWarehouseNotification {
  const first = shipments[0];
  if (first === undefined) throw new Error("A shipment has no reservations.");
  const { reservation, movement } = first;
  const document = `Отгрузочный документ: № ${movement.documentNumber}${movement.documentDate === null ? "" : ` от ${formatDate(movement.documentDate)}`}`;
  const author = `Отгрузку внёс: ${movement.createdByDisplayName}`;
  if (shipments.length > 1) {
    return {
      subject: `Отгрузка по броням: ${reservation.companyName}`,
      text: [
        "Склад отгрузил продукцию по броням клиента.",
        `Клиент: ${reservation.companyName}`,
        ...shipments.map((shipment) =>
          `- ${describePosition(shipment.reservation)}: отгружено ${formatPieces(-shipment.movement.changePieces)} шт., ${
            shipment.reservation.status === "closed"
              ? "бронь закрыта"
              : `остаток брони ${formatPieces(shipment.reservation.remainingPieces)} шт.`
          }`),
        document,
        author,
      ].join("\n"),
    };
  }
  const closed = reservation.status === "closed";
  return {
    subject: `${closed ? "Бронь отгружена полностью и закрыта" : "Частичная отгрузка по брони"}: ${reservation.companyName}`,
    text: [
      closed
        ? "Склад отгрузил бронь полностью, бронь закрыта."
        : "Склад отгрузил часть брони, остаток брони сохраняется за клиентом.",
      `Клиент: ${reservation.companyName}`,
      `Позиция: ${describePosition(reservation)}`,
      `Отгружено: ${formatPieces(-movement.changePieces)} шт.`,
      document,
      `Остаток брони: ${formatPieces(reservation.remainingPieces)} шт.`,
      author,
    ].join("\n"),
  };
}

function describePosition(reservation: ProductWarehouseReservation) {
  return [
    reservation.productBrand,
    reservation.normativeDocument === "" ? undefined : reservation.normativeDocument,
    `выпуск ${formatDate(reservation.releaseDate)}`,
  ].filter((part) => part !== undefined).join(", ");
}

function describeRequestDetails(reservation: ProductWarehouseReservation) {
  return [
    ...(reservation.requestNumber === "" ? [] : [`Номер заявки или договора: ${reservation.requestNumber}`]),
    ...(reservation.desiredShipmentDate === null
      ? []
      : [`Желаемый срок отгрузки: ${formatDate(reservation.desiredShipmentDate)}`]),
    ...(reservation.comment === "" ? [] : [`Комментарий менеджера: ${reservation.comment}`]),
  ];
}

function formatPieces(value: number) {
  return value.toLocaleString("ru-RU");
}

function formatDate(value: string) {
  const [year, month, day] = value.split("-");
  return year === undefined || month === undefined || day === undefined ? value : `${day}.${month}.${year}`;
}
