import { memo, useEffect, useState } from "react";
import {
  warehouse1cUnmatchedLabel,
  type Warehouse1cBrandMatch,
  type Warehouse1cBrandMatchesResponse,
} from "./contracts/warehouse1cComparison";
import { LoadingIndicator } from "./LoadingIndicator";
import { ManagedTable } from "./ManagedTable";
import {
  requestWarehouse1cBrandMatches,
  saveWarehouse1cBrandMatch,
} from "./services/warehouse1cComparison";
import type { ShowToast } from "./services/toastStack";
import { TableCell, TableHeader } from "./TableCell";

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | ({ status: "ready" } & Warehouse1cBrandMatchesResponse);

/**
 * «Учётные записи → Справочники»: сопоставление марок Журнала марок с
 * наименованиями 1С по счёту 43. Две колонки: марка оперативного учёта и
 * выпадающий список наименований 1С. Выбор сохраняется сразу; марка без выбора
 * сопоставляется сама, если её имя совпало с одним наименованием 1С.
 */
export function Warehouse1cBrandMatchesWorkspace({ onShowToast }: { onShowToast: ShowToast }) {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [query, setQuery] = useState("");
  const [savingBrandId, setSavingBrandId] = useState<string>();

  useEffect(() => {
    const controller = new AbortController();
    void requestWarehouse1cBrandMatches({ signal: controller.signal }).then((result) => {
      if (controller.signal.aborted) return;
      setState(result.status === "ready" ? result : { status: "error", message: result.message });
    });
    return () => controller.abort();
  }, []);

  /** Автоподбор других марок зависит от выбора, поэтому ответ приходит списком целиком. */
  function apply(response: Warehouse1cBrandMatchesResponse) {
    setState((current) => ({
      status: "ready",
      brands: response.brands.map((brand) => {
        const previous = current.status === "ready"
          ? current.brands.find((candidate) => candidate.brandId === brand.brandId)
          : undefined;
        // Не тронутые строки сохраняют ссылку, чтобы их списки не перерисовывались.
        return previous !== undefined && isSameMatch(previous, brand) ? previous : brand;
      }),
      nomenclatures: current.status === "ready" && isSameList(current.nomenclatures, response.nomenclatures)
        ? current.nomenclatures
        : response.nomenclatures,
    }));
  }

  async function choose(brand: Warehouse1cBrandMatch, value: string) {
    if (savingBrandId !== undefined) return;
    setSavingBrandId(brand.brandId);
    const nomenclature = value === "" ? null : value;
    const result = await saveWarehouse1cBrandMatch(brand.brandId, { nomenclature });
    setSavingBrandId(undefined);
    if (result.status !== "ready") {
      onShowToast("Сопоставление не сохранено", result.message, "warning");
      // Список мог устареть (другой администратор, новая выгрузка): перечитываем его.
      const fresh = await requestWarehouse1cBrandMatches();
      if (fresh.status === "ready") apply(fresh);
      return;
    }
    apply(result);
    onShowToast(
      "Сопоставление сохранено",
      nomenclature === null
        ? `Марка «${brand.brandName}» больше не сравнивается с 1С.`
        : `«${brand.brandName}» сравнивается с «${nomenclature}».`,
      "success",
    );
  }

  const normalizedQuery = query.trim().toLocaleLowerCase("ru-RU");
  const brands = state.status === "ready"
    ? state.brands.filter((brand) => brand.brandName.toLocaleLowerCase("ru-RU").includes(normalizedQuery))
    : [];

  return (
    <section className="warehouse-1c-brand-matches" aria-label="Сопоставление марок с 1С">
      <div className="section-heading notification-admin-heading">
        <div>
          <span className="eyebrow">Справочники</span>
          <h2>Сопоставление марок с 1С</h2>
          <p>
            С каким наименованием 1С (счёт 43) сравнивается марка оперативного
            учёта. Выбор сохраняется сразу. Если выбора нет, марка сопоставляется
            сама, когда её имя совпадает с одним наименованием 1С; «Не сопоставлено»
            отключает автоподбор. Новая выгрузка 1С подхватывается без действий.
          </p>
        </div>
      </div>

      <label className="warehouse-1c-brand-matches-search">
        <span>Поиск по марке</span>
        <input
          disabled={state.status !== "ready"}
          type="search"
          placeholder="Название марки"
          value={query}
          onChange={(event) => {
            const value = event.currentTarget.value;
            setQuery(value);
          }}
        />
      </label>

      {state.status === "loading" ? (
        <LoadingIndicator label="Загружаем журнал сопоставлений…" />
      ) : state.status === "error" ? (
        <p className="admin-accounts-status-message" role="status">{state.message}</p>
      ) : state.brands.length === 0 ? (
        <p className="dispatcher-status-line">В Журнале марок пока нет марок.</p>
      ) : brands.length === 0 ? (
        <p className="dispatcher-status-line">По заданной марке ничего не найдено.</p>
      ) : (
        <div className="table-scroll laboratory-table-scroll">
          <ManagedTable
            className="data-table laboratory-results-table warehouse-1c-compact-table warehouse-1c-brand-matches-table"
            columns={["brand", "nomenclature"]}
            tableId="warehouse.brandMatches"
          >
            <thead>
              <tr>
                <TableHeader>Марка в оперативном учёте</TableHeader>
                <TableHeader>Наименование в 1С</TableHeader>
              </tr>
            </thead>
            <tbody>
              {brands.map((brand) => (
                <BrandMatchRow
                  brand={brand}
                  isSaving={savingBrandId === brand.brandId}
                  isBusy={savingBrandId !== undefined}
                  key={brand.brandId}
                  nomenclatures={state.nomenclatures}
                  onChoose={choose}
                />
              ))}
            </tbody>
          </ManagedTable>
        </div>
      )}
    </section>
  );
}

