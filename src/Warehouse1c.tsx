import { ManagedTable } from "./ManagedTable";
import { TableHeader, TableCell } from "./TableCell";
import { useEffect, useRef, useState } from "react";
import {
  isParsedWarehouse1cUpload,
  warehouse1cReportsFolderSource,
  warehouse1cReportViews,
  type Warehouse1cAccount,
  type Warehouse1cReportsFolderStatus,
  type Warehouse1cReportView,
  type Warehouse1cStockReport,
  type Warehouse1cUpload,
  type Warehouse1cUploadSheet,
} from "./contracts";
import { LoadingIndicator } from "./LoadingIndicator";
import {
  requestWarehouse1cStockBalances,
  requestWarehouse1cUploadFile,
  requestWarehouse1cUploadParse,
  requestWarehouse1cUploadSheets,
  requestWarehouse1cUploads,
} from "./services/warehouse1c";
import { readShortUserMessage } from "./services/userFacingMessages";

type StockState =
  | { status: "loading" }
  | {
      status: "ready";
      accounts: Warehouse1cAccount[];
      accountCode: string;
      availableDates: string[];
      isReadOnlySource: boolean;
      report?: Warehouse1cStockReport;
    }
  | { status: "error"; message: string };

type UploadsState =
  | { status: "loading" }
  | {
      status: "ready";
      uploads: Warehouse1cUpload[];
      isReadOnlySource: boolean;
      reportsFolder?: Warehouse1cReportsFolderStatus;
    }
  | { status: "error"; message: string };

type SheetState =
  | { status: "loading" }
  | { status: "ready"; sheets: Warehouse1cUploadSheet[] }
  | { status: "error"; message: string };

/**
 * Интеграция с 1С, первый этап: просмотр остатков по складу в разрезе
 * номенклатуры. Раздел ничего не заполняет — данные приходят выгрузкой из 1С,
 * поэтому дата и счёт выбираются только из того, что уже загружено, а не
 * задаются произвольно. Второй вид — журнал выгрузок, прочитанных из папки
 * отчётов 1С.
 */
