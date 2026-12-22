import { useEffect, useId, useMemo, useState, type FormEvent, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ManagedTable } from "./ManagedTable";
import { TableCell, TableHeader } from "./TableCell";
import { LoadingIndicator } from "./LoadingIndicator";
import { ProductBrandPicker, ProductionBrandSourceNote } from "./ProductBrandPicker";
import {
  buildProductWarehouseShortageComment,
  canCorrectProductWarehouseStock,
  canReserveProductWarehouse,
  isHoldingProductWarehouseReservation,
  isOpenProductWarehouseReservation,
  productWarehouseAccessOptions,
  productWarehouseChamotteOptions,
  productWarehouseDamageOptions,
  productWarehouseLimits,
  productWarehouseMovementKindLabels,
  productWarehouseMovementKinds,
  productWarehouseReservationStatusLabels,
  validateProductWarehouseClientShipment,
  validateProductWarehouseCorrection,
  validateProductWarehouseDecision,
  validateProductWarehouseItemSubmission,
  validateProductWarehouseReservationRequest,
  validateProductWarehouseResubmission,
  validateProductWarehouseShipment,
  validateProductWarehouseStorageLocation,
  type ProductWarehouseClientShipmentSubmission,
  type ProductWarehouseCompany,
  type ProductWarehouseItem,
  type ProductWarehouseItemSubmission,
  type ProductWarehouseMovement,
  type ProductWarehouseMovementKind,
  type ProductWarehouseReservation,
  type ProductWarehouseReservationRequest,
  type ProductWarehouseResponse,
  type ProductWarehouseResubmission,
  type ProductWarehouseRole,
  type ProductWarehouseShipmentSubmission,
  type ProductWarehouseShortage,
} from "./contracts/productWarehouse";
import {
  cancelProductWarehouseReservation,
  confirmProductWarehouseReservations,
  decideProductWarehouseCancellation,
  correctProductWarehouseStock,
  createProductWarehouseItem,
  createProductWarehouseReservations,
  decideProductWarehouseReservation,
  moveProductWarehouseItem,
  requestProductWarehouse,
  resubmitProductWarehouseReservation,
  shipProductWarehouseClient,
  shipProductWarehouseReservation,
  updateProductWarehouseItem,
  type ProductWarehouseResult,
} from "./services/productWarehouse";
import type { ShowToast } from "./services/toastStack";
import { readShortUserMessage } from "./services/userFacingMessages";

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: ProductWarehouseResponse };

type WorkspaceView = "stock" | "booking" | "movements";

/** Три подраздела Положения (п. 1.4). */
const workspaceViews: ReadonlyArray<{ id: WorkspaceView; label: string }> = [
  { id: "stock", label: "Остатки" },
  { id: "booking", label: "Бронирование" },
  { id: "movements", label: "Движение по складу" },
];

type BookingFilter = "open" | "attention" | "all";

const bookingFilters: ReadonlyArray<{ id: BookingFilter; label: string }> = [
  { id: "open", label: "В работе" },
  { id: "attention", label: "Ждут решения склада" },
  { id: "all", label: "Все, включая закрытые" },
];

type MovementFilter = "all" | ProductWarehouseMovementKind;

/** Окно раздела — стопка карточек: из позиции открывается бронь, из брони — клиент. */
type DialogView =
  | { kind: "item"; itemId: string }
  | { kind: "itemForm"; itemId?: string }
  | { kind: "correction"; itemId: string }
  | { kind: "storageLocation"; itemId: string }
  | { kind: "request" }
  | { kind: "client"; companyId: string }
  | { kind: "reservation"; reservationId: string }
  | { kind: "resubmit"; reservationId: string };

const dialogLabels: Record<DialogView["kind"], string> = {
  item: "Позиция склада",
  itemForm: "Позиция склада: заполнение",
  correction: "Корректировка остатка",
  storageLocation: "Место хранения",
  request: "Заявка на бронирование",
  client: "Клиент",
  reservation: "Бронь",
  resubmit: "Исправление заявки",
};

type ItemDraft = {
  productBrand: string;
  normativeDocument: string;
  stockPieces: string;
  releaseDate: string;
  chamotte: string;
  mechanicalDamage: string;
  hasMeltdowns: "no" | "yes";
  mechanicalStrength: string;
  piecesPerPallet: string;
  palletWeight: string;
  storageLocation: string;
};

/** Ошибка окна; нехватка остатка сразу даёт кнопку «Отклонить с комментарием». */
type DialogProblem = { message: string; shortage?: ProductWarehouseShortage };

type RequestDetailsDraft = {
  companyName: string;
  requestNumber: string;
  desiredShipmentDate: string;
  isUrgent: boolean;
  comment: string;
};

const emptyRequestDetails: RequestDetailsDraft = {
  companyName: "",
  requestNumber: "",
  desiredShipmentDate: "",
  isUrgent: false,
  comment: "",
};

/** Отмеченные строки остатков: позиция → введённое количество. */
type Selection = Record<string, string>;

/**
 * Задача 161 и «Положение о ведении оперативного складского учёта готовой
 * продукции»: остатки, бронирование и движение по складу. ОТК вносит выпуск,
 * менеджер бронирует отмеченные строки под клиента, склад подтверждает брони
 * и вносит отгрузки. Все данные и проверки — на сервере; экран показывает его
 * ответ и после каждого действия получает полное состояние.
 */