const BrandMatchRow = memo(function BrandMatchRow({
  brand,
  nomenclatures,
  isSaving,
  isBusy,
  onChoose,
}: {
  brand: Warehouse1cBrandMatch;
  nomenclatures: readonly string[];
  isSaving: boolean;
  isBusy: boolean;
  onChoose: (brand: Warehouse1cBrandMatch, value: string) => Promise<void>;
}) {
  const current = brand.nomenclature ?? "";
  // Выбранное имя могло пропасть из свежих выгрузок: оно остаётся в списке, чтобы выбор был виден.
  const hasCurrent = current === "" || nomenclatures.includes(current);

  return (
    <tr>
      <TableCell>{brand.brandName}</TableCell>
      <TableCell>
        <select
          aria-label={`Наименование в 1С для марки ${brand.brandName}`}
          disabled={isBusy}
          value={current}
          onChange={(event) => {
            const value = event.currentTarget.value;
            void onChoose(brand, value);
          }}
        >
          <option value="">{warehouse1cUnmatchedLabel}</option>
          {hasCurrent ? null : <option value={current}>{current}</option>}
          {nomenclatures.map((name) => (
            <option key={name} value={name}>{name}</option>
          ))}
        </select>
        {isSaving ? <small className="warehouse-1c-brand-match-hint">Сохраняем…</small> : null}
        {!isSaving && brand.isAutomatic ? (
          <small className="warehouse-1c-brand-match-hint">подобрано автоматически</small>
        ) : null}
      </TableCell>
    </tr>
  );
});

function isSameMatch(left: Warehouse1cBrandMatch, right: Warehouse1cBrandMatch) {
  return left.brandName === right.brandName &&
    left.nomenclature === right.nomenclature &&
    left.isAutomatic === right.isAutomatic;
}

function isSameList(left: readonly string[], right: readonly string[]) {
  return left.length === right.length && left.every((name, index) => name === right[index]);
}