export function Warehouse1cWorkspace() {
  const [view, setView] = useState<Warehouse1cReportView>(
    warehouse1cReportViews[0].id,
  );

  return (
    <main className="workspace laboratory-workspace warehouse-1c">
      <header className="laboratory-heading">
        <div>
          <span className="eyebrow">Интеграция с 1С</span>
          <h1>Склад</h1>
        </div>
      </header>

      <div
        className="laboratory-section-tabs warehouse-1c-tabs"
        role="tablist"
        aria-label="Отчёты склада 1С"
      >
        {warehouse1cReportViews.map((item) => (
          <button
            aria-selected={view === item.id}
            className={view === item.id ? "is-active" : ""}
            key={item.id}
            role="tab"
            type="button"
            onClick={() => setView(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {view === "uploads"
        ? <Warehouse1cUploadsView />
        : <Warehouse1cStockBalancesView />}
    </main>
  );
}

function Warehouse1cStockBalancesView() {
  const [nomenclatureQuery, setNomenclatureQuery] = useState("");
  const [hideZeroBalances, setHideZeroBalances] = useState(false);
  const [accountCode, setAccountCode] = useState<string>();
  const [reportDate, setReportDate] = useState<string>();
  const [state, setState] = useState<StockState>({ status: "loading" });
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  /**
   * Обновление по кнопке не убирает таблицу с экрана: пока сервер отвечает,
   * уже показанные остатки остаются на месте, а загрузку показывает сама
   * кнопка. Первая загрузка и смена фильтров ведут себя по-прежнему.
   */
  const preserveReportOnNextLoadRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    const shouldPreserveReport = preserveReportOnNextLoadRef.current;

    preserveReportOnNextLoadRef.current = false;
    setIsLoading(true);
    setState((current) =>
      shouldPreserveReport && current.status === "ready"
        ? current
        : { status: "loading" },
    );
    requestWarehouse1cStockBalances(
      {
        ...(accountCode === undefined ? {} : { accountCode }),
        ...(reportDate === undefined ? {} : { reportDate }),
      },
      { signal: controller.signal },
    ).then((result) => {
      if (controller.signal.aborted) return;

      setIsLoading(false);
      setState(result.status === "ready"
        ? {
            status: "ready",
            accounts: result.accounts,
            accountCode: result.accountCode,
            availableDates: result.availableDates,
            isReadOnlySource: result.isReadOnlySource === true,
            ...(result.report === undefined ? {} : { report: result.report }),
          }
        : {
            status: "error",
            message: readShortUserMessage(
              result.message,
              "Не удалось загрузить остатки 1С.",
            ),
          });
    });

    return () => controller.abort();
  }, [accountCode, reportDate, refreshVersion]);

  const report = state.status === "ready" ? state.report : undefined;
  const normalizedQuery = nomenclatureQuery.trim().toLocaleLowerCase("ru-RU");
  const visibleBalances = report?.balances.filter((balance) =>
    balance.nomenclature.toLocaleLowerCase("ru-RU").includes(normalizedQuery) &&
    (!hideZeroBalances || ![
      balance.openingBalance,
      balance.openingQuantity,
      balance.closingBalance,
      balance.closingQuantity,
    ].every((value) => /^-?0+(?:\.0+)?$/u.test(value))),
  ) ?? [];

  const accounts = state.status === "ready" ? state.accounts : [];
  const availableDates = state.status === "ready" ? state.availableDates : [];
  const selectedAccount = state.status === "ready"
    ? state.accountCode
    : accountCode ?? "";
  const selectedDate = state.status === "ready"
    ? state.report?.reportDate ?? ""
    : reportDate ?? "";

  return (
    <>
      <section className="laboratory-review-filters" aria-label="Фильтры остатков">
        <div className="laboratory-filters">
          <label>
            <span>Дата</span>
            <select
              disabled={availableDates.length === 0}
              value={selectedDate}
              onChange={(event) => setReportDate(event.currentTarget.value)}
            >
              {availableDates.length === 0
                ? <option value="">Нет загруженных отчётов</option>
                : availableDates.map((date) => (
                    <option key={date} value={date}>{formatDate(date)}</option>
                  ))}
            </select>
          </label>
          <label>
            <span>Счёт</span>
            <select
              disabled={accounts.length === 0}
              value={selectedAccount}
              onChange={(event) => {
                setAccountCode(event.currentTarget.value);
                setReportDate(undefined);
              }}
            >
              {accounts.length === 0
                ? <option value="">Нет счетов</option>
                : accounts.map((account) => (
                    <option key={account.code} value={account.code}>
                      {account.label}
                    </option>
                  ))}
            </select>
          </label>
          <label>
            <span>Номенклатура</span>
            <input
              type="search"
              placeholder="Поиск по наименованию"
              value={nomenclatureQuery}
              onChange={(event) => setNomenclatureQuery(event.currentTarget.value)}
            />
          </label>
          <label className="warehouse-1c-zero-filter">
            <input
              type="checkbox"
              checked={hideZeroBalances}
              onChange={(event) => setHideZeroBalances(event.currentTarget.checked)}
            />
            <span>Скрыть нулевые остатки</span>
          </label>
          <button
            className="secondary-button warehouse-1c-refresh"
            type="button"
            disabled={isLoading}
            onClick={() => {
              preserveReportOnNextLoadRef.current = true;
              setIsLoading(true);
              setRefreshVersion((version) => version + 1);
            }}
          >
            {isLoading && state.status === "ready" ? (
              <LoadingIndicator label="Обновляем…" variant="button" />
            ) : "Обновить отчёты"}
          </button>
        </div>
      </section>

      <section className="laboratory-history" aria-label="Остатки по складу">
        <div className="laboratory-history-heading">
          <div>
            <span className="eyebrow">Отчёт 1С</span>
            <h2>Остатки по складу</h2>
          </div>
          {state.status === "ready" && state.report !== undefined ? (
            <p className="warehouse-1c-source">
              {`Выгрузка «${state.report.fileName}» от ${
                formatDateTime(state.report.importedAt)
              } · строк: ${visibleBalances.length}${normalizedQuery || hideZeroBalances ? ` из ${state.report.balances.length}` : ""}`}
            </p>
          ) : null}
          {state.status === "ready" && state.isReadOnlySource ? (
            <p className="warehouse-1c-source">
              Данные основной базы: этот сайт показывает остатки и сам отчёты
              1С не читает.
            </p>
          ) : null}
        </div>

        {state.status === "loading" ? (
          <LoadingIndicator label="Загружаем остатки…" variant="inline" />
        ) : null}
        {state.status === "error" ? (
          <p className="laboratory-empty-note">{state.message}</p>
        ) : null}
        {state.status === "ready" ? (
          <Warehouse1cStockTable
            report={state.report}
            balances={visibleBalances}
            hideZeroBalances={hideZeroBalances}
          />
        ) : null}
      </section>
    </>
  );
}

/**
 * Журнал выгрузок: строка на каждый файл, который сайт прочитал из папки
 * отчётов 1С, включая отклонённые. Без него отказ не оставлял следа, и «данные
 * не обновились» было неотличимо от «1С ничего не положила в папку».
 */
function Warehouse1cUploadsView() {
  const [state, setState] = useState<UploadsState>({ status: "loading" });
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [downloadError, setDownloadError] = useState("");
  const [downloadingId, setDownloadingId] = useState("");
  const [parsingId, setParsingId] = useState("");
  const [parseResult, setParseResult] = useState("");
  const [openedUpload, setOpenedUpload] = useState<Warehouse1cUpload>();
  const preserveListOnNextLoadRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    const shouldPreserveList = preserveListOnNextLoadRef.current;

    preserveListOnNextLoadRef.current = false;
    setIsLoading(true);
    setState((current) =>
      shouldPreserveList && current.status === "ready"
        ? current
        : { status: "loading" },
    );
    requestWarehouse1cUploads({ signal: controller.signal }).then((result) => {
      if (controller.signal.aborted) return;

      setIsLoading(false);
      setState(result.status === "ready"
        ? {
            status: "ready",
            uploads: result.uploads,
            isReadOnlySource: result.isReadOnlySource === true,
            ...(result.reportsFolder === undefined
              ? {}
              : { reportsFolder: result.reportsFolder }),
          }
        : {
            status: "error",
            message: readShortUserMessage(
              result.message,
              "Не удалось загрузить журнал выгрузок 1С.",
            ),
          });
    });

    return () => controller.abort();
  }, [refreshVersion]);

  /**
   * Разбор идёт в момент чтения файла, поэтому у выгрузки со старой структурой
   * остатков нет и после того, как разбор её осваивает. Оригинал лежит в
   * журнале — просить 1С выгрузить его заново незачем.
   */
  async function parseUpload(upload: Warehouse1cUpload) {
    setParseResult("");
    setParsingId(upload.id);

    const result = await requestWarehouse1cUploadParse(upload.id);

    setParsingId("");

    if (result.status === "error") {
      setParseResult(
        readShortUserMessage(result.message, "Не удалось разобрать выгрузку."),
      );
      return;
    }

    setParseResult(
      `Разобрано: остатки за ${formatDate(result.reportDate)}, строк: ${
        result.rows
      }. Они уже видны во вкладке «Остатки».`,
    );
    preserveListOnNextLoadRef.current = true;
    setRefreshVersion((version) => version + 1);
  }

  async function downloadUpload(upload: Warehouse1cUpload) {
    setDownloadError("");
    setDownloadingId(upload.id);

    const result = await requestWarehouse1cUploadFile(upload.id);

    setDownloadingId("");

    if (result.status === "error") {
      setDownloadError(
        readShortUserMessage(
          result.message,
          "Не удалось скачать файл выгрузки.",
        ),
      );
      return;
    }

    const objectUrl = URL.createObjectURL(result.blob);
    const link = document.createElement("a");

    link.href = objectUrl;
    link.download = result.filename;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
  }

  return (
    <section className="laboratory-history" aria-label="Журнал загрузок 1С">
      <div className="laboratory-history-heading">
        <div>
          <span className="eyebrow">Приём выгрузок</span>
          <h2>Журнал загрузок</h2>
        </div>
        <p className="warehouse-1c-source">
          Каждый файл, который сайт прочитал из папки отчётов 1С, включая
          отклонённые. Файл сохраняется вместе с записью, поэтому выгрузку
          можно скачать.
        </p>
        {state.status === "ready" && !state.isReadOnlySource &&
          state.reportsFolder !== undefined ? (
          <p className="warehouse-1c-source">
            {describeReportsFolder(state.reportsFolder)}
          </p>
        ) : null}
        {state.status === "ready" && state.isReadOnlySource ? (
          <p className="warehouse-1c-source">
            Данные основной базы: этот сайт показывает журнал и сам отчёты 1С
            не читает.
          </p>
        ) : null}
        <button
          className="secondary-button warehouse-1c-refresh"
          type="button"
          disabled={isLoading}
          onClick={() => {
            preserveListOnNextLoadRef.current = true;
            setIsLoading(true);
            setRefreshVersion((version) => version + 1);
          }}
        >
          {isLoading && state.status === "ready" ? (
            <LoadingIndicator label="Обновляем…" variant="button" />
          ) : "Обновить журнал"}
        </button>
      </div>

      {downloadError === "" ? null : (
        <p className="laboratory-empty-note">{downloadError}</p>
      )}
      {parseResult === "" ? null : (
        <p className="laboratory-empty-note">{parseResult}</p>
      )}
      {state.status === "loading" ? (
        <LoadingIndicator label="Загружаем журнал…" variant="inline" />
      ) : null}
      {state.status === "error" ? (
        <p className="laboratory-empty-note">{state.message}</p>
      ) : null}
      {state.status === "ready" ? (
        <Warehouse1cUploadsTable
          downloadingId={downloadingId}
          openedUploadId={openedUpload?.id ?? ""}
          parsingId={parsingId}
          uploads={state.uploads}
          onDownload={(upload) => void downloadUpload(upload)}
          onParse={(upload) => void parseUpload(upload)}
          onOpen={(upload) =>
            setOpenedUpload((current) =>
              current?.id === upload.id ? undefined : upload)}
        />
      ) : null}

      {openedUpload === undefined ? null : (
        <Warehouse1cUploadSheetView
          upload={openedUpload}
          onClose={() => setOpenedUpload(undefined)}
        />
      )}
    </section>
  );
}

/**
 * Файл показывается как он составлен — строками и колонками исходного листа.
 * 1С меняет структуру отчёта, и увидеть выгрузку нужно раньше, чем разбор
 * научится её читать, поэтому здесь нет ни номенклатуры, ни остатков.
 */
function Warehouse1cUploadSheetView({
  upload,
  onClose,
}: {
  upload: Warehouse1cUpload;
  onClose: () => void;
}) {
  const [state, setState] = useState<SheetState>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();

    setState({ status: "loading" });
    requestWarehouse1cUploadSheets(upload.id, { signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return;

        setState(result.status === "ready"
          ? { status: "ready", sheets: result.sheets }
          : {
              status: "error",
              message: readShortUserMessage(
                result.message,
                "Не удалось открыть файл выгрузки.",
              ),
            });
      });

    return () => controller.abort();
  }, [upload.id]);

  return (
    <section className="warehouse-1c-sheet" aria-label="Файл выгрузки">
      <div className="laboratory-history-heading">
        <div>
          <span className="eyebrow">Файл выгрузки</span>
          <h3>{upload.fileName}</h3>
        </div>
        <p className="warehouse-1c-source">
          Лист показан так, как он составлен: строки и колонки исходного файла
          без разбора в номенклатуру и остатки.
        </p>
        <button
          className="secondary-button warehouse-1c-refresh"
          type="button"
          onClick={onClose}
        >
          Скрыть файл
        </button>
      </div>

      {state.status === "loading" ? (
        <LoadingIndicator label="Открываем файл…" variant="inline" />
      ) : null}
      {state.status === "error" ? (
        <p className="laboratory-empty-note">{state.message}</p>
      ) : null}
      {state.status === "ready"
        ? state.sheets.map((sheet) => (
            <Warehouse1cSheetTable key={sheet.name} sheet={sheet} />
          ))
        : null}
    </section>
  );
}