export function ProductWarehouseWorkspace({ onShowToast }: { onShowToast: ShowToast }) {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [view, setView] = useState<WorkspaceView>("stock");
  const [dialogStack, setDialogStack] = useState<DialogView[]>([]);
  const [dialogProblem, setDialogProblem] = useState<DialogProblem>({ message: "" });
  const [isSaving, setIsSaving] = useState(false);
  const [itemQuery, setItemQuery] = useState("");
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [showEmpty, setShowEmpty] = useState(false);
  const [selection, setSelection] = useState<Selection>({});
  const [selectionMessage, setSelectionMessage] = useState("");
  const [bookingQuery, setBookingQuery] = useState("");
  const [bookingFilter, setBookingFilter] = useState<BookingFilter>("open");
  const [movementFilter, setMovementFilter] = useState<MovementFilter>("all");
  const [movementQuery, setMovementQuery] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void requestProductWarehouse({ signal: controller.signal }).then((result) => {
      if (controller.signal.aborted) return;
      setState(result.status === "ready"
        ? { status: "ready", data: readData(result) }
        : {
            status: "error",
            message: readShortUserMessage(result.message, "Не удалось загрузить склад."),
          });
    });
    return () => controller.abort();
  }, []);

  const data = state.status === "ready" ? state.data : undefined;
  const roles = data?.roles ?? [];
  const canReserve = canReserveProductWarehouse(roles);
  const isWarehouse = roles.includes("warehouse");

  const visibleItems = useMemo(() => {
    const query = normalizeQuery(itemQuery);
    return (data?.items ?? []).filter((item) =>
      (showEmpty || item.stockPieces > 0 || item.pendingPieces > 0) &&
      (!onlyAvailable || item.availablePieces > 0) &&
      (query === "" || normalizeQuery(`${item.productBrand} ${item.normativeDocument} ${item.storageLocation}`).includes(query)));
  }, [data, itemQuery, onlyAvailable, showEmpty]);

  const clients = useMemo(
    () => summarizeClients(data?.companies ?? [], data?.reservations ?? [], bookingFilter, bookingQuery),
    [data, bookingFilter, bookingQuery],
  );

  const visibleMovements = useMemo(() => {
    const query = normalizeQuery(movementQuery);
    return (data?.movements ?? []).filter((movement) =>
      (movementFilter === "all" || movement.kind === movementFilter) &&
      (query === "" || normalizeQuery(
        `${movement.productBrand} ${movement.normativeDocument} ${movement.companyName} ${movement.documentNumber}`,
      ).includes(query)));
  }, [data, movementFilter, movementQuery]);

  const reservations = data?.reservations ?? [];
  const pendingRequests = reservations.filter(({ status }) => status === "pending");
  const urgentCount = pendingRequests.filter(({ isUrgent }) => isUrgent).length;
  const cancelRequests = reservations.filter((reservation) =>
    isHoldingProductWarehouseReservation(reservation.status) && reservation.cancelRequestedAt !== null);
  const ownRejected = reservations.filter(({ status, isOwn }) => status === "rejected" && isOwn);
  const selectedLines = (data?.items ?? []).flatMap((item) =>
    selection[item.id] === undefined ? [] : [{ item, quantity: selection[item.id] ?? "" }]);

  function setDialogMessage(message: string) {
    setDialogProblem({ message });
  }

  function openDialog(next: DialogView) {
    setDialogMessage("");
    setDialogStack((current) => [...current, next]);
  }

  function closeDialog() {
    if (isSaving) return;
    setDialogMessage("");
    setDialogStack([]);
  }

  function goBack() {
    if (isSaving) return;
    setDialogMessage("");
    setDialogStack((current) => current.slice(0, -1));
  }

  async function reload() {
    const result = await requestProductWarehouse();
    if (result.status === "ready") setState({ status: "ready", data: readData(result) });
  }

  /**
   * Выполняет действие на сервере. Ошибка остаётся внутри окна: страница под
   * ним не видна. Любой отказ, кроме ошибки заполнения, перечитывает состояние:
   * данные могли измениться или ответ не дошёл.
   */
  async function runChange(
    change: () => Promise<ProductWarehouseResult>,
    success: { title: string; message: string; nextStack?: (stack: DialogView[]) => DialogView[] },
  ) {
    if (isSaving) return false;
    setIsSaving(true);
    setDialogMessage("");
    const result = await change();
    setIsSaving(false);
    if (result.status === "error") {
      setDialogProblem({
        message: readShortUserMessage(result.message, "Не удалось сохранить изменение."),
        shortage: result.shortage,
      });
      if (result.httpStatus !== 400) void reload();
      return false;
    }
    setState({ status: "ready", data: readData(result) });
    if (success.nextStack !== undefined) setDialogStack(success.nextStack);
    onShowToast(success.title, success.message, "success");
    return true;
  }

  /**
   * «Отклонить с комментарием» под предупреждением о нехватке остатка: комментарий
   * составляет система. После отклонения склад возвращается к списку броней клиента,
   * а если решать по нему больше нечего — к списку клиентов.
   */
  function rejectShortage(reservation: ProductWarehouseReservation, shortage: ProductWarehouseShortage) {
    const hasMore = reservations.some((entry) => entry.id !== reservation.id &&
      entry.companyId === reservation.companyId && canConfirmProductWarehouseReservation(entry));
    return runChange(
      () => decideProductWarehouseReservation(reservation.id, {
        decision: "reject",
        comment: buildProductWarehouseShortageComment(shortage),
      }),
      {
        title: "Заявка отклонена",
        message: describeReservation(reservation),
        nextStack: (stack) => {
          const rest = stack.at(-1)?.kind === "reservation" ? stack.slice(0, -1) : stack;
          return rest.at(-1)?.kind === "client" && !hasMore ? rest.slice(0, -1) : rest;
        },
      },
    );
  }

  function toggleSelection(item: ProductWarehouseItem, checked: boolean) {
    setSelectionMessage("");
    setSelection((current) => {
      const next = { ...current };
      if (checked) next[item.id] = "";
      else delete next[item.id];
      return next;
    });
  }

  function startRequest() {
    const problems = selectedLines.flatMap(({ item, quantity }) => {
      const pieces = readWholePieces(quantity);
      if (pieces === undefined) return [`${describeItem(item)}: укажите количество целым числом штук.`];
      if (pieces > item.availablePieces) {
        return [`${describeItem(item)}: доступно для брони только ${formatPieces(item.availablePieces)} шт.`];
      }
      return [];
    });
    if (selectedLines.length === 0) {
      setSelectionMessage("Отметьте флажком строки, из которых бронируете.");
      return;
    }
    if (problems.length > 0) {
      setSelectionMessage(problems.join(" "));
      return;
    }
    setSelectionMessage("");
    openDialog({ kind: "request" });
  }

  if (state.status === "loading") {
    return <LoadingIndicator label="Загружаем склад…" variant="panel" />;
  }

  if (state.status === "error") {
    return (
      <main className="workspace laboratory-workspace product-warehouse">
        <ProductWarehouseHeading roles={[]} ownOnly={false} />
        <p className="form-status form-status-error" role="alert">{state.message}</p>
      </main>
    );
  }

  const currentDialog = dialogStack.at(-1);
  const attentionCount = pendingRequests.length + cancelRequests.length;
  const { shortage } = dialogProblem;
  // Somebody else may have decided on the request meanwhile: then there is nothing left to reject.
  const shortReservation = shortage === undefined
    ? undefined
    : reservations.find((entry) => entry.id === shortage.reservationId && canConfirmProductWarehouseReservation(entry));

  return (
    <main className="workspace laboratory-workspace product-warehouse">
      <ProductWarehouseHeading roles={roles} ownOnly={data?.dealsVisibility === "own"} />

      {isWarehouse && attentionCount > 0 ? (
        <p className="product-warehouse-notice" role="status">
          <span>
            {[
              pendingRequests.length > 0
                ? `Ждут подтверждения: ${formatCount(pendingRequests.length, ["заявка", "заявки", "заявок"])}${urgentCount > 0 ? `, срочных — ${urgentCount}` : ""}`
                : "",
              cancelRequests.length > 0
                ? `запрошена отмена: ${formatCount(cancelRequests.length, ["бронь", "брони", "броней"])}`
                : "",
            ].filter((part) => part !== "").join("; ")}.
          </span>
          <button
            className="secondary-button"
            type="button"
            onClick={() => {
              setView("booking");
              setBookingFilter("attention");
              setBookingQuery("");
            }}
          >
            Показать
          </button>
        </p>
      ) : null}
      {canReserve && ownRejected.length > 0 ? (
        <p className="product-warehouse-notice product-warehouse-notice-danger" role="status">
          <span>{`Склад отклонил ваши заявки: ${ownRejected.length}. Исправьте и отправьте повторно или отзовите.`}</span>
          <button
            className="secondary-button"
            type="button"
            onClick={() => openDialog({ kind: "reservation", reservationId: ownRejected[0]?.id ?? "" })}
          >
            Открыть
          </button>
        </p>
      ) : null}

      <div
        className="laboratory-section-tabs product-warehouse-tabs"
        role="tablist"
        aria-label="Оперативный складской учёт"
      >
        {workspaceViews.map((item) => (
          <button
            aria-selected={view === item.id}
            className={view === item.id ? "is-active" : ""}
            key={item.id}
            role="tab"
            type="button"
            onClick={() => setView(item.id)}
          >
            {item.id === "booking" && pendingRequests.length > 0
              ? `${item.label} · ${pendingRequests.length} на подтверждении`
              : item.label}
          </button>
        ))}
      </div>

      {view === "stock" ? (
        <section className="laboratory-history product-warehouse-section" aria-label="Остатки">
          <div className="laboratory-review-filters">
            <div className="laboratory-filters product-warehouse-filters">
              <label>
                <span>Поиск</span>
                <input
                  type="search"
                  placeholder="Марка, норматив или место"
                  value={itemQuery}
                  onChange={(event) => setItemQuery(event.currentTarget.value)}
                />
              </label>
              <label className="product-warehouse-checkbox">
                <input
                  type="checkbox"
                  checked={onlyAvailable}
                  onChange={(event) => setOnlyAvailable(event.currentTarget.checked)}
                />
                <span>Только доступные для брони</span>
              </label>
              <label className="product-warehouse-checkbox">
                <input
                  type="checkbox"
                  checked={showEmpty}
                  onChange={(event) => setShowEmpty(event.currentTarget.checked)}
                />
                <span>Показывать отгруженные полностью</span>
              </label>
              {roles.includes("output") ? (
                <button
                  className="primary-button product-warehouse-add"
                  type="button"
                  onClick={() => openDialog({ kind: "itemForm" })}
                >
                  Внести выпуск
                </button>
              ) : null}
            </div>
          </div>
          {canReserve ? (
            <div className="product-warehouse-selection" role="group" aria-label="Бронирование под клиента">
              <p>
                {selectedLines.length === 0
                  ? "Отметьте флажком строки, из которых бронируете, и укажите количество."
                  : `Отмечено строк: ${selectedLines.length}.`}
              </p>
              <div className="admin-db-actions">
                {selectedLines.length > 0 ? (
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() => {
                      setSelection({});
                      setSelectionMessage("");
                    }}
                  >
                    Снять отметки
                  </button>
                ) : null}
                <button
                  className="primary-button"
                  disabled={selectedLines.length === 0}
                  type="button"
                  onClick={startRequest}
                >
                  Забронировать под клиента
                </button>
              </div>
              {selectionMessage === "" ? null : (
                <p className="form-status form-status-error" role="alert">{selectionMessage}</p>
              )}
            </div>
          ) : null}
          <ProductWarehouseItemsTable
            canSelect={canReserve}
            chamotteEnabled={data?.chamotteEnabled ?? false}
            items={visibleItems}
            selection={selection}
            totalCount={data?.items.length ?? 0}
            onOpen={(itemId) => openDialog({ kind: "item", itemId })}
            onQuantity={(itemId, quantity) => {
              setSelectionMessage("");
              setSelection((current) => ({ ...current, [itemId]: quantity }));
            }}
            onToggle={toggleSelection}
          />
        </section>
      ) : null}

      {view === "booking" ? (
        <section className="laboratory-history product-warehouse-section" aria-label="Бронирование">
          <p className="product-warehouse-hint">
            {data?.dealsVisibility === "own"
              ? "Ваши клиенты. Откройте клиента, чтобы увидеть его брони. Жёлтая метка слева — заявка ждёт решения склада."
              : "Клиенты, под которых забронирована продукция. Откройте клиента, чтобы увидеть его брони. Жёлтая метка слева — клиент ждёт решения склада."}
          </p>
          <div className="laboratory-review-filters">
            <div className="laboratory-filters product-warehouse-filters">
              <label>
                <span>Клиент</span>
                <input
                  type="search"
                  placeholder="Название клиента"
                  value={bookingQuery}
                  onChange={(event) => setBookingQuery(event.currentTarget.value)}
                />
              </label>
              <label>
                <span>Брони</span>
                <select
                  value={bookingFilter}
                  onChange={(event) => setBookingFilter(event.currentTarget.value as BookingFilter)}
                >
                  {bookingFilters.map((filter) => (
                    <option key={filter.id} value={filter.id}>{filter.label}</option>
                  ))}
                </select>
              </label>
            </div>
          </div>
          <ProductWarehouseClientsTable
            clients={clients}
            emptyText={reservations.length === 0
              ? "Броней пока нет: клиенты появляются с первой заявкой."
              : "По выбранным фильтрам клиентов нет."}
            onOpen={(companyId) => openDialog({ kind: "client", companyId })}
          />
        </section>
      ) : null}

      {view === "movements" ? (
        <section className="laboratory-history product-warehouse-section" aria-label="Движение по складу">
          <p className="product-warehouse-hint">
            {data?.dealsVisibility === "own"
              ? "Отгрузки по вашим броням. Строки реестра не удаляются; ошибки исправляет корректировка с комментарием."
              : "Реестр поступлений, отгрузок и корректировок. Строки не удаляются; ошибки исправляет корректировка с комментарием."}
          </p>
          <div className="laboratory-review-filters">
            <div className="laboratory-filters product-warehouse-filters">
              <label>
                <span>Поиск</span>
                <input
                  type="search"
                  placeholder="Марка, клиент или документ"
                  value={movementQuery}
                  onChange={(event) => setMovementQuery(event.currentTarget.value)}
                />
              </label>
              <label>
                <span>Операция</span>
                <select
                  value={movementFilter}
                  onChange={(event) => setMovementFilter(event.currentTarget.value as MovementFilter)}
                >
                  <option value="all">Все операции</option>
                  {productWarehouseMovementKinds.map((kind) => (
                    <option key={kind} value={kind}>{productWarehouseMovementKindLabels[kind]}</option>
                  ))}
                </select>
              </label>
            </div>
          </div>
          <ProductWarehouseMovementsTable
            emptyText={(data?.movements.length ?? 0) === 0 ? "Операций пока нет." : "По выбранным фильтрам операций нет."}
            movements={visibleMovements}
          />
        </section>
      ) : null}

      {currentDialog === undefined || data === undefined ? null : (
        <ProductWarehouseDialog
          ariaLabel={dialogLabels[currentDialog.kind]}
          canGoBack={dialogStack.length > 1}
          isSaving={isSaving}
          message={dialogProblem.message}
          messageAction={shortage === undefined || shortReservation === undefined ? undefined : (
            <div className="product-warehouse-selection" role="group" aria-label="Отклонение из-за нехватки остатка">
              <p>{`Менеджер получит комментарий: «${buildProductWarehouseShortageComment(shortage)}».`}</p>
              <div className="admin-db-actions">
                <button
                  className="secondary-button secondary-button-danger"
                  disabled={isSaving}
                  type="button"
                  onClick={() => { void rejectShortage(shortReservation, shortage); }}
                >
                  Отклонить с комментарием
                </button>
              </div>
            </div>
          )}
          onBack={goBack}
          onClose={closeDialog}
        >
          {currentDialog.kind === "item" ? (
            <ItemCard
              data={data}
              itemId={currentDialog.itemId}
              onCorrect={(itemId) => openDialog({ kind: "correction", itemId })}
              onEdit={(itemId) => openDialog({ kind: "itemForm", itemId })}
              onMove={(itemId) => openDialog({ kind: "storageLocation", itemId })}
              onOpenReservation={(reservationId) => openDialog({ kind: "reservation", reservationId })}
            />
          ) : null}
          {currentDialog.kind === "itemForm" ? (
            <ItemForm
              data={data}
              isSaving={isSaving}
              itemId={currentDialog.itemId}
              onCancel={dialogStack.length > 1 ? goBack : closeDialog}
              onInvalid={setDialogMessage}
              onSubmit={(submission) => {
                const itemId = currentDialog.itemId;
                const { stockPieces: _quantity, ...characteristics } = submission;
                return runChange(
                  () => itemId === undefined
                    ? createProductWarehouseItem(submission)
                    : updateProductWarehouseItem(itemId, characteristics),
                  {
                    title: itemId === undefined ? "Выпуск внесён" : "Характеристики сохранены",
                    message: `${submission.productBrand.trim()}, выпуск ${formatDate(submission.releaseDate)}`,
                    nextStack: (stack) => stack.slice(0, -1),
                  },
                );
              }}
            />
          ) : null}
          {currentDialog.kind === "correction" ? (
            <CorrectionForm
              isSaving={isSaving}
              item={data.items.find((item) => item.id === currentDialog.itemId)}
              onCancel={dialogStack.length > 1 ? goBack : closeDialog}
              onInvalid={setDialogMessage}
              onSubmit={(item, correction) => runChange(
                () => correctProductWarehouseStock(item.id, correction),
                {
                  title: "Корректировка внесена",
                  message: `${describeItem(item)}: ${correction.changePieces.trim()} шт.`,
                  nextStack: (stack) => stack.slice(0, -1),
                },
              )}
            />
          ) : null}
          {currentDialog.kind === "storageLocation" ? (
            <StorageLocationForm
              isSaving={isSaving}
              item={data.items.find((item) => item.id === currentDialog.itemId)}
              items={data.items}
              onCancel={dialogStack.length > 1 ? goBack : closeDialog}
              onInvalid={setDialogMessage}
              onSubmit={(item, storageLocation) => runChange(
                () => moveProductWarehouseItem(item.id, storageLocation),
                {
                  title: "Место хранения сохранено",
                  message: `${describeItem(item)}: ${storageLocation.trim() || "не указано"}`,
                  nextStack: (stack) => stack.slice(0, -1),
                },
              )}
            />
          ) : null}
          {currentDialog.kind === "request" ? (
            <RequestForm
              companies={data.companies}
              isSaving={isSaving}
              lines={selectedLines}
              onCancel={dialogStack.length > 1 ? goBack : closeDialog}
              onInvalid={setDialogMessage}
              onSubmit={async (request) => {
                const done = await runChange(
                  () => createProductWarehouseReservations(request),
                  {
                    title: "Заявка отправлена на склад",
                    message: `${request.companyName.trim()}: ${formatCount(request.lines.length, ["строка", "строки", "строк"])}`,
                    nextStack: (stack) => stack.slice(0, -1),
                  },
                );
                if (done) setSelection({});
                return done;
              }}
            />
          ) : null}
          {currentDialog.kind === "client" ? (
            <ClientCard
              isWarehouse={data.roles.includes("warehouse")}
              company={data.companies.find((company) => company.id === currentDialog.companyId)}
              isSaving={isSaving}
              reservations={data.reservations.filter((reservation) => reservation.companyId === currentDialog.companyId)}
              onConfirm={(company, reservations) => runChange(
                () => confirmProductWarehouseReservations(reservations.map(({ id }) => id)),
                {
                  title: reservations.length === 1 ? "Бронь подтверждена" : "Брони подтверждены",
                  message: `${company.name}: ${formatCount(reservations.length, ["позиция", "позиции", "позиций"])}`,
                  // The client card closes: the warehouse goes on with the list of clients.
                  nextStack: (stack) => stack.slice(0, -1),
                },
              )}
              onEditSelection={() => setDialogMessage("")}
              onInvalid={setDialogMessage}
              onOpenReservation={(reservationId) => openDialog({ kind: "reservation", reservationId })}
              onShip={(company, shipment) => runChange(
                () => shipProductWarehouseClient(shipment),
                {
                  title: "Отгрузка внесена",
                  message: `${company.name}: ${formatCount(shipment.lines.length, ["позиция", "позиции", "позиций"])}, № ${shipment.documentNumber.trim()}`,
                },
              )}
            />
          ) : null}
          {currentDialog.kind === "reservation" ? (
            <ReservationCard
              data={data}
              isSaving={isSaving}
              reservationId={currentDialog.reservationId}
              onCancel={(reservation, comment) => runChange(
                () => cancelProductWarehouseReservation(reservation.id, comment),
                {
                  title: isHoldingProductWarehouseReservation(reservation.status) ? "Отмена запрошена у склада" : "Заявка отозвана",
                  message: describeReservation(reservation),
                },
              )}
              onDecideCancellation={(reservation, decision, comment) => runChange(
                () => decideProductWarehouseCancellation(reservation.id, { decision, comment }),
                {
                  title: decision === "confirm" ? "Бронь отменена" : "В отмене брони отказано",
                  message: describeReservation(reservation),
                },
              )}
              onDecide={(reservation, decision, comment) => runChange(
                () => decideProductWarehouseReservation(reservation.id, { decision, comment }),
                {
                  title: decision === "confirm" ? "Бронь подтверждена" : "Заявка отклонена",
                  message: describeReservation(reservation),
                },
              )}
              onInvalid={setDialogMessage}
              onOpenClient={(companyId) => openDialog({ kind: "client", companyId })}
              onOpenItem={(itemId) => openDialog({ kind: "item", itemId })}
              onResubmit={(reservationId) => openDialog({ kind: "resubmit", reservationId })}
              onShip={(reservation, shipment) => runChange(
                () => shipProductWarehouseReservation(reservation.id, shipment),
                { title: "Отгрузка внесена", message: `${describeReservation(reservation)}: отгружено ${shipment.quantityPieces.trim()} шт.` },
              )}
            />
          ) : null}
          {currentDialog.kind === "resubmit" ? (
            <ResubmitForm
              companies={data.companies}
              data={data}
              isSaving={isSaving}
              reservationId={currentDialog.reservationId}
              onCancel={dialogStack.length > 1 ? goBack : closeDialog}
              onInvalid={setDialogMessage}
              onSubmit={(reservation, resubmission) => runChange(
                () => resubmitProductWarehouseReservation(reservation.id, resubmission),
                {
                  title: "Заявка отправлена повторно",
                  message: `${resubmission.companyName.trim()}: ${resubmission.quantityPieces.trim()} шт.`,
                  nextStack: (stack) => stack.slice(0, -1),
                },
              )}
            />
          ) : null}
        </ProductWarehouseDialog>
      )}
    </main>
  );
}

function ProductWarehouseHeading({ roles, ownOnly }: { roles: readonly ProductWarehouseRole[]; ownOnly: boolean }) {
  return (
    <header className="laboratory-heading">
      <div>
        <span className="eyebrow">Оперативный складской учёт</span>
        <h1>Готовая продукция</h1>
        <p className="product-warehouse-roles">
          {roles.length === 0
            ? "Доступен просмотр остатков, броней и движения по складу."
            : `Ваши роли: ${productWarehouseAccessOptions
              .filter(({ id }) => id !== "view" && roles.includes(id))
              .map(({ label }) => label)
              .join(", ")}.${ownOnly ? " Вы видите свои брони и отгрузки по ним." : ""}`}
        </p>
      </div>
    </header>
  );
}

function ProductWarehouseItemsTable({
  canSelect,
  chamotteEnabled,
  items,
  selection,
  totalCount,
  onOpen,
  onQuantity,
  onToggle,
}: {
  canSelect: boolean;
  chamotteEnabled: boolean;
  items: ProductWarehouseItem[];
  selection: Selection;
  totalCount: number;
  onOpen: (itemId: string) => void;
  onQuantity: (itemId: string, quantity: string) => void;
  onToggle: (item: ProductWarehouseItem, checked: boolean) => void;
}) {
  if (items.length === 0) {
    return (
      <p className="laboratory-empty-note">
        {totalCount === 0 ? "Позиций на складе пока нет: их вносит ОТК." : "По заданным фильтрам позиций нет."}
      </p>
    );
  }
  const totals = items.reduce(
    (sum, item) => ({
      stock: sum.stock + item.stockPieces,
      reserved: sum.reserved + item.reservedPieces,
      pending: sum.pending + item.pendingPieces,
      available: sum.available + item.availablePieces,
    }),
    { stock: 0, reserved: 0, pending: 0, available: 0 },
  );
  return (
    <div className="table-scroll laboratory-table-scroll history-table-scroll product-warehouse-table-scroll">
      <ManagedTable
        tableId="productWarehouse.items"
        columns={[
          ...(canSelect ? ["select" as const] : []),
          "brand", "normative", "stock", "reserved", "pending", "available", "releaseDate", "storageLocation",
          ...(chamotteEnabled ? ["chamotte" as const] : []),
          "damage", "meltdowns", "strength", "palletPieces", "palletWeight",
        ]}
        className="data-table product-warehouse-table"
      >
        <thead>
          <tr>
            {canSelect ? <TableHeader>Бронь, шт.</TableHeader> : null}
            <TableHeader>Марка</TableHeader>
            <TableHeader>Норматив (ГОСТ, ТУ)</TableHeader>
            <TableHeader>Остаток, шт.</TableHeader>
            <TableHeader>Забронировано, шт.</TableHeader>
            <TableHeader>На подтверждении, шт.</TableHeader>
            <TableHeader>Доступно, шт.</TableHeader>
            <TableHeader>Дата выпуска</TableHeader>
            <TableHeader>Место хранения</TableHeader>
            {chamotteEnabled ? <TableHeader>Шамот в составе</TableHeader> : null}
            <TableHeader>Механические повреждения</TableHeader>
            <TableHeader>Выплавки</TableHeader>
            <TableHeader>Механическая прочность, Н/мм²</TableHeader>
            <TableHeader>Количество на поддоне, шт.</TableHeader>
            <TableHeader>Вес на поддоне, т</TableHeader>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const quantity = selection[item.id];
            const isSelected = quantity !== undefined;
            return (
              <tr
                className={`product-warehouse-row${isSelected ? " is-selected" : ""}`}
                key={item.id}
                onClick={(event) => openFromRow(event, () => onOpen(item.id))}
              >
                {canSelect ? (
                  <TableCell className="product-warehouse-select">
                    <input
                      aria-label={`Отметить для брони: ${describeItem(item)}`}
                      checked={isSelected}
                      disabled={!isSelected && item.availablePieces === 0}
                      type="checkbox"
                      onChange={(event) => onToggle(item, event.currentTarget.checked)}
                    />
                    {isSelected ? (
                      <input
                        aria-label={`Количество к бронированию: ${describeItem(item)}`}
                        className="product-warehouse-quantity"
                        inputMode="numeric"
                        placeholder={`до ${formatPieces(item.availablePieces)}`}
                        value={quantity}
                        onChange={(event) => onQuantity(item.id, event.currentTarget.value)}
                      />
                    ) : null}
                  </TableCell>
                ) : null}
                <TableCell>
                  <button className="board-assignment-link" type="button" onClick={() => onOpen(item.id)}>
                    {item.productBrand}
                  </button>
                </TableCell>
                <TableCell>{item.normativeDocument || "—"}</TableCell>
                <TableCell className="product-warehouse-number">{formatPieces(item.stockPieces)}</TableCell>
                <TableCell className="product-warehouse-number">
                  {item.reservedPieces > 0 ? (
                    <button
                      aria-label={`Состав брони: ${describeItem(item)}`}
                      className="board-assignment-link"
                      type="button"
                      onClick={() => onOpen(item.id)}
                    >
                      {formatPieces(item.reservedPieces)}
                    </button>
                  ) : "0"}
                </TableCell>
                <TableCell className="product-warehouse-number">{formatPieces(item.pendingPieces)}</TableCell>
                <TableCell className="product-warehouse-number product-warehouse-available">
                  {formatPieces(item.availablePieces)}
                </TableCell>
                <TableCell>{formatDate(item.releaseDate)}</TableCell>
                <TableCell>{item.storageLocation || "—"}</TableCell>
                {chamotteEnabled ? <TableCell>{item.chamotte ?? "—"}</TableCell> : null}
                <TableCell>{item.mechanicalDamage}</TableCell>
                <TableCell>{item.hasMeltdowns ? "Да" : "Нет"}</TableCell>
                <TableCell className="product-warehouse-number">{formatDecimal(item.mechanicalStrength)}</TableCell>
                <TableCell className="product-warehouse-number">
                  {item.piecesPerPallet === null ? "—" : formatPieces(item.piecesPerPallet)}
                </TableCell>
                <TableCell className="product-warehouse-number">{formatDecimal(item.palletWeight)}</TableCell>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            {canSelect ? <TableCell /> : null}
            <TableHeader scope="row">Итого</TableHeader>
            <TableCell />
            <TableCell className="product-warehouse-number">{formatPieces(totals.stock)}</TableCell>
            <TableCell className="product-warehouse-number">{formatPieces(totals.reserved)}</TableCell>
            <TableCell className="product-warehouse-number">{formatPieces(totals.pending)}</TableCell>
            <TableCell className="product-warehouse-number">{formatPieces(totals.available)}</TableCell>
            <TableCell />
            <TableCell />
            {chamotteEnabled ? <TableCell /> : null}
            <TableCell />
            <TableCell />
            <TableCell />
            <TableCell />
            <TableCell />
          </tr>
        </tfoot>
      </ManagedTable>
    </div>
  );
}

type ClientSummary = {
  company: ProductWarehouseCompany;
  pendingCount: number;
  pendingPieces: number;
  reservedPieces: number;
  openCount: number;
  needsWarehouse: boolean;
  nearestShipment: string | null;
  managers: string[];
  lastRequestedAt: string;
};

function ProductWarehouseClientsTable({
  clients,
  emptyText,
  onOpen,
}: {
  clients: ClientSummary[];
  emptyText: string;
  onOpen: (companyId: string) => void;
}) {
  if (clients.length === 0) return <p className="laboratory-empty-note">{emptyText}</p>;
  return (
    <div className="table-scroll laboratory-table-scroll history-table-scroll product-warehouse-table-scroll">
      <ManagedTable tableId="productWarehouse.clients" className="data-table product-warehouse-table">
        <thead>
          <tr>
            <TableHeader>Клиент</TableHeader>
            <TableHeader>На подтверждении</TableHeader>
            <TableHeader>Забронировано, шт.</TableHeader>
            <TableHeader>Броней в работе</TableHeader>
            <TableHeader>Ближайший срок отгрузки</TableHeader>
            <TableHeader>Менеджер</TableHeader>
            <TableHeader>Последняя заявка</TableHeader>
          </tr>
        </thead>
        <tbody>
          {clients.map((client) => (
            <tr
              className={`product-warehouse-row${client.needsWarehouse ? " needs-attention" : ""}`}
              key={client.company.id}
              onClick={(event) => openFromRow(event, () => onOpen(client.company.id))}
            >
              <TableCell>
                <button className="board-assignment-link" type="button" onClick={() => onOpen(client.company.id)}>
                  {client.company.name}
                </button>
              </TableCell>
              <TableCell>
                {client.pendingCount === 0
                  ? "—"
                  : `${formatCount(client.pendingCount, ["заявка", "заявки", "заявок"])}, ${formatPieces(client.pendingPieces)} шт.`}
              </TableCell>
              <TableCell className="product-warehouse-number">{formatPieces(client.reservedPieces)}</TableCell>
              <TableCell className="product-warehouse-number">{client.openCount}</TableCell>
              <TableCell>{client.nearestShipment === null ? "—" : formatDate(client.nearestShipment)}</TableCell>
              <TableCell>{client.managers.join(", ") || "—"}</TableCell>
              <TableCell>{formatDateTime(client.lastRequestedAt)}</TableCell>
            </tr>
          ))}
        </tbody>
      </ManagedTable>
    </div>
  );
}

type ReservationColumns = "client" | "item";

function ProductWarehouseReservationsTable({
  reservations,
  emptyText,
  columns,
  confirmation,
  shipment,
  onOpen,
}: {
  reservations: ProductWarehouseReservation[];
  emptyText: string;
  /** В карточке клиента клиент известен, в карточке позиции — марка и дата выпуска. */
  columns: ReservationColumns;
  /** Галочки склада «Подтвердить выбранные»: только у чужих заявок на подтверждении. */
  confirmation?: {
    selected: ReadonlySet<string>;
    disabled: boolean;
    onToggle: (reservationId: string, checked: boolean) => void;
  };
  /** Поля склада «Отгрузить, шт.»: фактически отгруженное по подтверждённым броням. */
  shipment?: {
    quantities: Readonly<Record<string, string>>;
    disabled: boolean;
    onQuantity: (reservationId: string, quantity: string) => void;
  };
  onOpen: (reservationId: string) => void;
}) {
  if (reservations.length === 0) return <p className="laboratory-empty-note">{emptyText}</p>;
  const showCompany = columns === "item";
  const showItem = columns === "client";
  const showSelect = confirmation !== undefined;
  const showShip = shipment !== undefined;
  return (
    <div className="table-scroll laboratory-table-scroll history-table-scroll product-warehouse-table-scroll">
      <ManagedTable
        tableId="productWarehouse.reservations"
        columns={[
          ...(showSelect ? ["select" as const] : []),
          ...(showShip ? ["ship" as const] : []),
          "requestedAt",
          ...(showCompany ? ["company" as const] : []),
          ...(showItem ? ["brand" as const, "releaseDate" as const] : []),
          "quantity", "shipped", "remaining", "status", "desiredShipmentDate", "requestNumber", "requestedBy", "comment",
        ]}
        className="data-table product-warehouse-table"
      >
        <thead>
          <tr>
            {showSelect ? <TableHeader>Подтвердить</TableHeader> : null}
            {showShip ? <TableHeader>Отгрузить, шт.</TableHeader> : null}
            <TableHeader>Дата заявки</TableHeader>
            {showCompany ? <TableHeader>Клиент</TableHeader> : null}
            {showItem ? <TableHeader>Марка</TableHeader> : null}
            {showItem ? <TableHeader>Дата выпуска</TableHeader> : null}
            <TableHeader>Количество, шт.</TableHeader>
            <TableHeader>Отгружено, шт.</TableHeader>
            <TableHeader>Остаток брони, шт.</TableHeader>
            <TableHeader>Статус</TableHeader>
            <TableHeader>Срок отгрузки</TableHeader>
            <TableHeader>№ заявки / договора</TableHeader>
            <TableHeader>Менеджер</TableHeader>
            <TableHeader>Комментарий</TableHeader>
          </tr>
        </thead>
        <tbody>
          {reservations.map((reservation) => {
            const shipQuantity = shipment?.quantities[reservation.id] ?? "";
            const isSelected = confirmation?.selected.has(reservation.id) === true && canConfirmProductWarehouseReservation(reservation) ||
              shipQuantity.trim() !== "" && isHoldingProductWarehouseReservation(reservation.status);
            return (
              <tr
                className={`product-warehouse-row${isSelected ? " is-selected" : ""}`}
                key={reservation.id}
                onClick={(event) => openFromRow(event, () => onOpen(reservation.id))}
              >
                {showSelect ? (
                  <TableCell className="product-warehouse-select">
                    {canConfirmProductWarehouseReservation(reservation) ? (
                      <input
                        aria-label={`Подтвердить бронь: ${reservation.productBrand}, выпуск ${formatDate(reservation.releaseDate)}, ${formatPieces(reservation.quantityPieces)} шт.`}
                        checked={confirmation.selected.has(reservation.id)}
                        disabled={confirmation.disabled}
                        type="checkbox"
                        onChange={(event) => {
                          const checked = event.currentTarget.checked;
                          confirmation.onToggle(reservation.id, checked);
                        }}
                      />
                    ) : null}
                  </TableCell>
                ) : null}
                {showShip ? (
                  <TableCell>
                    {isHoldingProductWarehouseReservation(reservation.status) ? (
                      <input
                        aria-label={`Отгрузить по брони: ${reservation.productBrand}, выпуск ${formatDate(reservation.releaseDate)}, до ${formatPieces(reservation.remainingPieces)} шт.`}
                        className="product-warehouse-quantity"
                        disabled={shipment.disabled}
                        inputMode="numeric"
                        placeholder={`до ${formatPieces(reservation.remainingPieces)}`}
                        value={shipQuantity}
                        onChange={(event) => shipment.onQuantity(reservation.id, event.currentTarget.value)}
                      />
                    ) : null}
                  </TableCell>
                ) : null}
                <TableCell>
                  <button className="board-assignment-link" type="button" onClick={() => onOpen(reservation.id)}>
                    {formatDateTime(reservation.requestedAt)}
                  </button>
                </TableCell>
                {showCompany ? <TableCell>{reservation.companyName}</TableCell> : null}
                {showItem ? <TableCell>{reservation.productBrand}</TableCell> : null}
                {showItem ? <TableCell>{formatDate(reservation.releaseDate)}</TableCell> : null}
                <TableCell className="product-warehouse-number">{formatPieces(reservation.quantityPieces)}</TableCell>
                <TableCell className="product-warehouse-number">{formatPieces(reservation.shippedPieces)}</TableCell>
                <TableCell className="product-warehouse-number">
                  {isHoldingProductWarehouseReservation(reservation.status) ? formatPieces(reservation.remainingPieces) : "—"}
                </TableCell>
                <TableCell><ReservationStatus reservation={reservation} /></TableCell>
                <TableCell>{reservation.desiredShipmentDate === null ? "—" : formatDate(reservation.desiredShipmentDate)}</TableCell>
                <TableCell>{reservation.requestNumber || "—"}</TableCell>
                <TableCell>{reservation.requestedByDisplayName}</TableCell>
                <TableCell>{reservation.comment || "—"}</TableCell>
              </tr>
            );
          })}
        </tbody>
      </ManagedTable>
    </div>
  );
}

function ProductWarehouseMovementsTable({
  movements,
  emptyText,
  showItem = true,
}: {
  movements: ProductWarehouseMovement[];
  emptyText: string;
  /** В карточке позиции марка и дата выпуска известны. */
  showItem?: boolean;
}) {
  if (movements.length === 0) return <p className="laboratory-empty-note">{emptyText}</p>;
  return (
    <div className="table-scroll laboratory-table-scroll history-table-scroll product-warehouse-table-scroll">
      <ManagedTable
        tableId="productWarehouse.movements"
        columns={[
          "createdAt", "kind",
          ...(showItem ? ["brand" as const, "releaseDate" as const] : []),
          "company", "change", "stockAfter", "reservationRemaining", "document", "createdBy", "comment",
        ]}
        className="data-table product-warehouse-table"
      >
        <thead>
          <tr>
            <TableHeader>Дата операции</TableHeader>
            <TableHeader>Операция</TableHeader>
            {showItem ? <TableHeader>Позиция</TableHeader> : null}
            {showItem ? <TableHeader>Дата выпуска</TableHeader> : null}
            <TableHeader>Клиент</TableHeader>
            <TableHeader>Количество, шт.</TableHeader>
            <TableHeader>Остаток после, шт.</TableHeader>
            <TableHeader>Остаток брони после, шт.</TableHeader>
            <TableHeader>Отгрузочный документ</TableHeader>
            <TableHeader>Сотрудник</TableHeader>
            <TableHeader>Комментарий</TableHeader>
          </tr>
        </thead>
        <tbody>
          {movements.map((movement) => (
            <tr key={movement.id}>
              <TableCell>{formatDateTime(movement.createdAt)}</TableCell>
              <TableCell>
                <span className={`product-warehouse-movement product-warehouse-movement-${movement.kind}`}>
                  {productWarehouseMovementKindLabels[movement.kind]}
                </span>
              </TableCell>
              {showItem ? (
                <TableCell>
                  {movement.normativeDocument === ""
                    ? movement.productBrand
                    : `${movement.productBrand}, ${movement.normativeDocument}`}
                </TableCell>
              ) : null}
              {showItem ? <TableCell>{formatDate(movement.releaseDate)}</TableCell> : null}
              <TableCell>{movement.companyName || "—"}</TableCell>
              <TableCell className="product-warehouse-number">{formatSignedPieces(movement.changePieces)}</TableCell>
              <TableCell className="product-warehouse-number">{formatPieces(movement.stockAfterPieces)}</TableCell>
              <TableCell className="product-warehouse-number">
                {movement.reservationRemainingPieces === null ? "—" : formatPieces(movement.reservationRemainingPieces)}
              </TableCell>
              <TableCell>{describeDocument(movement)}</TableCell>
              <TableCell>{movement.createdByDisplayName}</TableCell>
              <TableCell>{movement.comment || "—"}</TableCell>
            </tr>
          ))}
        </tbody>
      </ManagedTable>
    </div>
  );
}

function ProductWarehouseDialog({
  ariaLabel,
  canGoBack,
  isSaving,
  message,
  messageAction,
  onBack,
  onClose,
  children,
}: {
  ariaLabel: string;
  canGoBack: boolean;
  isSaving: boolean;
  message: string;
  /** Действие, которое снимает показанную ошибку. */
  messageAction?: ReactNode;
  onBack: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  return createPortal(
    <div
      className="admin-db-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSaving) onClose();
      }}
    >
      <section
        aria-label={ariaLabel}
        aria-modal="true"
        className="admin-db-editor product-warehouse-dialog"
        role="dialog"
      >
        <div className="product-warehouse-dialog-nav">
          {canGoBack ? (
            <button className="secondary-button" disabled={isSaving} type="button" onClick={onBack}>
              ← Назад
            </button>
          ) : <span />}
          <button className="secondary-button" disabled={isSaving} type="button" onClick={onClose}>
            Закрыть
          </button>
        </div>
        {children}
        {message === "" ? null : (
          <p className="form-status form-status-error" role="alert">{message}</p>
        )}
        {messageAction}
      </section>
    </div>,
    document.body,
  );
}