function Warehouse1cSheetTable({ sheet }: { sheet: Warehouse1cUploadSheet }) {
  const columnCount = sheet.rows.reduce(
    (widest, row) => Math.max(widest, row.length),
    0,
  );

  if (columnCount === 0) {
    return (
      <p className="laboratory-empty-note">{`Лист «${sheet.name}» пуст.`}</p>
    );
  }

  const spans = readSheetSpans(sheet);

  return (
    <div className="warehouse-1c-sheet-block">
      <p className="warehouse-1c-source">
        {`Лист «${sheet.name}» · строк: ${sheet.rows.length}${
          sheet.isTruncated ? " (показаны первые)" : ""
        } · колонок: ${columnCount}`}
      </p>
      <div className="table-scroll laboratory-table-scroll history-table-scroll">
        <ManagedTable tableId="warehouse.sheet" columns={["rowNumber", ...Array.from({ length: columnCount }, (_, index) => `column.${index}` as const)]} className="data-table warehouse-1c-sheet-table">
          <thead><tr>
            <TableHeader>№</TableHeader>
            {Array.from({ length: columnCount }, (_, index) => (
              <TableHeader key={index}>{readSheetColumnLabel(index)}</TableHeader>
            ))}
          </tr></thead>
          <tbody>
            {sheet.rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                <TableHeader scope="row">{rowIndex + 1}</TableHeader>
                {Array.from({ length: columnCount }, (_, columnIndex) => {
                  const span = spans.get(`${rowIndex}:${columnIndex}`);

                  // Ячейку, накрытую объединением, рисовать нельзя: она уехала
                  // бы вправо и сдвинула всю строку.
                  if (span === "covered") return null;

                  return (
                    <TableCell
                      key={columnIndex}
                      {...(span === undefined ? {} : {
                        colSpan: span.columnSpan,
                        rowSpan: span.rowSpan,
                      })}
                    >
                      {row[columnIndex] ?? ""}
                    </TableCell>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </ManagedTable>
      </div>
    </div>
  );
}

/**
 * Объединения листа в вид, удобный отрисовке: у верхней левой ячейки — охват,
 * у накрытых ею — пометка, что рисовать их не нужно.
 */
function readSheetSpans(sheet: Warehouse1cUploadSheet) {
  const spans = new Map<
    string,
    "covered" | { rowSpan: number; columnSpan: number }
  >();

  for (const merge of sheet.merges) {
    if (merge.rowSpan < 1 || merge.columnSpan < 1) continue;
    if (merge.rowSpan === 1 && merge.columnSpan === 1) continue;

    spans.set(`${merge.row}:${merge.column}`, {
      rowSpan: merge.rowSpan,
      columnSpan: merge.columnSpan,
    });

    for (let row = merge.row; row < merge.row + merge.rowSpan; row += 1) {
      for (
        let column = merge.column;
        column < merge.column + merge.columnSpan;
        column += 1
      ) {
        if (row === merge.row && column === merge.column) continue;
        spans.set(`${row}:${column}`, "covered");
      }
    }
  }

  return spans;
}

function Warehouse1cUploadsTable({
  downloadingId,
  openedUploadId,
  parsingId,
  uploads,
  onDownload,
  onOpen,
  onParse,
}: {
  downloadingId: string;
  openedUploadId: string;
  parsingId: string;
  uploads: Warehouse1cUpload[];
  onDownload: (upload: Warehouse1cUpload) => void;
  onOpen: (upload: Warehouse1cUpload) => void;
  onParse: (upload: Warehouse1cUpload) => void;
}) {
  if (uploads.length === 0) {
    return (
      <p className="laboratory-empty-note">
        В папке отчётов 1С ещё не было ни одного файла.
      </p>
    );
  }

  return (
    <div className="table-scroll laboratory-table-scroll history-table-scroll">
      <ManagedTable tableId="warehouse.uploads" className="data-table laboratory-results-table warehouse-1c-uploads-table">
        <thead>
          <tr>
            <TableHeader>Принято</TableHeader>
            <TableHeader>Файл</TableHeader>
            <TableHeader>Результат</TableHeader>
            <TableHeader>Итог разбора</TableHeader>
          </tr>
        </thead>
        <tbody>
          {uploads.map((upload) => (
            <tr key={upload.id}>
              <TableCell>{formatDateTime(upload.receivedAt)}</TableCell>
              <TableCell>
                <span className="warehouse-1c-upload-file">
                  {upload.fileName === "" ? "Файл не передан" : upload.fileName}
                </span>
                {upload.source === undefined ? null : (
                  <span className="warehouse-1c-upload-note">
                    {upload.source}
                  </span>
                )}
                {upload.hasFile ? (
                  <span className="warehouse-1c-upload-actions">
                    <button
                      className="secondary-button warehouse-1c-upload-download"
                      type="button"
                      onClick={() => onOpen(upload)}
                    >
                      {openedUploadId === upload.id ? "Скрыть" : "Показать"}
                    </button>
                    <button
                      className="secondary-button warehouse-1c-upload-download"
                      disabled={downloadingId === upload.id}
                      type="button"
                      onClick={() => onDownload(upload)}
                    >
                      {downloadingId === upload.id ? "Скачиваем…" : "Скачать"}
                    </button>
                    {upload.outcome !== "accepted" ||
                      isParsedWarehouse1cUpload(upload) ? null : (
                      <button
                        className="secondary-button warehouse-1c-upload-download"
                        disabled={parsingId === upload.id}
                        type="button"
                        onClick={() => onParse(upload)}
                      >
                        {parsingId === upload.id ? "Разбираем…" : "Разобрать"}
                      </button>
                    )}
                  </span>
                ) : null}
              </TableCell>
              <TableCell>
                <span className={readUploadStatus(upload).className}>
                  {readUploadStatus(upload).label}
                </span>
                {upload.source === warehouse1cReportsFolderSource ? null : (
                  <span className="warehouse-1c-upload-note">
                    {`код ${upload.statusCode}`}
                  </span>
                )}
              </TableCell>
              <TableCell>{describeUploadResult(upload)}</TableCell>
            </tr>
          ))}
        </tbody>
      </ManagedTable>
    </div>
  );
}

/**
 * Принятая выгрузка не обязана быть разобранной: файл с незнакомой структурой
 * сохраняется, но остатки из него не выходят. Разобрать позже предлагается
 * только принятым: отклонённый файл сайт отверг, и втягивать из него остатки
 * задним числом нельзя.
 */
function readUploadStatus(upload: Warehouse1cUpload) {
  if (upload.outcome === "rejected") {
    return { label: "Отклонена", className: "warehouse-1c-upload-rejected" };
  }

  return isParsedWarehouse1cUpload(upload)
    ? { label: "Принята", className: "warehouse-1c-upload-accepted" }
    : {
        label: "Принята, не разобрана",
        className: "warehouse-1c-upload-stored",
      };
}

/** Состояние чтения папки отчётов; путь к ней клиенту не отдаётся. */
function describeReportsFolder(status: Warehouse1cReportsFolderStatus) {
  switch (status.state) {
    case "ok":
      return `Папка отчётов проверена ${formatDateTime(status.checkedAt)}. Файлов в папке: ${status.fileCount}.`;
    case "unavailable":
      return `Папка отчётов недоступна: сайт не может её прочитать. Проверено ${formatDateTime(status.checkedAt)}.`;
    case "waiting":
      return "Папка отчётов ещё не проверялась: первая проверка идёт сразу после запуска сайта.";
    case "disabled":
      return "Чтение папки отчётов на этом сайте не настроено.";
  }
}

/** У разобранной выгрузки итог — что записано, иначе — причина. */
function describeUploadResult(upload: Warehouse1cUpload) {
  if (!isParsedWarehouse1cUpload(upload)) {
    return upload.errorMessage ?? "—";
  }

  const parts = [
    upload.reportDate === undefined
      ? undefined
      : `остатки за ${formatDate(upload.reportDate)}`,
    upload.accounts === undefined ? undefined : `счета ${upload.accounts}`,
    upload.rowCount === undefined ? undefined : `строк: ${upload.rowCount}`,
  ].filter((part) => part !== undefined);

  return parts.length === 0 ? "—" : parts.join(" · ");
}

function Warehouse1cStockTable({
  report,
  balances,
  hideZeroBalances,
}: {
  report?: Warehouse1cStockReport;
  balances: Warehouse1cStockReport["balances"];
  hideZeroBalances: boolean;
}) {
  if (report === undefined || report.balances.length === 0) {
    return (
      <p className="laboratory-empty-note">
        Остатки из 1С за выбранную дату ещё не загружены.
      </p>
    );
  }

  if (balances.length === 0) {
    return (
      <p className="laboratory-empty-note">
        {hideZeroBalances
          ? "По заданным фильтрам ничего не найдено."
          : "По заданной номенклатуре ничего не найдено."}
      </p>
    );
  }

  /**
   * Склад появился только в новой структуре выгрузки: у прежних отчётов
   * колонка была бы пустой, поэтому она показывается по наличию данных.
   */
  const hasWarehouses = report.balances.some(
    (balance) => (balance.warehouse ?? "") !== "",
  );

  return (
    <div className="table-scroll laboratory-table-scroll history-table-scroll">
      <ManagedTable tableId="warehouse.stock" columns={[...(hasWarehouses ? ["warehouse" as const] : []), "nomenclature", "openingBalance", "openingQuantity", "closingBalance", "closingQuantity"]} className="data-table laboratory-results-table warehouse-1c-table">
        <thead>
          {/*
            Колонки размечены по содержимому, а не по номеру: «Склад»
            появляется не всегда, и позиционное правило разъезжается вместе
            с ним.
          */}
          <tr>
            {hasWarehouses
              ? <TableHeader className="warehouse-1c-name-cell">Склад</TableHeader>
              : null}
            <TableHeader className="warehouse-1c-name-cell">Номенклатура</TableHeader>
            <TableHeader className="warehouse-1c-amount-cell">Ост. нач., ₽</TableHeader>
            <TableHeader className="warehouse-1c-amount-cell">Ост. нач., кол.</TableHeader>
            <TableHeader className="warehouse-1c-amount-cell">Ост. кон., ₽</TableHeader>
            <TableHeader className="warehouse-1c-amount-cell">Ост. кон., кол.</TableHeader>
          </tr>
        </thead>
        <tbody>
          {balances.map((balance, index) => (
            // Одно наименование лежит на разных складах — имени как ключа мало.
            <tr key={`${balance.warehouse ?? ""}:${balance.nomenclature}:${index}`}>
              {hasWarehouses
                ? (
                    <TableCell className="warehouse-1c-name-cell">
                      {balance.warehouse ?? "—"}
                    </TableCell>
                  )
                : null}
              <TableCell className="warehouse-1c-name-cell">{balance.nomenclature}</TableCell>
              <TableCell className="warehouse-1c-amount-cell">
                {formatBalance(balance.openingBalance)}
              </TableCell>
              <TableCell className="warehouse-1c-amount-cell">
                {formatBalance(balance.openingQuantity)}
              </TableCell>
              <TableCell className="warehouse-1c-amount-cell">
                {formatBalance(balance.closingBalance)}
              </TableCell>
              <TableCell className="warehouse-1c-amount-cell">
                {formatBalance(balance.closingQuantity)}
              </TableCell>
            </tr>
          ))}
        </tbody>
      </ManagedTable>
    </div>
  );
}

/** Остаток приходит десятичной строкой, чтобы не терять доли в JSON. */
function formatBalance(value: string) {
  if (value === "") return "—";

  const [integer, fraction] = value.split(".");
  const sign = integer.startsWith("-") ? "-" : "";
  const digits = sign === "-" ? integer.slice(1) : integer;
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/gu, " ");

  return fraction === undefined
    ? `${sign}${grouped}`
    : `${sign}${grouped},${fraction}`;
}

function formatDate(value: string) {
  const [year, month, day] = value.split("-");
  return year && month && day ? `${day}.${month}.${year}` : value;
}

/**
 * Сервер отдаёт время импорта так, как его хранит MySQL, — без указания зоны.
 * Пул работает в UTC, поэтому недостающая зона добавляется здесь.
 */
function formatDateTime(value: string) {
  const normalized = /(?:Z|[+-]\d{2}:\d{2})$/u.test(value)
    ? value
    : `${value.replace(" ", "T")}Z`;
  const date = new Date(normalized);

  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("ru-RU", {
        dateStyle: "short",
        timeStyle: "short",
      }).format(date);
}


function readSheetColumnLabel(index: number) {
  let number = index + 1;
  let label = "";
  while (number > 0) {
    number--;
    label = String.fromCharCode(65 + number % 26) + label;
    number = Math.floor(number / 26);
  }
  return label;
}