function CardHeading({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle?: string }) {
  return (
    <div className="admin-db-clear-copy product-warehouse-card-heading">
      <span>{eyebrow}</span>
      <strong>{title}</strong>
      {subtitle === undefined ? null : <p>{subtitle}</p>}
    </div>
  );
}

function Facts({ rows }: { rows: ReadonlyArray<readonly [string, ReactNode]> }) {
  return (
    <dl className="product-warehouse-facts">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function ItemCard({
  data,
  itemId,
  onCorrect,
  onEdit,
  onMove,
  onOpenReservation,
}: {
  data: ProductWarehouseResponse;
  itemId: string;
  onCorrect: (itemId: string) => void;
  onEdit: (itemId: string) => void;
  onMove: (itemId: string) => void;
  onOpenReservation: (reservationId: string) => void;
}) {
  const item = data.items.find((entry) => entry.id === itemId);
  if (item === undefined) {
    return <p className="laboratory-empty-note">Позиции нет на складе.</p>;
  }
  const composition = data.reservations
    .filter((reservation) => reservation.itemId === item.id &&
      (reservation.status === "pending" || isHoldingProductWarehouseReservation(reservation.status)))
    .sort(compareReservations);
  const visibleReserved = composition
    .filter(({ status }) => isHoldingProductWarehouseReservation(status))
    .reduce((sum, reservation) => sum + reservation.remainingPieces, 0);
  const hiddenReserved = item.reservedPieces - visibleReserved;
  const movements = data.movements.filter((movement) => movement.itemId === item.id);

  return (
    <>
      <CardHeading
        eyebrow="Позиция склада"
        title={item.productBrand}
        subtitle={`Выпуск ${formatDate(item.releaseDate)}`}
      />
      <Facts
        rows={[
          ["Норматив (ГОСТ, ТУ)", item.normativeDocument || "—"],
          ["Остаток, шт.", formatPieces(item.stockPieces)],
          ["Забронировано, шт.", formatPieces(item.reservedPieces)],
          ["На подтверждении, шт.", formatPieces(item.pendingPieces)],
          ["Доступно для брони, шт.", formatPieces(item.availablePieces)],
          ...(data.chamotteEnabled ? [["Шамот в составе", item.chamotte ?? "—"] as [string, string]] : []),
          ["Механические повреждения", item.mechanicalDamage],
          ["Выплавки", item.hasMeltdowns ? "Да" : "Нет"],
          ["Механическая прочность, Н/мм² (МПа)", formatDecimal(item.mechanicalStrength)],
          ["Количество на поддоне, шт.", item.piecesPerPallet === null ? "—" : formatPieces(item.piecesPerPallet)],
          ["Вес на поддоне, т", formatDecimal(item.palletWeight)],
          ["Место хранения", item.storageLocation || "—"],
          ["Внесено", `${formatDateTime(item.createdAt)}, ${item.createdByDisplayName}`],
        ]}
      />
      {data.roles.includes("output") || canCorrectProductWarehouseStock(data.roles) ? (
        <div className="admin-db-actions product-warehouse-actions">
          {data.roles.includes("output") ? (
            <button className="secondary-button" type="button" onClick={() => onEdit(item.id)}>
              Изменить характеристики
            </button>
          ) : null}
          {data.roles.includes("warehouse") ? (
            <button className="secondary-button" type="button" onClick={() => onMove(item.id)}>
              {item.storageLocation === "" ? "Указать место хранения" : "Изменить место хранения"}
            </button>
          ) : null}
          {canCorrectProductWarehouseStock(data.roles) ? (
            <button className="secondary-button" type="button" onClick={() => onCorrect(item.id)}>
              Корректировка остатка
            </button>
          ) : null}
        </div>
      ) : null}
      <h3 className="product-warehouse-subheading">Состав брони</h3>
      <p className="product-warehouse-hint">
        Подтверждённые складом брони и заявки на подтверждении. Каждая заявка — отдельная бронь.
      </p>
      <ProductWarehouseReservationsTable
        columns="item"
        emptyText={hiddenReserved > 0 ? "Ваших броней по этой позиции нет." : "Броней по этой позиции нет."}
        reservations={composition}
        onOpen={onOpenReservation}
      />
      {hiddenReserved > 0 ? (
        <p className="product-warehouse-hint">{`Ещё ${formatPieces(hiddenReserved)} шт. забронировано другими менеджерами.`}</p>
      ) : null}
      <h3 className="product-warehouse-subheading">Движение по позиции</h3>
      <ProductWarehouseMovementsTable
        emptyText="Операций по позиции нет."
        movements={movements}
        showItem={false}
      />
    </>
  );
}

function ItemForm({
  data,
  itemId,
  isSaving,
  onCancel,
  onInvalid,
  onSubmit,
}: {
  data: ProductWarehouseResponse;
  itemId?: string;
  isSaving: boolean;
  onCancel: () => void;
  onInvalid: (message: string) => void;
  onSubmit: (submission: ProductWarehouseItemSubmission) => Promise<boolean>;
}) {
  const item = itemId === undefined ? undefined : data.items.find((entry) => entry.id === itemId);
  const [draft, setDraft] = useState<ItemDraft>(() => item === undefined ? emptyItemDraft() : toItemDraft(item));
  const brandNormatives = useMemo(
    () => new Map(data.brandOptions.map((option) => [brandKey(option.name), option.normativeDocument])),
    [data.brandOptions],
  );
  const fieldId = useId();

  if (itemId !== undefined && item === undefined) {
    return <p className="laboratory-empty-note">Позиции нет на складе.</p>;
  }
  const isCreate = item === undefined;
  // Brand, norm and release date identify reserved goods: the server refuses to change them meanwhile.
  const identityLocked = item !== undefined && item.reservedPieces + item.pendingPieces > 0;

  function update(patch: Partial<ItemDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
  }

  function changeBrand(productBrand: string) {
    setDraft((current) => {
      // The norm follows the chosen brand until OTK types another one.
      const previousNormative = brandNormatives.get(brandKey(current.productBrand)) ?? "";
      const nextNormative = brandNormatives.get(brandKey(productBrand));
      const isAutomatic = current.normativeDocument === "" || current.normativeDocument === previousNormative;
      return {
        ...current,
        productBrand,
        normativeDocument: nextNormative !== undefined && isAutomatic ? nextNormative : current.normativeDocument,
      };
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submission = toItemSubmission(draft, isCreate, data.chamotteEnabled);
    const validation = validateProductWarehouseItemSubmission(
      submission,
      isCreate ? "create" : "update",
      data.chamotteEnabled,
    );
    if (!validation.ok) {
      onInvalid(validation.errors.join(" "));
      return;
    }
    await onSubmit(submission);
  }

  return (
    <>
      <CardHeading
        eyebrow={isCreate ? "Внесение выпуска" : "Изменение характеристик"}
        title={isCreate ? "Произведённая продукция для склада" : item.productBrand}
        subtitle={isCreate
          ? "Количество станет остатком позиции и строкой «Поступление» в движении по складу."
          : `Выпуск ${formatDate(item.releaseDate)}. Остаток меняется только корректировкой.`}
      />
      <form className="product-warehouse-form" noValidate onSubmit={submit}>
        <fieldset disabled={isSaving}>
          <div className="admin-db-editor-grid product-warehouse-form-grid">
            <div className="admin-db-editor-field">
              <label htmlFor={`${fieldId}-brand`}>Марка</label>
              {identityLocked ? (
                <input disabled id={`${fieldId}-brand`} value={draft.productBrand} />
              ) : (
                <>
                  <ProductBrandPicker
                    ariaLabel="Марка"
                    id={`${fieldId}-brand`}
                    labels={data.brandOptions.map((option) => option.name)}
                    name="productBrand"
                    value={draft.productBrand}
                    onChange={changeBrand}
                  />
                  <ProductionBrandSourceNote />
                </>
              )}
            </div>
            <label className="admin-db-editor-field">
              <span>Норматив (ГОСТ, ТУ)</span>
              <input
                disabled={identityLocked}
                maxLength={productWarehouseLimits.normativeMaxLength}
                value={draft.normativeDocument}
                onChange={(event) => update({ normativeDocument: event.currentTarget.value })}
              />
            </label>
            {isCreate ? (
              <label className="admin-db-editor-field">
                <span>Количество, шт.</span>
                <input
                  inputMode="numeric"
                  value={draft.stockPieces}
                  onChange={(event) => update({ stockPieces: event.currentTarget.value })}
                />
              </label>
            ) : null}
            <label className="admin-db-editor-field">
              <span>Дата выпуска</span>
              <input
                disabled={identityLocked}
                type="date"
                min={productWarehouseLimits.minDate}
                max={productWarehouseLimits.maxDate}
                value={draft.releaseDate}
                onChange={(event) => update({ releaseDate: event.currentTarget.value })}
              />
            </label>
            {data.chamotteEnabled ? (
              <label className="admin-db-editor-field">
                <span>Шамот в составе</span>
                <select
                  value={draft.chamotte}
                  onChange={(event) => update({ chamotte: event.currentTarget.value })}
                >
                  <option value="">Выберите</option>
                  {productWarehouseChamotteOptions.map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
              </label>
            ) : null}
            <label className="admin-db-editor-field">
              <span>Механические повреждения</span>
              <select
                value={draft.mechanicalDamage}
                onChange={(event) => update({ mechanicalDamage: event.currentTarget.value })}
              >
                {productWarehouseDamageOptions.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </label>
            <label className="admin-db-editor-field">
              <span>Выплавки</span>
              <select
                value={draft.hasMeltdowns}
                onChange={(event) => update({ hasMeltdowns: event.currentTarget.value === "yes" ? "yes" : "no" })}
              >
                <option value="no">Нет</option>
                <option value="yes">Да</option>
              </select>
            </label>
            <label className="admin-db-editor-field">
              <span>Механическая прочность, Н/мм² (МПа)</span>
              <input
                inputMode="decimal"
                value={draft.mechanicalStrength}
                onChange={(event) => update({ mechanicalStrength: event.currentTarget.value })}
              />
            </label>
            <label className="admin-db-editor-field">
              <span>Количество на поддоне, шт.</span>
              <input
                inputMode="numeric"
                value={draft.piecesPerPallet}
                onChange={(event) => update({ piecesPerPallet: event.currentTarget.value })}
              />
            </label>
            <label className="admin-db-editor-field">
              <span>Вес на поддоне, т</span>
              <input
                inputMode="decimal"
                value={draft.palletWeight}
                onChange={(event) => update({ palletWeight: event.currentTarget.value })}
              />
            </label>
            <StorageLocationField
              items={data.items}
              value={draft.storageLocation}
              onChange={(storageLocation) => update({ storageLocation })}
            />
          </div>
          {identityLocked ? (
            <p className="product-warehouse-hint">
              Марку, норматив и дату выпуска нельзя менять, пока по позиции есть брони или заявки на подтверждении.
            </p>
          ) : null}
          <div className="admin-db-actions product-warehouse-actions">
            <button className="secondary-button" type="button" onClick={onCancel}>
              Отмена
            </button>
            <button className="primary-button" type="submit">
              {isSaving
                ? <LoadingIndicator label="Сохраняем…" variant="button" />
                : isCreate ? "Внести выпуск" : "Сохранить"}
            </button>
          </div>
        </fieldset>
      </form>
    </>
  );
}

/** Место хранения — свободный текст; подсказки — места, уже указанные у других позиций. */
function StorageLocationField({
  items,
  value,
  onChange,
}: {
  items: readonly ProductWarehouseItem[];
  value: string;
  onChange: (value: string) => void;
}) {
  const listId = `product-warehouse-locations-${useId().replaceAll(":", "")}`;
  const locations = [...new Set(items.map(({ storageLocation }) => storageLocation).filter((location) => location !== ""))]
    .sort((left, right) => left.localeCompare(right, "ru"));
  return (
    <label className="admin-db-editor-field">
      <span>Место хранения</span>
      <input
        autoComplete="off"
        list={listId}
        maxLength={productWarehouseLimits.storageLocationMaxLength}
        placeholder="Склад, ряд, место"
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
      <datalist id={listId}>
        {locations.map((location) => <option key={location} value={location} />)}
      </datalist>
    </label>
  );
}

function StorageLocationForm({
  item,
  items,
  isSaving,
  onCancel,
  onInvalid,
  onSubmit,
}: {
  item: ProductWarehouseItem | undefined;
  items: readonly ProductWarehouseItem[];
  isSaving: boolean;
  onCancel: () => void;
  onInvalid: (message: string) => void;
  onSubmit: (item: ProductWarehouseItem, storageLocation: string) => Promise<boolean>;
}) {
  const [storageLocation, setStorageLocation] = useState(item?.storageLocation ?? "");
  if (item === undefined) return <p className="laboratory-empty-note">Позиции нет на складе.</p>;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (item === undefined) return;
    const validation = validateProductWarehouseStorageLocation({ storageLocation });
    if (!validation.ok) {
      onInvalid(validation.errors.join(" "));
      return;
    }
    await onSubmit(item, storageLocation);
  }

  return (
    <>
      <CardHeading
        eyebrow="Место хранения"
        title={item.productBrand}
        subtitle={`Выпуск ${formatDate(item.releaseDate)} · остаток ${formatPieces(item.stockPieces)} шт.`}
      />
      <form className="product-warehouse-form" noValidate onSubmit={submit}>
        <fieldset disabled={isSaving}>
          <StorageLocationField items={items} value={storageLocation} onChange={setStorageLocation} />
          <div className="admin-db-actions product-warehouse-actions">
            <button className="secondary-button" type="button" onClick={onCancel}>Отмена</button>
            <button className="primary-button" type="submit">
              {isSaving ? <LoadingIndicator label="Сохраняем…" variant="button" /> : "Сохранить"}
            </button>
          </div>
        </fieldset>
      </form>
    </>
  );
}

function CorrectionForm({
  item,
  isSaving,
  onCancel,
  onInvalid,
  onSubmit,
}: {
  item: ProductWarehouseItem | undefined;
  isSaving: boolean;
  onCancel: () => void;
  onInvalid: (message: string) => void;
  onSubmit: (item: ProductWarehouseItem, correction: { changePieces: string; comment: string }) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState({ changePieces: "", comment: "" });
  if (item === undefined) return <p className="laboratory-empty-note">Позиции нет на складе.</p>;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (item === undefined) return;
    const validation = validateProductWarehouseCorrection(draft);
    if (!validation.ok) {
      onInvalid(validation.errors.join(" "));
      return;
    }
    const stockAfter = item.stockPieces + validation.value.changePieces;
    if (stockAfter < item.reservedPieces) {
      onInvalid(`Остаток не может стать меньше забронированного: ${formatPieces(item.reservedPieces)} шт.`);
      return;
    }
    await onSubmit(item, draft);
  }

  return (
    <>
      <CardHeading
        eyebrow="Корректировка остатка"
        title={item.productBrand}
        subtitle={`Выпуск ${formatDate(item.releaseDate)} · остаток ${formatPieces(item.stockPieces)} шт., забронировано ${formatPieces(item.reservedPieces)} шт.`}
      />
      <form className="product-warehouse-form" noValidate onSubmit={submit}>
        <fieldset disabled={isSaving}>
          <div className="admin-db-editor-grid product-warehouse-form-grid">
            <label className="admin-db-editor-field">
              <span>Изменение остатка, шт.</span>
              <input
                inputMode="text"
                placeholder="−5 или +10"
                value={draft.changePieces}
                onChange={(event) => {
                  const changePieces = event.currentTarget.value;
                  setDraft((current) => ({ ...current, changePieces }));
                }}
              />
              <small>{`Остаток не может стать меньше ${formatPieces(item.reservedPieces)} шт.`}</small>
            </label>
            <label className="admin-db-editor-field product-warehouse-wide-field">
              <span>Причина корректировки</span>
              <textarea
                maxLength={productWarehouseLimits.commentMaxLength}
                value={draft.comment}
                onChange={(event) => {
                  const comment = event.currentTarget.value;
                  setDraft((current) => ({ ...current, comment }));
                }}
              />
            </label>
          </div>
          <p className="product-warehouse-hint">Корректировка станет строкой реестра «Движение по складу» и не удаляется.</p>
          <div className="admin-db-actions product-warehouse-actions">
            <button className="secondary-button" type="button" onClick={onCancel}>Отмена</button>
            <button className="primary-button" type="submit">
              {isSaving ? <LoadingIndicator label="Сохраняем…" variant="button" /> : "Внести корректировку"}
            </button>
          </div>
        </fieldset>
      </form>
    </>
  );
}

function RequestDetailsFields({
  companies,
  draft,
  onChange,
}: {
  companies: readonly ProductWarehouseCompany[];
  draft: RequestDetailsDraft;
  onChange: (patch: Partial<RequestDetailsDraft>) => void;
}) {
  const listId = `product-warehouse-clients-${useId().replaceAll(":", "")}`;
  return (
    <>
      <label className="admin-db-editor-field">
        <span>Название клиента</span>
        <input
          autoComplete="off"
          list={listId}
          maxLength={productWarehouseLimits.companyMaxLength}
          placeholder="Из списка или новый"
          value={draft.companyName}
          onChange={(event) => onChange({ companyName: event.currentTarget.value })}
        />
        <datalist id={listId}>
          {companies.map((company) => <option key={company.id} value={company.name} />)}
        </datalist>
      </label>
      <label className="admin-db-editor-field">
        <span>Номер заявки / договора</span>
        <input
          maxLength={productWarehouseLimits.requestNumberMaxLength}
          value={draft.requestNumber}
          onChange={(event) => onChange({ requestNumber: event.currentTarget.value })}
        />
      </label>
      <label className="admin-db-editor-field">
        <span>Желаемый срок отгрузки</span>
        <input
          type="date"
          min={productWarehouseLimits.minDate}
          max={productWarehouseLimits.maxDate}
          value={draft.desiredShipmentDate}
          onChange={(event) => onChange({ desiredShipmentDate: event.currentTarget.value })}
        />
      </label>
      <label className="product-warehouse-checkbox product-warehouse-urgent">
        <input
          type="checkbox"
          checked={draft.isUrgent}
          onChange={(event) => onChange({ isUrgent: event.currentTarget.checked })}
        />
        <span>Срочно — склад рассматривает не дольше 2 рабочих часов</span>
      </label>
      <label className="admin-db-editor-field product-warehouse-wide-field">
        <span>Комментарий</span>
        <textarea
          maxLength={productWarehouseLimits.commentMaxLength}
          value={draft.comment}
          onChange={(event) => onChange({ comment: event.currentTarget.value })}
        />
      </label>
    </>
  );
}

function RequestForm({
  companies,
  lines,
  isSaving,
  onCancel,
  onInvalid,
  onSubmit,
}: {
  companies: readonly ProductWarehouseCompany[];
  lines: ReadonlyArray<{ item: ProductWarehouseItem; quantity: string }>;
  isSaving: boolean;
  onCancel: () => void;
  onInvalid: (message: string) => void;
  onSubmit: (request: ProductWarehouseReservationRequest) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState<RequestDetailsDraft>(emptyRequestDetails);
  if (lines.length === 0) {
    return <p className="laboratory-empty-note">Отмеченных строк нет: отметьте строки в таблице остатков.</p>;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const request: ProductWarehouseReservationRequest = {
      ...draft,
      lines: lines.map(({ item, quantity }) => ({ itemId: item.id, quantityPieces: quantity })),
    };
    const validation = validateProductWarehouseReservationRequest(request);
    if (!validation.ok) {
      onInvalid(validation.errors.join(" "));
      return;
    }
    const tooMuch = lines.find(({ item, quantity }) => (readWholePieces(quantity) ?? 0) > item.availablePieces);
    if (tooMuch !== undefined) {
      onInvalid(`${describeItem(tooMuch.item)}: доступно для брони только ${formatPieces(tooMuch.item.availablePieces)} шт.`);
      return;
    }
    await onSubmit(request);
  }

  return (
    <>
      <CardHeading
        eyebrow="Заявка на бронирование"
        title="Забронировать под клиента"
        subtitle="До подтверждения складом количество не считается забронированным, и отгрузку клиенту гарантировать нельзя."
      />
      <ul className="product-warehouse-lines">
        {lines.map(({ item, quantity }) => (
          <li key={item.id}>
            <strong>{`${describeItem(item)}: ${quantity.trim()} шт.`}</strong>
            <span>{`доступно ${formatPieces(item.availablePieces)} шт.`}</span>
          </li>
        ))}
      </ul>
      <form className="product-warehouse-form" noValidate onSubmit={submit}>
        <fieldset disabled={isSaving}>
          <div className="admin-db-editor-grid product-warehouse-form-grid">
            <RequestDetailsFields
              companies={companies}
              draft={draft}
              onChange={(patch) => setDraft((current) => ({ ...current, ...patch }))}
            />
          </div>
          <div className="admin-db-actions product-warehouse-actions">
            <button className="secondary-button" type="button" onClick={onCancel}>Отмена</button>
            <button className="primary-button" type="submit">
              {isSaving
                ? <LoadingIndicator label="Отправляем…" variant="button" />
                : "Отправить на подтверждение бронирования на склад"}
            </button>
          </div>
        </fieldset>
      </form>
    </>
  );
}

function ResubmitForm({
  data,
  companies,
  reservationId,
  isSaving,
  onCancel,
  onInvalid,
  onSubmit,
}: {
  data: ProductWarehouseResponse;
  companies: readonly ProductWarehouseCompany[];
  reservationId: string;
  isSaving: boolean;
  onCancel: () => void;
  onInvalid: (message: string) => void;
  onSubmit: (reservation: ProductWarehouseReservation, resubmission: ProductWarehouseResubmission) => Promise<boolean>;
}) {
  const reservation = data.reservations.find((entry) => entry.id === reservationId);
  const [draft, setDraft] = useState<RequestDetailsDraft & { quantityPieces: string }>(() => ({
    companyName: reservation?.companyName ?? "",
    requestNumber: reservation?.requestNumber ?? "",
    desiredShipmentDate: reservation?.desiredShipmentDate ?? "",
    isUrgent: reservation?.isUrgent ?? false,
    comment: reservation?.comment ?? "",
    quantityPieces: reservation === undefined ? "" : String(reservation.quantityPieces),
  }));
  if (reservation === undefined || reservation.status !== "rejected") {
    return <p className="laboratory-empty-note">Повторно отправить можно только отклонённую заявку.</p>;
  }
  const item = data.items.find((entry) => entry.id === reservation.itemId);
  const availablePieces = item?.availablePieces ?? 0;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (reservation === undefined) return;
    const validation = validateProductWarehouseResubmission(draft);
    if (!validation.ok) {
      onInvalid(validation.errors.join(" "));
      return;
    }
    if (validation.value.quantityPieces > availablePieces) {
      onInvalid(`Доступно для брони только ${formatPieces(availablePieces)} шт.`);
      return;
    }
    await onSubmit(reservation, draft);
  }

  return (
    <>
      <CardHeading
        eyebrow="Исправление заявки"
        title={`${reservation.productBrand}, выпуск ${formatDate(reservation.releaseDate)}`}
        subtitle={`Комментарий склада: ${reservation.decisionComment || "—"}`}
      />
      <form className="product-warehouse-form" noValidate onSubmit={submit}>
        <fieldset disabled={isSaving}>
          <div className="admin-db-editor-grid product-warehouse-form-grid">
            <label className="admin-db-editor-field">
              <span>Количество, шт.</span>
              <input
                inputMode="numeric"
                value={draft.quantityPieces}
                onChange={(event) => {
                  const quantityPieces = event.currentTarget.value;
                  setDraft((current) => ({ ...current, quantityPieces }));
                }}
              />
              <small>{`Доступно ${formatPieces(availablePieces)} шт.`}</small>
            </label>
            <RequestDetailsFields
              companies={companies}
              draft={draft}
              onChange={(patch) => setDraft((current) => ({ ...current, ...patch }))}
            />
          </div>
          <div className="admin-db-actions product-warehouse-actions">
            <button className="secondary-button" type="button" onClick={onCancel}>Отмена</button>
            <button className="primary-button" type="submit">
              {isSaving ? <LoadingIndicator label="Отправляем…" variant="button" /> : "Отправить повторно на склад"}
            </button>
          </div>
        </fieldset>
      </form>
    </>
  );
}

function ClientCard({
  isWarehouse,
  company,
  isSaving,
  reservations,
  onConfirm,
  onEditSelection,
  onInvalid,
  onOpenReservation,
  onShip,
}: {
  /** Роль склада: подтверждение галочками и отгрузка — прямо в карточке клиента (доработки задачи 161). */
  isWarehouse: boolean;
  company: ProductWarehouseCompany | undefined;
  isSaving: boolean;
  reservations: ProductWarehouseReservation[];
  onConfirm: (company: ProductWarehouseCompany, reservations: ProductWarehouseReservation[]) => Promise<boolean>;
  /** Отметки изменились: прежняя ошибка, в том числе нехватка остатка, к ним уже не относится. */
  onEditSelection: () => void;
  onInvalid: (message: string) => void;
  onOpenReservation: (reservationId: string) => void;
  onShip: (company: ProductWarehouseCompany, shipment: ProductWarehouseClientShipmentSubmission) => Promise<boolean>;
}) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set());
  const [shipQuantities, setShipQuantities] = useState<Readonly<Record<string, string>>>({});
  const [documentNumber, setDocumentNumber] = useState("");
  const [documentDate, setDocumentDate] = useState(todayDate);
  // A decided request loses its tick: sent again after a correction, it has to be ticked anew.
  useEffect(() => {
    const confirmableIds = new Set(reservations.filter(canConfirmProductWarehouseReservation).map(({ id }) => id));
    setSelected((current) => {
      const kept = [...current].filter((id) => confirmableIds.has(id));
      return kept.length === current.size ? current : new Set(kept);
    });
  }, [reservations]);
  if (company === undefined) return <p className="laboratory-empty-note">Клиент не найден.</p>;
  const summary = summarizeClient(company, reservations);
  const sorted = [...reservations].sort(compareReservations);
  const confirmable = isWarehouse ? sorted.filter(canConfirmProductWarehouseReservation) : [];
  // A reservation decided meanwhile (another storekeeper, a reload) drops out of the selection.
  const chosen = confirmable.filter(({ id }) => selected.has(id));
  const hasOwnPending = isWarehouse && reservations.some(({ status, isOwn }) => status === "pending" && isOwn);
  const shippable = isWarehouse ? sorted.filter(({ status }) => isHoldingProductWarehouseReservation(status)) : [];
  const shipLines = shippable.flatMap((reservation) => {
    const quantityPieces = shipQuantities[reservation.id]?.trim() ?? "";
    return quantityPieces === "" ? [] : [{ reservation, quantityPieces }];
  });
  const shipPieces = shipLines.reduce((sum, { quantityPieces }) => sum + (readWholePieces(quantityPieces) ?? 0), 0);

  function toggle(reservationId: string, checked: boolean) {
    onEditSelection();
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(reservationId);
      else next.delete(reservationId);
      return next;
    });
  }

  async function ship(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (company === undefined) return;
    const shipment: ProductWarehouseClientShipmentSubmission = {
      lines: shipLines.map(({ reservation, quantityPieces }) => ({ reservationId: reservation.id, quantityPieces })),
      documentNumber,
      documentDate,
    };
    const validation = validateProductWarehouseClientShipment(shipment);
    if (!validation.ok) {
      onInvalid(validation.errors.join(" "));
      return;
    }
    const tooMuch = shipLines.find(({ reservation, quantityPieces }) =>
      (readWholePieces(quantityPieces) ?? 0) > reservation.remainingPieces);
    if (tooMuch !== undefined) {
      const { productBrand, releaseDate, remainingPieces } = tooMuch.reservation;
      onInvalid(`${productBrand}, выпуск ${formatDate(releaseDate)}: отгрузить можно не больше остатка брони — ${formatPieces(remainingPieces)} шт.`);
      return;
    }
    if (await onShip(company, shipment)) {
      setShipQuantities({});
      setDocumentNumber("");
    }
  }

  return (
    <>
      <CardHeading eyebrow="Клиент" title={company.name} />
      <Facts
        rows={[
          ["Забронировано, шт.", formatPieces(summary.reservedPieces)],
          ["На подтверждении, шт.", formatPieces(summary.pendingPieces)],
          ["Броней в работе", String(summary.openCount)],
          ["Ближайший срок отгрузки", summary.nearestShipment === null ? "—" : formatDate(summary.nearestShipment)],
          ["Менеджер", summary.managers.join(", ") || "—"],
        ]}
      />
      <h3 className="product-warehouse-subheading">Забронированная продукция</h3>
      <ProductWarehouseReservationsTable
        columns="client"
        confirmation={confirmable.length === 0 ? undefined : { selected, disabled: isSaving, onToggle: toggle }}
        emptyText="Броней у клиента нет."
        reservations={sorted}
        shipment={shippable.length === 0 ? undefined : {
          quantities: shipQuantities,
          disabled: isSaving,
          onQuantity: (reservationId, quantity) => {
            onEditSelection();
            setShipQuantities((current) => ({ ...current, [reservationId]: quantity }));
          },
        }}
        onOpen={onOpenReservation}
      />
      {confirmable.length > 0 ? (
        <div className="product-warehouse-selection" role="group" aria-label="Подтверждение броней клиента">
          <p>
            {chosen.length === 0
              ? "Отметьте галочкой брони, которые подтверждаете."
              : `Отмечено броней: ${chosen.length}.`}
          </p>
          <div className="admin-db-actions">
            <button
              className="primary-button"
              disabled={isSaving || chosen.length === 0}
              type="button"
              onClick={() => { void onConfirm(company, chosen); }}
            >
              {isSaving ? <LoadingIndicator label="Сохраняем…" variant="button" /> : "Подтвердить выбранные"}
            </button>
          </div>
        </div>
      ) : null}
      {confirmable.length > 0 ? (
        <p className="product-warehouse-hint">Отклонить заявку можно в её карточке: нажмите на дату заявки.</p>
      ) : null}
      {hasOwnPending ? (
        <p className="product-warehouse-hint">Свои заявки подтверждает другой сотрудник склада.</p>
      ) : null}
      {shippable.length > 0 ? (
        <form className="product-warehouse-selection" aria-label="Отгрузка клиенту" noValidate onSubmit={ship}>
          <p>
            {shipLines.length === 0
              ? "Отгрузка: впишите фактически отгруженное количество в столбец «Отгрузить, шт.»."
              : `К отгрузке: ${formatCount(shipLines.length, ["бронь", "брони", "броней"])}, ${formatPieces(shipPieces)} шт. Забронированное уменьшится на это количество.`}
          </p>
          {shipLines.length === 0 ? null : (
            <fieldset className="product-warehouse-shipment-fields" disabled={isSaving}>
              <label className="admin-db-editor-field">
                <span>Номер отгрузочного документа</span>
                <input
                  maxLength={productWarehouseLimits.documentNumberMaxLength}
                  value={documentNumber}
                  onChange={(event) => setDocumentNumber(event.currentTarget.value)}
                />
              </label>
              <label className="admin-db-editor-field">
                <span>Дата отгрузочного документа</span>
                <input
                  type="date"
                  min={productWarehouseLimits.minDate}
                  max={productWarehouseLimits.maxDate}
                  value={documentDate}
                  onChange={(event) => setDocumentDate(event.currentTarget.value)}
                />
              </label>
            </fieldset>
          )}
          <div className="admin-db-actions">
            <button className="primary-button" disabled={isSaving || shipLines.length === 0} type="submit">
              {isSaving ? <LoadingIndicator label="Сохраняем…" variant="button" /> : "Внести отгрузку"}
            </button>
          </div>
        </form>
      ) : null}
    </>
  );
}

/** Склад решает только по чужим заявкам на подтверждении (п. 6.8 Положения). */
function canConfirmProductWarehouseReservation(reservation: ProductWarehouseReservation) {
  return reservation.status === "pending" && !reservation.isOwn;
}

type ReservationAction = "decision" | "ship" | "cancel" | "cancellationDecision" | undefined;

function ReservationCard({
  data,
  reservationId,
  isSaving,
  onCancel,
  onDecideCancellation,
  onDecide,
  onInvalid,
  onOpenClient,
  onOpenItem,
  onResubmit,
  onShip,
}: {
  data: ProductWarehouseResponse;
  reservationId: string;
  isSaving: boolean;
  onCancel: (reservation: ProductWarehouseReservation, comment: string) => Promise<boolean>;
  onDecideCancellation: (reservation: ProductWarehouseReservation, decision: "confirm" | "reject", comment: string) => Promise<boolean>;
  onDecide: (reservation: ProductWarehouseReservation, decision: "confirm" | "reject", comment: string) => Promise<boolean>;
  onInvalid: (message: string) => void;
  onOpenClient: (companyId: string) => void;
  onOpenItem: (itemId: string) => void;
  onResubmit: (reservationId: string) => void;
  onShip: (reservation: ProductWarehouseReservation, shipment: ProductWarehouseShipmentSubmission) => Promise<boolean>;
}) {
  const [action, setAction] = useState<ReservationAction>();
  const [comment, setComment] = useState("");
  const [shipment, setShipment] = useState<ProductWarehouseShipmentSubmission>({
    quantityPieces: "",
    documentNumber: "",
    documentDate: todayDate(),
    comment: "",
  });
  const reservation = data.reservations.find((entry) => entry.id === reservationId);
  // A changed status after a reload closes the open action form: it no longer fits the reservation.
  useEffect(() => {
    setAction(undefined);
  }, [reservation?.status, reservation?.cancelRequestedAt]);
  if (reservation === undefined) return <p className="laboratory-empty-note">Бронь не найдена.</p>;

  const isWarehouse = data.roles.includes("warehouse");
  const isHolding = isHoldingProductWarehouseReservation(reservation.status);
  // The warehouse decides on requests of others only (п. 6.8 Положения).
  const canDecide = isWarehouse && reservation.status === "pending" && !reservation.isOwn;
  const canShip = isWarehouse && isHolding;
  const canDecideCancellation = isWarehouse && isHolding && reservation.cancelRequestedAt !== null && !reservation.isOwn;
  const isAuthor = reservation.isOwn && canReserveProductWarehouse(data.roles);
  const canWithdraw = isAuthor && (reservation.status === "pending" || reservation.status === "rejected");
  const canRequestCancel = isAuthor && isHolding && reservation.cancelRequestedAt === null;
  const shipments = data.movements.filter((movement) => movement.reservationId === reservation.id);

  function choose(next: ReservationAction) {
    setComment("");
    if (next === "ship") {
      setShipment((current) => ({ ...current, quantityPieces: String(reservation?.remainingPieces ?? "") }));
    }
    setAction(next);
  }

  async function decide(decision: "confirm" | "reject") {
    if (reservation === undefined) return;
    const validation = validateProductWarehouseDecision({ decision, comment });
    if (!validation.ok) {
      onInvalid(validation.errors.join(" "));
      return;
    }
    const done = action === "cancellationDecision"
      ? await onDecideCancellation(reservation, decision, comment)
      : await onDecide(reservation, decision, comment);
    if (done) setAction(undefined);
  }

  async function ship(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (reservation === undefined) return;
    const validation = validateProductWarehouseShipment(shipment);
    if (!validation.ok) {
      onInvalid(validation.errors.join(" "));
      return;
    }
    if (validation.value.quantityPieces > reservation.remainingPieces) {
      onInvalid(`Отгрузить можно не больше остатка брони: ${formatPieces(reservation.remainingPieces)} шт.`);
      return;
    }
    if (await onShip(reservation, shipment)) setAction(undefined);
  }

  async function confirmAction() {
    if (reservation === undefined) return;
    if (await onCancel(reservation, comment)) setAction(undefined);
  }

  return (
    <>
      <CardHeading
        eyebrow="Бронь"
        title={reservation.companyName}
        subtitle={`${reservation.productBrand}${reservation.normativeDocument === "" ? "" : `, ${reservation.normativeDocument}`}, выпуск ${formatDate(reservation.releaseDate)}`}
      />
      <Facts
        rows={[
          ["Статус", <ReservationStatus key="status" reservation={reservation} />],
          ["Количество, шт.", formatPieces(reservation.quantityPieces)],
          ["Отгружено, шт.", formatPieces(reservation.shippedPieces)],
          ["Остаток брони, шт.", isHolding ? formatPieces(reservation.remainingPieces) : "—"],
          ["Номер заявки / договора", reservation.requestNumber || "—"],
          ["Желаемый срок отгрузки", reservation.desiredShipmentDate === null ? "—" : formatDate(reservation.desiredShipmentDate)],
          ["Менеджер", `${reservation.requestedByDisplayName}, ${formatDateTime(reservation.requestedAt)}`],
          ...(reservation.isResubmitted
            ? [["Отправлена повторно", formatDateTime(reservation.submittedAt)] as const]
            : []),
          ["Комментарий менеджера", reservation.comment || "—"],
          ["Решение склада", describeDecision(reservation)],
          ...(reservation.decisionComment === ""
            ? []
            : [["Комментарий склада", reservation.decisionComment] as const]),
          ...(reservation.cancelRequestedAt === null
            ? []
            : [["Запрошена отмена", `${reservation.cancelRequestedByDisplayName ?? "—"}, ${formatDateTime(reservation.cancelRequestedAt)}`] as const]),
          ...(reservation.cancelRequestComment === ""
            ? []
            : [["Комментарий к отмене", reservation.cancelRequestComment] as const]),
          ...(reservation.closedAt === null
            ? []
            : [[
                reservation.status === "closed" ? "Закрыта" : "Отменена",
                `${reservation.closedByDisplayName ?? "—"}, ${formatDateTime(reservation.closedAt)}`,
              ] as const]),
        ]}
      />
      <div className="admin-db-actions product-warehouse-actions">
        <button className="secondary-button" type="button" onClick={() => onOpenClient(reservation.companyId)}>
          Открыть клиента
        </button>
        <button className="secondary-button" type="button" onClick={() => onOpenItem(reservation.itemId)}>
          Открыть позицию
        </button>
      </div>

      {action === undefined ? (
        canDecide || canShip || canDecideCancellation || canWithdraw || canRequestCancel ? (
          <div className="admin-db-actions product-warehouse-actions">
            {canDecide ? (
              <button className="primary-button" disabled={isSaving} type="button" onClick={() => choose("decision")}>
                Подтвердить или отклонить
              </button>
            ) : null}
            {canShip ? (
              <button className="primary-button" disabled={isSaving} type="button" onClick={() => choose("ship")}>
                Внести отгрузку
              </button>
            ) : null}
            {canDecideCancellation ? (
              <button className="secondary-button secondary-button-danger" disabled={isSaving} type="button" onClick={() => choose("cancellationDecision")}>
                Решение по отмене
              </button>
            ) : null}
            {isAuthor && reservation.status === "rejected" ? (
              <button className="primary-button" disabled={isSaving} type="button" onClick={() => onResubmit(reservation.id)}>
                Исправить и отправить повторно
              </button>
            ) : null}
            {canWithdraw ? (
              <button className="secondary-button" disabled={isSaving} type="button" onClick={() => choose("cancel")}>
                Отозвать заявку
              </button>
            ) : null}
            {canRequestCancel ? (
              <button className="secondary-button" disabled={isSaving} type="button" onClick={() => choose("cancel")}>
                Запросить отмену брони
              </button>
            ) : null}
          </div>
        ) : null
      ) : null}

      {action === "decision" || action === "cancellationDecision" ? (
        <div
          className="product-warehouse-decision"
          role="group"
          aria-label={action === "decision" ? "Решение по заявке" : "Решение по отмене брони"}
        >
          {action === "cancellationDecision" ? (
            <p className="product-warehouse-hint">
              {`Менеджер просит отменить бронь. При подтверждении неотгруженные ${formatPieces(reservation.remainingPieces)} шт. вернутся в доступный остаток; при отказе бронь продолжит действовать.`}
            </p>
          ) : null}
          <label className="admin-db-editor-field">
            <span>Комментарий склада</span>
            <small>{action === "decision"
              ? "При отклонении обязателен: менеджер получит его в уведомлении."
              : "При отказе в отмене обязателен: менеджер получит его в уведомлении."}</small>
            <textarea
              disabled={isSaving}
              maxLength={productWarehouseLimits.commentMaxLength}
              value={comment}
              onChange={(event) => setComment(event.currentTarget.value)}
            />
          </label>
          <div className="admin-db-actions">
            <button className="secondary-button" disabled={isSaving} type="button" onClick={() => setAction(undefined)}>
              Отмена
            </button>
            <button className="secondary-button secondary-button-danger" disabled={isSaving} type="button" onClick={() => { void decide("reject"); }}>
              {action === "decision" ? "Отклонить" : "Отказать в отмене"}
            </button>
            <button className="primary-button" disabled={isSaving} type="button" onClick={() => { void decide("confirm"); }}>
              {isSaving
                ? <LoadingIndicator label="Сохраняем…" variant="button" />
                : action === "decision" ? "Подтвердить" : "Подтвердить отмену"}
            </button>
          </div>
        </div>
      ) : null}

      {action === "ship" ? (
        <form className="product-warehouse-decision" aria-label="Отгрузка по брони" noValidate onSubmit={ship}>
          <fieldset className="product-warehouse-form" disabled={isSaving}>
            <div className="admin-db-editor-grid product-warehouse-form-grid">
              <label className="admin-db-editor-field">
                <span>Отгружено, шт.</span>
                <input
                  inputMode="numeric"
                  value={shipment.quantityPieces}
                  onChange={(event) => {
                    const quantityPieces = event.currentTarget.value;
                    setShipment((current) => ({ ...current, quantityPieces }));
                  }}
                />
                <small>{`Не больше остатка брони: ${formatPieces(reservation.remainingPieces)} шт.`}</small>
              </label>
              <label className="admin-db-editor-field">
                <span>Номер отгрузочного документа</span>
                <input
                  maxLength={productWarehouseLimits.documentNumberMaxLength}
                  value={shipment.documentNumber}
                  onChange={(event) => {
                    const documentNumber = event.currentTarget.value;
                    setShipment((current) => ({ ...current, documentNumber }));
                  }}
                />
              </label>
              <label className="admin-db-editor-field">
                <span>Дата отгрузочного документа</span>
                <input
                  type="date"
                  min={productWarehouseLimits.minDate}
                  max={productWarehouseLimits.maxDate}
                  value={shipment.documentDate}
                  onChange={(event) => {
                    const documentDate = event.currentTarget.value;
                    setShipment((current) => ({ ...current, documentDate }));
                  }}
                />
              </label>
              <label className="admin-db-editor-field product-warehouse-wide-field">
                <span>Комментарий</span>
                <textarea
                  maxLength={productWarehouseLimits.commentMaxLength}
                  value={shipment.comment}
                  onChange={(event) => {
                    const shipmentComment = event.currentTarget.value;
                    setShipment((current) => ({ ...current, comment: shipmentComment }));
                  }}
                />
              </label>
            </div>
            <p className="product-warehouse-hint">
              Остаток позиции и забронированное уменьшатся на отгруженное; неотгруженная часть брони сохранится за клиентом.
            </p>
            <div className="admin-db-actions">
              <button className="secondary-button" type="button" onClick={() => setAction(undefined)}>Отмена</button>
              <button className="primary-button" type="submit">
                {isSaving ? <LoadingIndicator label="Сохраняем…" variant="button" /> : "Внести отгрузку"}
              </button>
            </div>
          </fieldset>
        </form>
      ) : null}

      {action === "cancel" ? (
        <div
          className="product-warehouse-confirm"
          role="group"
          aria-label={canWithdraw ? "Отзыв заявки" : "Запрос отмены брони"}
        >
          <p>
            {canWithdraw
              ? "Заявка будет отозвана, склад её больше не увидит."
              : "Отмену подтверждённой брони подтверждает склад; до этого бронь действует."}
          </p>
          <label className="admin-db-editor-field">
            <span>Комментарий</span>
            <textarea
              disabled={isSaving}
              maxLength={productWarehouseLimits.commentMaxLength}
              value={comment}
              onChange={(event) => setComment(event.currentTarget.value)}
            />
          </label>
          <div className="admin-db-actions">
            <button className="secondary-button" disabled={isSaving} type="button" onClick={() => setAction(undefined)}>
              Отмена
            </button>
            <button
              className="secondary-button secondary-button-danger"
              disabled={isSaving}
              type="button"
              onClick={() => { void confirmAction(); }}
            >
              {isSaving
                ? <LoadingIndicator label="Сохраняем…" variant="button" />
                : canWithdraw ? "Отозвать заявку" : "Запросить отмену"}
            </button>
          </div>
        </div>
      ) : null}

      <h3 className="product-warehouse-subheading">Отгрузки по брони</h3>
      <ProductWarehouseMovementsTable emptyText="Отгрузок по брони не было." movements={shipments} showItem={false} />
    </>
  );
}

function ReservationStatus({ reservation }: { reservation: ProductWarehouseReservation }) {
  return (
    <span className="product-warehouse-status-group">
      <span className={`product-warehouse-status product-warehouse-status-${reservation.status}`}>
        {productWarehouseReservationStatusLabels[reservation.status]}
      </span>
      {reservation.isUrgent && isOpenProductWarehouseReservation(reservation.status) ? (
        <span className="product-warehouse-status product-warehouse-status-urgent">Срочно</span>
      ) : null}
      {reservation.cancelRequestedAt !== null && isHoldingProductWarehouseReservation(reservation.status) ? (
        <span className="product-warehouse-status product-warehouse-status-rejected">Запрошена отмена</span>
      ) : null}
    </span>
  );
}

/** A click anywhere on a row opens it; its own buttons and fields keep their action. */
function openFromRow(event: MouseEvent<HTMLTableRowElement>, open: () => void) {
  const target = event.target as HTMLElement;
  if (target.closest("button, a, input, select, textarea, label") !== null) return;
  open();
}

function summarizeClient(company: ProductWarehouseCompany, reservations: readonly ProductWarehouseReservation[]): ClientSummary {
  const open = reservations.filter(({ status }) => isOpenProductWarehouseReservation(status));
  const pending = reservations.filter(({ status }) => status === "pending");
  const dates = open
    .filter(({ status }) => status === "pending" || isHoldingProductWarehouseReservation(status))
    .flatMap(({ desiredShipmentDate }) => desiredShipmentDate === null ? [] : [desiredShipmentDate])
    .sort();
  return {
    company,
    pendingCount: pending.length,
    pendingPieces: pending.reduce((sum, reservation) => sum + reservation.quantityPieces, 0),
    reservedPieces: reservations
      .filter(({ status }) => isHoldingProductWarehouseReservation(status))
      .reduce((sum, reservation) => sum + reservation.remainingPieces, 0),
    openCount: open.length,
    needsWarehouse: reservations.some((reservation) => reservation.status === "pending" ||
      (isHoldingProductWarehouseReservation(reservation.status) && reservation.cancelRequestedAt !== null)),
    nearestShipment: dates[0] ?? null,
    managers: [...new Set((open.length > 0 ? open : reservations).map(({ requestedByDisplayName }) => requestedByDisplayName))],
    lastRequestedAt: reservations.reduce((latest, { requestedAt }) => requestedAt > latest ? requestedAt : latest, ""),
  };
}

/** Клиенты раздела «Бронирование» (п. 7.1, 7.5): сначала те, кто ждёт решения склада. */
function summarizeClients(
  companies: readonly ProductWarehouseCompany[],
  reservations: readonly ProductWarehouseReservation[],
  filter: BookingFilter,
  query: string,
) {
  const text = normalizeQuery(query);
  return companies
    .map((company) => summarizeClient(company, reservations.filter(({ companyId }) => companyId === company.id)))
    .filter((client) =>
      client.lastRequestedAt !== "" &&
      (filter === "all" || (filter === "open" ? client.openCount > 0 : client.needsWarehouse)) &&
      (text === "" || normalizeQuery(client.company.name).includes(text)))
    .sort((left, right) =>
      Number(right.needsWarehouse) - Number(left.needsWarehouse) ||
      left.company.name.localeCompare(right.company.name, "ru"));
}

/** Сначала то, что ждёт действия, затем действующие брони, закрытые — в конце; внутри — свежие первыми. */
function compareReservations(left: ProductWarehouseReservation, right: ProductWarehouseReservation) {
  const rank = (reservation: ProductWarehouseReservation) => {
    if (reservation.status === "pending") return 0;
    if (isHoldingProductWarehouseReservation(reservation.status)) return reservation.cancelRequestedAt === null ? 2 : 1;
    if (reservation.status === "rejected") return 3;
    return 4;
  };
  return rank(left) - rank(right) || right.requestedAt.localeCompare(left.requestedAt);
}

function describeDecision(reservation: ProductWarehouseReservation) {
  if (reservation.decidedAt === null) return reservation.status === "pending" ? "Ждёт склада" : "—";
  const verb = reservation.status === "rejected" ? "Отклонил" : "Подтвердил";
  return `${verb}: ${reservation.decidedByDisplayName ?? "—"}, ${formatDateTime(reservation.decidedAt)}`;
}

function describeDocument(movement: ProductWarehouseMovement) {
  if (movement.documentNumber === "") return "—";
  return movement.documentDate === null
    ? `№ ${movement.documentNumber}`
    : `№ ${movement.documentNumber} от ${formatDate(movement.documentDate)}`;
}

function describeItem(item: ProductWarehouseItem) {
  return `${item.productBrand}, выпуск ${formatDate(item.releaseDate)}`;
}

function describeReservation(reservation: ProductWarehouseReservation) {
  return `${reservation.companyName} — ${reservation.productBrand}, ${formatPieces(reservation.quantityPieces)} шт.`;
}

function emptyItemDraft(): ItemDraft {
  return {
    productBrand: "",
    normativeDocument: "",
    stockPieces: "",
    releaseDate: todayDate(),
    chamotte: "",
    mechanicalDamage: "Нет",
    hasMeltdowns: "no",
    mechanicalStrength: "",
    piecesPerPallet: "",
    palletWeight: "",
    storageLocation: "",
  };
}

function toItemDraft(item: ProductWarehouseItem): ItemDraft {
  return {
    productBrand: item.productBrand,
    normativeDocument: item.normativeDocument,
    stockPieces: "",
    releaseDate: item.releaseDate,
    chamotte: item.chamotte ?? "",
    mechanicalDamage: item.mechanicalDamage,
    hasMeltdowns: item.hasMeltdowns ? "yes" : "no",
    mechanicalStrength: item.mechanicalStrength?.replace(".", ",") ?? "",
    piecesPerPallet: item.piecesPerPallet === null ? "" : String(item.piecesPerPallet),
    palletWeight: item.palletWeight?.replace(".", ",") ?? "",
    storageLocation: item.storageLocation,
  };
}

function toItemSubmission(
  draft: ItemDraft,
  withQuantity: boolean,
  chamotteEnabled: boolean,
): ProductWarehouseItemSubmission {
  return {
    productBrand: draft.productBrand,
    normativeDocument: draft.normativeDocument,
    ...(withQuantity ? { stockPieces: draft.stockPieces } : {}),
    releaseDate: draft.releaseDate,
    ...(chamotteEnabled ? { chamotte: draft.chamotte } : {}),
    mechanicalDamage: draft.mechanicalDamage,
    hasMeltdowns: draft.hasMeltdowns === "yes",
    mechanicalStrength: draft.mechanicalStrength,
    piecesPerPallet: draft.piecesPerPallet,
    palletWeight: draft.palletWeight,
    storageLocation: draft.storageLocation,
  };
}

function readData(result: Extract<ProductWarehouseResult, { status: "ready" }>): ProductWarehouseResponse {
  return {
    chamotteEnabled: result.chamotteEnabled,
    roles: result.roles,
    dealsVisibility: result.dealsVisibility,
    items: result.items,
    reservations: result.reservations,
    companies: result.companies,
    movements: result.movements,
    brandOptions: result.brandOptions,
  };
}

function readWholePieces(value: string) {
  const text = value.trim().replace(/\s+/gu, "");
  return /^\d{1,9}$/u.test(text) && Number(text) > 0 ? Number(text) : undefined;
}

function normalizeQuery(value: string) {
  return value.trim().replace(/\s+/gu, " ").toLocaleLowerCase("ru-RU").replaceAll("ё", "е");
}

function brandKey(value: string) {
  return value.trim().replace(/\s+/gu, " ").toLocaleLowerCase("ru-RU");
}

function todayDate() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function formatPieces(value: number) {
  return value.toLocaleString("ru-RU");
}

function formatSignedPieces(value: number) {
  return value > 0 ? `+${formatPieces(value)}` : `−${formatPieces(-value)}`;
}

function formatDecimal(value: string | null) {
  return value === null ? "—" : value.replace(".", ",");
}

function formatDate(value: string) {
  const [year, month, day] = value.split("-");
  return year === undefined || month === undefined || day === undefined ? value : `${day}.${month}.${year}`;
}

function formatDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatCount(count: number, forms: readonly [string, string, string]) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  const form = mod10 === 1 && mod100 !== 11
    ? forms[0]
    : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
      ? forms[1]
      : forms[2];
  return `${count} ${form}`;
}
